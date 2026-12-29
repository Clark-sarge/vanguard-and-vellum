const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../js/iron');
const p = (s,id) => s.provinces.find(x => x.id === id);
const owned = (s,id) => s.provinces.filter(x => x.ownerId === id);
const size = x => Object.values(x.units).reduce((a,b) => a+b,0);

test('Iron: seeded, connected, balanced starts and exactly two river crossings', () => {
  const layouts = new Set();
  for (let seed=0; seed<32; seed++) {
    const s = I.create(seed);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), I.create(seed));
    assert.equal(s.provinces.length,24);
    layouts.add(s.provinces.map(size).join(','));
    const crossings = [];
    for (const a of s.provinces) for (const id of a.neighbors) {
      const b = p(s,id);
      assert.ok(b.neighbors.includes(a.id));
      if (a.col===2 && b.col===3) crossings.push([a.id,id]);
    }
    assert.deepEqual(crossings,[['p3','p4'],['p21','p22']]);
    const pools = s.factions.map(f => {
      const land = owned(s,f.id);
      const seen = new Set([land.find(x=>x.capital===f.id)]);
      for (const x of seen) for (const y of land) if (x.neighbors.includes(y.id)) seen.add(y);
      assert.equal(seen.size,6);
      return JSON.stringify([f.resources,land.map(x=>JSON.stringify(x.units)).sort(),land.map(x=>x.terrain).sort()]);
    });
    assert.equal(new Set(pools).size,1);
  }
  assert.ok(layouts.size>1);
});

test('Iron: sight follows roads and tower levels',()=>{
  const s=I.create(2);
  assert.ok(I.visible(s,'p4'));
  assert.ok(!I.visible(s,'p5'));
  p(s,'p3').buildings.watchtower=1;
  assert.ok(I.visible(s,'p5'));
  assert.ok(!I.visible(s,'p6'));
  p(s,'p3').buildings.watchtower=2;
  assert.ok(I.visible(s,'p6'));
  assert.ok(!I.visible(s,'p1','karas'));
});

const play = (s,a) => {
  const before=JSON.stringify(s), quote=I.preview(s,a);
  assert.equal(JSON.stringify(s),before);
  assert.ok(quote.ok,quote.error);
  const result=I.act(s,a);
  assert.ok(result.ok,result.error);
  return result;
};
const reject = (s,a) => {
  const before=JSON.stringify(s);
  assert.equal(I.preview(s,a).ok,false);
  assert.equal(I.act(s,a).ok,false);
  assert.equal(JSON.stringify(s),before);
};

test('Iron: friendly transfer conserves troops; illegal actions are atomic',()=>{
  const s=I.create(3), m={type:'move',from:'p2',to:'p1',kind:'infantry',count:2};
  const before=size(p(s,'p1'));
  play(s,m);
  assert.equal(size(p(s,'p1')),before+2);
  assert.equal(size(p(s,'p2')),4);
  for(const count of [0,-1,0.5,'1',3,NaN]) reject(s,{...m,count});
  for(const change of [{kind:'constructor'},{type:'bogus'},{from:'p4'},{to:'p23'},{to:'p2'},{to:'x'}]) reject(s,{...m,...change});
  reject(s,{...m,from:'p3',to:'p4',count:1});
});

const end={type:'end'};
const round=s=>{ const n=s.turn; while(!s.winner && s.turn===n) play(s,end); };
test('Iron: construction charges once, takes time and caps at level two',()=>{
  const s=I.create(1), x=p(s,'p2'), f=s.factions[0];
  const build={type:'build',from:x.id,kind:'granary'};
  const base=I.income(s,f.id);
  for(const other of s.factions) assert.deepEqual(I.income(s,other.id),base);
  for(let level=1;level<=2;level++) {
    const stock={...f.resources}, {cost}=I.preview(s,build);
    play(s,build);
    for(const k of Object.keys(stock)) assert.equal(f.resources[k],stock[k]-cost[k]);
    reject(s,build);
    assert.equal(x.buildings.granary,level-1);
    const duration=x.construction.left;
    for(let i=0;i<duration;i++) round(s);
    assert.equal(x.buildings.granary,level);
    assert.equal(x.construction,null);
  }
  reject(s,build);
  assert.ok(I.income(s,f.id).food>base.food);
  x.buildings.marketplace=1;
  assert.ok(I.income(s,f.id).gold>base.gold);
  f.resources.gold=0;
  reject(s,{...build,kind:'fortress'});
});

