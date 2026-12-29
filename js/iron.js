// Iron & Grain — all randomness lives in the save, never in previews.
(function () {
  'use strict';
  const realms = [
    ['valoria','Valorian League','#38bdf8','#7dd3fc','#102a45'],
    ['karas','Karas Imperium','#f87171','#e79a91','#431b20'],
    ['sylvara','Sylvaran Compact','#4ade80','#8fd3a7','#17372d'],
    ['varkesh','Varkesh Dominion','#c084fc','#c6a5dc','#38264a']
  ];
  const names = `Dawnfield Highcourt Westford Eastford Redspire Sunvale
    Flintdeep Wolfgate Pineholt Briarhold Ashgate Blackvein
    Oakmere Stagpass Mossbank Thornwood Frostpass Cinderhill
    Greenacre Silverhall Reedford Stoneford Nightkeep Goldmead`.split(/\s+/);
  const goods = (food,iron,gold) => ({food,iron,gold});
  const units = (infantry,archers,heavy) => ({infantry,archers,heavy});
  const land = (s,id) => s.provinces.filter(x=>x.ownerId===id);
  const province = (s,id) => s.provinces.find(x=>x.id===id);
  const faction = (s,id) => s.factions.find(x=>x.id===id);
  function random(s) {
    s.rng = (Math.imul(s.rng,1664525)+1013904223) >>> 0;
    return s.rng / 4294967296;
  }
  function adjacent(a,b) {
    const dx = b.col-a.col, dy = Math.abs(b.row-a.row);
    if (dy>1) return false;
    if ((a.col<3)!==(b.col<3)) return !dy && a.terrain==='bridge' && b.terrain==='bridge';
    // The mountain spine has only two north/south passes.
    if ((a.row<2)!==(b.row<2)) return !dx && a.terrain==='pass';
    return dy ? dx===0 || dx===2*(a.row%2)-1 : Math.abs(dx)===1;
  }
  function create(seed=Date.now()) {
    const factions = realms.map(([id,name,color,strokeColor,mapFill])=>({
      id,name,color,strokeColor,mapFill,resources:goods(24,12,30),morale:1,streak:0
    }));
    const s = {provinces:[],factions,turn:1,active:'valoria',winner:null,reason:'',rng:0};
    for (const c of String(seed)) s.rng = (Math.imul(s.rng,31)+c.charCodeAt(0))>>>0;
    names.forEach((name,i)=>{
      const col=i%6, row=Math.floor(i/6), ownerId=factions[(row<2?0:2)+(col<3?0:1)].id;
      const terrain = (row===0 || row===3 ? ['farm','plain','bridge'] : ['mine','pass','forest'])[Math.min(col,5-col)];
      s.provinces.push({id:'p'+(i+1),name,col,row,ownerId,terrain,neighbors:[],
        capital:terrain==='plain'?ownerId:null,
        buildings:{granary:0,foundry:0,barracks:0,watchtower:0,fortress:0,marketplace:0},construction:null,
        yield:goods(terrain==='farm'?6:1,terrain==='mine'?4:0,terrain==='plain'?4:1)});
    });
    for (const a of s.provinces) a.neighbors=s.provinces.filter(b=>adjacent(a,b)).map(x=>x.id);
    for (const f of factions) {
      const pool=[units(2,0,0),units(2,1,0),units(3,0,0),units(3,1,0),units(4,1,0)];
      for (const x of land(s,f.id)) x.units=x.capital ? units(4,2,0) : pool.splice(Math.floor(random(s)*pool.length),1)[0];
    }
    return s;
  }

  function visible(s,id,viewer='valoria') {
    const target=province(s,id);
    if (!target) return false;
    const seen=new Set([target]);
    let frontier=[target];
    for (let distance=0; distance<=3; distance++) {
      const next=[];
      for (const x of frontier) {
        if (x.ownerId===viewer && distance<=1+x.buildings.watchtower) return true;
        for (const n of x.neighbors) {
          const y=province(s,n);
          if (!seen.has(y)) { seen.add(y); next.push(y); }
        }
      }
      frontier=next;
    }
    return false;
  }
  const size = u => u.infantry+u.archers+u.heavy;
  const fail = error => ({ok:false,error,message:error});
  const buildings = {
    granary:goods(0,2,6), foundry:goods(0,4,10), barracks:goods(0,3,8),
    watchtower:goods(0,2,5), fortress:goods(0,7,12), marketplace:goods(0,2,8)
  };
  const recruits = {infantry:goods(2,0,2),archers:goods(2,1,3),heavy:goods(3,4,5)};
  function income(s,id) {
    const net=goods(0,0,0);
    let rations=0;
    for (const x of land(s,id)) {
      net.food+=x.yield.food+4*x.buildings.granary;
      net.iron+=x.yield.iron+2*x.buildings.foundry;
      net.gold+=x.yield.gold+3*x.buildings.marketplace;
      rations+=size(x.units)+x.units.heavy;
    }
    net.food-=Math.ceil(rations/2);
    return net;
  }
  function quote(f,base,level=1) {
    const cost=goods(base.food*level,base.iron*level,base.gold*level);
    const missing=Object.keys(cost).find(k=>cost[k]>f.resources[k]);
    return missing ? {...fail(`Not enough ${missing}.`),cost} : {ok:true,cost};
  }
  function checkVictory(s,roundEnd=false) {
    for (const f of s.factions) {
      const held=land(s,f.id);
      if (held.filter(x=>x.capital && x.capital!==f.id).length===3) {
        s.winner=f.id;
        s.reason=`${f.name} holds all three rival capitals.`;
        return;
      }
      if (held.length<16 || held.filter(x=>x.buildings.foundry>0).length<4) f.streak=0;
      else if (roundEnd && ++f.streak>=3) {
        s.winner=f.id;
        s.reason=`${f.name} held 16 provinces and four foundries for three rounds.`;
        return;
      }
    }
  }
  function finishTurn(s) {
    const f=faction(s,s.active), net=income(s,f.id);
    const hungry=f.resources.food+net.food<0;
    f.morale=Math.max(0.3,Math.min(1,f.morale+(hungry ? -0.12 : 0.08)));
    for (const k of Object.keys(net)) f.resources[k]=Math.max(0,f.resources[k]+net[k]);
    for (const x of land(s,f.id)) {
      if (x.construction && --x.construction.left===0) {
        x.buildings[x.construction.type]++;
        x.construction=null;
      }
    }
    checkVictory(s);
    if (s.winner) return {ok:true,message:s.reason};
    let i=s.factions.indexOf(f);
    do {
      i=(i+1)%s.factions.length;
      if (i===0) {
        checkVictory(s,true);
        if (s.winner) return {ok:true,message:s.reason};
        s.turn++;
        for (const x of s.provinces) { delete x.recruited; delete x.attacked; }
      }
      s.active=s.factions[i].id;
    } while (!land(s,s.active).length);
    return {ok:true,message:`${f.name} ended its turn.${hungry?' Food shortage: morale fell.':''}`};
  }
  function lose(u,count) {
    for (const k of ['infantry','archers','heavy']) {
      const n=Math.min(count,u[k]);
      u[k]-=n;
      count-=n;
    }
  }
  function expedition(x) {
    const force={...x.units};
    lose(force,1);
    return force;
  }
  function power(u,forest=false) {
    return u.infantry+u.archers*(forest?2:1.25)+2.5*u.heavy;
  }
  function odds(s,x,y) {
    const terrain={pass:1.45,bridge:1.25,forest:1.1}[y.terrain] || 1;
    const attack=power(expedition(x))*faction(s,x.ownerId).morale;
    const defense=power(y.units,y.terrain==='forest')*faction(s,y.ownerId).morale*
      terrain*(1+0.35*y.buildings.fortress);
    return attack**2/(attack**2+defense**2);
  }
  function battle(s,x,y,chance) {
    const force=expedition(x), captured=random(s)<chance;
    x.attacked=true;
    if (captured) {
      for (const k of Object.keys(force)) x.units[k]-=force[k];
      lose(force,Math.min(size(force)-1,Math.ceil(size(y.units)/2)));
      y.units=force;
      y.ownerId=x.ownerId;
      y.attacked=true;
      checkVictory(s);
      y.construction=null;
    } else {
      lose(x.units,Math.ceil(size(force)*0.6));
      lose(y.units,Math.min(size(y.units)-1,Math.floor(size(force)/3)));
    }
    return {ok:true,captured,message:captured?`${y.name} captured.`:`${y.name} held the line.`};
  }
  function preview(s,a) {
    if (s.winner) return fail('Campaign complete.');
    if (a?.type==='end') return {ok:true};
    if (typeof a?.kind!=='string' && ['move','recruit','build'].includes(a?.type)) return fail('Choose a type.');
    const x=province(s,a?.from), y=province(s,a?.to);
    if (!x || x.ownerId!==s.active) return fail('Choose your own province.');
    const f=faction(s,s.active);
    if (a.type==='build') {
      if (!Object.hasOwn(buildings,a.kind)) return fail('Unknown building.');
      if (x.construction) return fail('Construction in progress.');
      if (x.buildings[a.kind]>=2) return fail('Already at maximum level.');
      return quote(f,buildings[a.kind],1+x.buildings[a.kind]);
    }
    if (a.type==='recruit') {
      if (!Object.hasOwn(recruits,a.kind) || (a.count!==undefined && a.count!==1)) return fail('Recruit one valid unit.');
      if (a.kind==='heavy' && !x.buildings.foundry) return fail('Heavy troops need a local foundry.');
      if ((x.recruited||0)>=1+x.buildings.barracks) return fail('No training slots left.');
      return quote(f,recruits[a.kind]);
    }
    if (!y || !x.neighbors.includes(y.id)) return fail('Choose a neighboring province.');
    if (a.type==='attack') {
      if (y.ownerId===s.active) return fail('Cannot attack friendly territory.');
      if (x.attacked) return fail('Already fought this round.');
      if (size(x.units)<2) return fail('Leave one unit behind.');
      return {ok:true,odds:odds(s,x,y)};
    }
    if (a.type==='move') {
      if (y.ownerId!==s.active) return fail('Move only to friendly territory.');
      if (!Object.hasOwn(x.units,a.kind) || !Number.isSafeInteger(a.count) || a.count<1 || a.count>x.units[a.kind]) return fail('Invalid troop selection.');
      if (a.count>=size(x.units)) return fail('Leave one unit behind.');
      return {ok:true};
    }
    return fail('Unknown action.');
  }
  function act(s,a) {
    const check=preview(s,a);
    if (!check.ok) return check;
    const x=province(s,a.from), y=province(s,a.to);
    if (a.type==='end') return finishTurn(s);
    if (a.type==='attack') return battle(s,x,y,check.odds);
    if (check.cost) {
      const stock=faction(s,s.active).resources;
      for (const k of Object.keys(check.cost)) stock[k]-=check.cost[k];
    }
    if (a.type==='build') {
      const total=1+x.buildings[a.kind]+Number(['fortress','foundry'].includes(a.kind));
      x.construction={type:a.kind,left:total,total};
      return {ok:true,message:`Started ${a.kind} in ${x.name} (${total} turns).`};
    }
    if (a.type==='recruit') {
      x.units[a.kind]++;
      x.recruited=(x.recruited||0)+1;
      return {ok:true,message:`Recruited ${a.kind} in ${x.name}.`};
    }
    x.units[a.kind]-=a.count;
    y.units[a.kind]+=a.count;
    return {ok:true,message:`Moved ${a.count} ${a.kind} to ${y.name}.`};
  }

  const api = { create, visible, preview, act, income };
  if (typeof module !== "undefined") module.exports = api;
  if (typeof window !== "undefined") (window.VV ||= {}).iron = api;
})();