test('Iron: recruits require stock, local industry and available training slots',()=>{
  const s=I.create(7), x=p(s,'p1'), f=s.factions[0];
  const hire={type:'recruit',from:x.id,kind:'heavy'};
  reject(s,hire);
  x.buildings.foundry=1;
  f.resources.iron=0;
  reject(s,hire);
  f.resources.iron=12;
  play(s,hire);
  assert.equal(x.units.heavy,1);
  assert.ok(f.resources.iron<12);
  reject(s,hire);
  x.buildings.barracks=1;
  play(s,{...hire,kind:'archers'});
  reject(s,hire);
  round(s);
  play(s,{...hire,kind:'infantry'});
});

test('Iron: shortages reduce morale gradually and feeding restores it',()=>{
  const s=I.create(4), f=s.factions[0];
  f.resources.food=0;
  p(s,'p1').units.heavy=100;
  assert.ok(I.income(s,f.id).food<0);
  round(s);
  const first=f.morale;
  assert.ok(first>0 && first<1);
  assert.equal(f.resources.food,0);
  round(s);
  assert.ok(f.morale<first);
  const low=f.morale;
  f.resources.food=1000;
  round(s);
  assert.ok(f.morale>low);
});

const attack={type:'attack',from:'p3',to:'p4'};
test('Iron: odds account for terrain, fortress, forest archers and morale',()=>{
  const s=I.create(1), x=p(s,'p3'), y=p(s,'p4');
  reject(s,{...attack,to:'p2'});
  reject(s,{...attack,to:'p10'});
  x.units={infantry:1,archers:0,heavy:0};
  reject(s,attack);
  x.units.infantry=6;
  y.units={infantry:0,archers:4,heavy:0};
  const odds=()=>I.preview(s,attack).odds;
  y.terrain='plain';
  const plain=odds();
  assert.ok(plain>0 && plain<1);
  for(const terrain of ['pass','bridge','forest']) {
    y.terrain=terrain;
    assert.ok(odds()<plain);
  }
  const forest=odds();
  y.buildings.fortress=1;
  assert.ok(odds()<forest);
  const fortified=odds();
  s.factions[0].morale=0.5;
  assert.ok(odds()<fortified);
});

test('Iron: seeded attacks preserve garrisons, spend attacks and never clone units',()=>{
  const outcomes=new Set();
  for(let i=0;i<32;i++) {
    const s=I.create(i), x=p(s,'p3'), y=p(s,'p4');
    const before=size(x)+size(y), copy=structuredClone(s);
    const result=play(s,attack);
    outcomes.add(result.captured);
    play(copy,attack);
    assert.deepEqual(s,copy);
    assert.ok(size(x)>0 && size(y)>0 && size(x)+size(y)<before);
    assert.equal(y.ownerId,result.captured?'valoria':'karas');
    if(result.captured) {
      assert.equal(size(x),1);
      y.units.infantry+=5;
      reject(s,{...attack,from:'p4',to:'p5'});
    } else {
      x.units.infantry+=5;
      reject(s,attack);
      round(s);
      assert.ok(I.preview(s,attack).ok);
    }
  }
  assert.deepEqual(outcomes,new Set([true,false]));
});

test('Iron: taking three opposing capitals wins immediately even without home',()=>{
  const s=I.create(5);
  for(const x of s.provinces) if(x.capital && x.capital!=='karas') x.ownerId=x.capital==='valoria'?'karas':'valoria';
  p(s,'p4').ownerId='valoria';
  p(s,'p4').units.infantry=1000;
  play(s,{type:'attack',from:'p4',to:'p5'});
  assert.equal(s.winner,'valoria');
  assert.match(s.reason,/capital/i);
  reject(s,end);
});

test('Iron: skip defeated realms and count industry only on consecutive full round boundaries',()=>{
  const s=I.create(4), f=s.factions[0];
  for (const x of s.provinces.slice(0,16)) x.ownerId=f.id;
  for (const x of s.provinces.slice(0,4)) x.buildings.foundry=1;
  play(s,end);
  assert.equal(s.active,'sylvara');
  assert.equal(f.streak,0);
  round(s);
  assert.equal(f.streak,1);
  p(s,'p1').buildings.foundry=0;
  p(s,'p2').buildings.foundry=2;
  round(s);
  assert.equal(f.streak,0);
  p(s,'p1').buildings.foundry=1;
  round(s); round(s);
  assert.equal(s.winner,null);
  round(s);
  assert.equal(s.winner,'valoria');
  assert.ok(s.reason);
});
