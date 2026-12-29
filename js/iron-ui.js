(() => {
  'use strict';
  const {iron:E, ironAI:AI, ironArt:art, audio} = window.VV;
  const $ = id => document.getElementById(id);
  const board = $('board'), world = $('world'), player = 'valoria';
  const key = 'vv.iron.1', W = 2336, H = 896;
  const polygon = '0,-104 160,-52 160,52 0,104 -160,52 -160,-52';
  const units = {infantry:'⚔ Infantry', archers:'➶ Archers', heavy:'◆ Heavy infantry'};
  const benefits = {granary:'Food',foundry:'Heavy troops',marketplace:'Gold',barracks:'Recruit capacity',watchtower:'Scouting',fortress:'Defense'};
  let s = E.create(), source, target, tab, busy=false, scale=1, journal=[], commands=[];
  const byId = id => s.provinces.find(p=>p.id===id);
  const faction = id => s.factions.find(f=>f.id===id);
  const owned = id => s.provinces.filter(p=>p.ownerId===id);
  const center = p => [288+320*p.col+160*(p.row%2),214+156*p.row];
  const cap = str => str[0].toUpperCase()+str.slice(1);
  const escape = str => String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const resources = r => Object.entries(r||{}).filter(([,n])=>n).map(([k,n])=>`${n} ${k}`).join(' · ');
  const isOver = () => Boolean(s.winner || !owned(player).length);
  function say(msg) {
    $('report').textContent=msg;
    journal.unshift(`${s.turn} · ${msg}`);
    journal.length=Math.min(40,journal.length);
    $('journal').innerHTML=journal.map(m=>`<li>${escape(m)}</li>`).join('');
  }
  function viewport(){
    const rect=$('viewbox');
    if(!rect) return;
    const dims=[board.scrollLeft,board.scrollTop,board.clientWidth,board.clientHeight];
    ['x','y','width','height'].forEach((k,i)=>rect.setAttribute(k,dims[i]/scale));
  }
  function look(x,y){board.scrollTo(x*scale-board.clientWidth/2,y*scale-board.clientHeight/2);viewport()}
  function zoom(value,x=board.clientWidth/2,y=board.clientHeight/2){
    const ratio=Math.max(.6,Math.min(1.8,value))/scale;
    const left=(board.scrollLeft+x)*ratio-x, top=(board.scrollTop+y)*ratio-y;
    scale*=ratio;
    world.setAttribute('width',W*scale);world.setAttribute('height',H*scale);
    board.scrollTo(left,top);viewport();
  }
  function home(){zoom(1);board.scrollTo(Math.max(50,288-board.clientWidth/2),Math.max(46,214-board.clientHeight/2));viewport()}
  $('in').onclick=()=>zoom(scale+.15);$('out').onclick=()=>zoom(scale-.15);$('home').onclick=home;
  board.onscroll=viewport;new ResizeObserver(viewport).observe(board);
  board.addEventListener('wheel',ev=>{
    if(ev.ctrlKey||ev.metaKey||!ev.deltaY)return;
    ev.preventDefault();const r=board.getBoundingClientRect();
    zoom(scale-.1*Math.sign(ev.deltaY),ev.clientX-r.left,ev.clientY-r.top);
  },{passive:false});
  $('mini').onclick=ev=>{
    const pin=ev.target.closest('[data-pin]');
    if(pin)return look(...center(byId(pin.dataset.pin)));
    const pt=new DOMPoint(ev.clientX,ev.clientY).matrixTransform($('mini').getScreenCTM().inverse());look(pt.x,pt.y);
  };
  document.addEventListener('keydown',ev=>{
    if(ev.target.closest('input,select,textarea,dialog')||ev.altKey||ev.ctrlKey||ev.metaKey)return;
    const step={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[ev.key];
    if(step){ev.preventDefault();board.scrollBy(...step.map(n=>n*(ev.repeat?24:72)))}
  });
  function map(){
    let pins='';
    $('towns').innerHTML=s.provinces.map(p=>{
      const f=faction(p.ownerId),at=`translate(${center(p)})`, visible=E.visible(s,p.id,player);
      const chosen=p.id===source?'selected':p.id===target?'aim':tab==='march'&&byId(source)?.neighbors.includes(p.id)&&p.ownerId===player?'route':'';
      const strength=visible?`⚔ ${p.units.infantry}　➶ ${p.units.archers}　◆ ${p.units.heavy}`:'?  Scouting needed';
      const name=escape(p.name), job=p.construction;
      pins+=`<polygon data-pin="${p.id}" transform="${at}" points="${polygon}" fill="${f.color}" stroke="#14272a" stroke-width="14"><title>${name}</title></polygon>`;
      return `<g transform="${at}" class="cell ${chosen}" data-province="${p.id}" role="button" tabindex="0" aria-label="${name}, ${escape(f.name)}, ${strength}">
        <polygon class="rim" points="${polygon}" fill="${f.color}" fill-opacity=".07" stroke="${f.strokeColor}" stroke-width="3"/>
        <g pointer-events="none">${art.town(p,f.color)}</g>
        <rect x="-115" y="9" width="230" height="33" rx="7" class="plate" fill="${f.mapFill}" stroke="${f.strokeColor}" stroke-width="2"/>
        <text text-anchor="middle" y="31" class="name">${p.capital?'♛ ':''}${name}</text>
        <rect x="-92" y="43" width="184" height="30" rx="13" fill="#0e191cf2"/>
        <text text-anchor="middle" y="64" class="force ${visible?'':'unknown'}">${strength}</text>
        ${job?`<rect x="-50" y="76" width="100" height="6" fill="#3f321c"/><rect x="-50" y="76" width="${100*(1-job.left/job.total)}" height="6" fill="#ffda69"/>`:''}</g>`;
    }).join('');
    $('mini').innerHTML=pins+'<rect id="viewbox" fill="#ffffff13" stroke="white" stroke-width="18" pointer-events="none"/>';viewport();
  }
  function pick(id){
    if(busy||isOver())return;
    const a=byId(source), b=byId(id);
    if(a?.ownerId===player&&a.neighbors.includes(id)&&(b.ownerId!==player||tab==='march')){
      if(b.ownerId===player){
        const dest=$('dest');
        dest.value=id;
        dest.onchange();
        return;
      }
      target=id;tab='attack';
    }else{source=id;target=null;tab='recruit'}
    map();panel();
  }
  $('towns').onclick=ev=>{const cell=ev.target.closest('[data-province]');if(cell)pick(cell.dataset.province)};
  $('towns').onkeydown=ev=>{
    if(ev.key!=='Enter'&&ev.key!==' ')return;
    ev.preventDefault();const id=ev.target.dataset.province;pick(id);
    document.querySelector(`[data-province="${id}"]`)?.focus({preventScroll:true});
  };
  function panel(){
    const p=byId(source), other=byId(target), box=$('orders');commands=[];
    if(isOver()){
      box.innerHTML=`<h2>${s.winner===player?'Victory':'Defeat'}</h2>${s.winner?escape(faction(s.winner).name)+' · '+escape(s.reason):'Your last province has fallen.'}`;return;
    }
    if(busy){box.innerHTML=`<h2>${escape(faction(s.active).name)}</h2>Orders in progress…`;return}
    if(!p){box.textContent='Select a province.';return}
    const job=p.construction;
    let html=`<h2>${escape(p.name)}</h2><div class="note">${escape(faction(p.ownerId).name)} · ${cap(p.terrain)}${p.capital?' · Capital':''}<br>${resources(p.yield)}</div>`;
    html+=`<p>${E.visible(s,p.id,player)?Object.entries(units).map(([k,label])=>label.replace('Heavy infantry','Heavy')+'&nbsp;'+p.units[k]).join(' · '):'Garrison unknown. Advance or build a watchtower.'}</p>`;
    html+=`<div class="note">${Object.entries(p.buildings).filter(([,n])=>n).map(([k,n])=>cap(k)+' '+n).join(' · ')||'Undeveloped'}</div>`;
    if(p.ownerId!==player){box.innerHTML=html+'<p>Select your own adjacent province first to issue an assault.</p>';return}
    if(job)html+=`<p>${cap(job.type)} · ${job.left} turns left<progress max="${job.total}" value="${job.total-job.left}"></progress></p>`;
    html+='<div class="row">'+['recruit','build','march'].map(t=>`<button data-tab="${t}" class="${tab===t?'active':''}">${cap(t)}</button>`).join('')+'</div>';
    function command(action,label,desc=''){
      const v=E.preview(s,action), i=commands.push(action)-1;
      return `<button data-command="${i}" data-kind="${action.kind||action.type}" ${v.ok?'':'disabled'}>${label}<small>${desc}</small><small>${resources(v.cost)}</small>${!v.ok?`<small>${escape(v.error)}</small>`:''}</button>`;
    }
    if(tab==='attack'&&other){
      const action={type:'attack',from:p.id,to:other.id}, v=E.preview(s,action);
      html+=`<b>Assault → ${escape(other.name)}</b><p>${cap(other.terrain)} · ${v.ok?Math.round(v.odds*100)+'% chance of victory':'Unavailable'}</p>`+command(action,'Attack','Leave one behind');
    }else if(tab==='march'){
      const friends=p.neighbors.map(byId).filter(n=>n.ownerId===player);
      html+=`<p>Transfer to a connected ally</p><select aria-label="Destination" id="dest">${friends.map(n=>`<option value="${n.id}" ${n.id===target?'selected':''}>${escape(n.name)}</option>`).join('')}</select><div class="row"><select id="kind" aria-label="Troop type">${Object.entries(units).filter(([k])=>p.units[k]).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><input id="amount" type="number" value="1" min="1" aria-label="Troop count"></div><div id="move"></div>`;
    }else{
      const list=tab==='build'?benefits:units;
      html+='<div class="choices">'+Object.entries(list).map(([k,v])=>command({type:tab,from:p.id,kind:k,count:1},tab==='build'?cap(k)+' '+(p.buildings[k]>=2?'MAX':(p.buildings[k]?'↑ II':'I')):v,tab==='build'?v:'')).join('')+'</div>';
    }
    box.innerHTML=html+'<p class="note">Select a connected enemy to preview combat.</p>';
    if(tab==='march'){
      const update=()=>{
        commands=[];
        $('move').innerHTML=target?command({type:'move',from:p.id,to:target,kind:$('kind').value,count:Number($('amount').value)},'Move troops'):'No friendly road.';
      };
      const dest=$('dest');
      target=dest.value||null;
      dest.onchange=()=>{target=dest.value||null;update();map()};
      $('kind').oninput=$('amount').oninput=update;
      update();
    }
  }
  function render(){
    const mine=owned(player), f=faction(player), net=E.income(s,player);
    $('turn').textContent='Turn '+s.turn;
    $('supply').innerHTML=Object.entries(f.resources).map(([k,n])=>`<span><b>${k.toUpperCase()}</b> ${n} <small class="${net[k]<0?'warn':''}">${net[k]>=0?'+':''}${net[k]}</small></span>`).join('')+`<span><b>MORALE</b> ${Math.round(f.morale*100)}%</span>`;
    $('objective').innerHTML=`<b>Conquest</b> · ${mine.filter(p=>p.capital&&p.capital!==player).length}/3 rival capitals<br><b>Industry</b> · ${mine.length}/16 lands · ${mine.filter(p=>p.buildings.foundry).length}/4 foundries · ${f.streak}/3 rounds`;
    $('realms').innerHTML=s.factions.map(t=>`<span style="color:${t.strokeColor}">● ${escape(t.name)} · ${owned(t.id).length}</span>`).join('');
    $('end').disabled=busy||isOver()||s.active!==player;
    $('reset').disabled=$('resume').disabled=busy;
    $('save').disabled=busy||isOver();map();panel();
  }
  let ctx;
  function chime(hz){
    if(audio.isMuted()||!window.AudioContext)return;
    try{
      ctx??=new AudioContext();ctx.resume();
      [1,1.5].forEach((ratio,i)=>{
        const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+.1*i;
        o.frequency.value=hz*ratio;g.gain.setValueAtTime(.06,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);
        o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.25);
      });
    }catch{/* Decorative sound. */}
  }
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function march(a,b,captured,color){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const [x,y]=center(a),[u,v]=center(b),layer=$('effects');
    look((x+u)/2,(y+v)/2);
    layer.innerHTML=[0,1,2].map(n=>`<g transform="translate(${x+n*12-12} ${y-18+n*4})"><g class="soldier"><path d="M-5 4l-3 8M4 3l4 9M9 4v-25" stroke="#251b14" stroke-width="4"/><circle cy="-11" r="6" fill="#eee6cc" stroke="#272523"/><path d="M-8 -6H8V3L0 10L-8 3Z" fill="${color}" stroke="#f5da99" stroke-width="2"/></g></g>`).join('');
    layer.querySelectorAll('.soldier').forEach((n,i)=>n.animate(Array.from({length:9},(_,k)=>({transform:`translate(${(u-x)*k/8}px,${(v-y)*k/8-(k%2)*7}px)`})),{duration:480,delay:i*70,fill:'both'}));
    await wait(620);
    if(captured){
      layer.innerHTML=[-25,0,24].map(dx=>`<g transform="translate(${u+dx} ${v-12})"><path fill="#f65e24" stroke="#ffca53" stroke-width="4" d="M0 0Q-20 -6 -9 -34L-4 -21Q6 -27 2 -57Q29 -12 0 0Z"/></g>`).join('');
      layer.querySelectorAll('path').forEach(n=>n.animate([{opacity:1},{opacity:.6,transform:'scale(.85,1.25)'}],{duration:130,iterations:4,direction:'alternate'}));await wait(540);
    }
    layer.replaceChildren();
  }
  async function execute(action){
    const actor=s.active, a=byId(action.from), b=byId(action.to);
    const witnessed=actor===player||[a,b].some(p=>p&&E.visible(s,p.id,player));
    const result=E.act(s,action);
    if(!result.ok){say(result.error);return false}
    if(action.type!=='end'&&witnessed){
      if(b){
        if(action.type==='attack')audio.playAssault();else chime(155);
        await march(a,b,result.captured,faction(actor).color);
      }else if(actor===player)chime(action.type==='build'?392:260);
      say(actor===player?(result.message||cap(action.type)+' · '+a.name):`${faction(actor).name}: ${action.type} at ${(b||a).name}${result.captured?' — captured':''}.`);
    }
    return true;
  }
  async function issue(action){
    if(busy||isOver()||s.active!==player||!action)return;
    const check=E.preview(s,action);if(!check.ok)return say(check.error);
    busy=true;render();
    const old=structuredClone(s);
    try{
      await execute(action);target=null;if(['attack','move','end'].includes(action.type))tab='recruit';
      if(action.type==='end'){
        let turns=0;
        while(!isOver()&&s.active!==player){
          if(++turns>s.factions.length)throw Error('Invalid turn sequence');
          render();await wait(180);
          for(let i=0;i<8&&!isOver();i++){
            const next=AI.choose(s,E,i);
            if(!next||next.type==='end'||!E.preview(s,next).ok)break;
            await execute(next);render();
          }
          if(!isOver()&&!await execute({type:'end'}))throw Error('Rival turn failed');
        }
        if(!isOver()){
          if(byId(source)?.ownerId!==player)source=owned(player)[0].id;
          look(...center(byId(source)));say('Your command. Check supply and the campaign journal.');chime(330);
        }
      }
    }catch(err){s=old;console.error(err);say('Orders interrupted. Position restored. Please retry.');}
    finally{busy=false;$('effects').replaceChildren();render()}
  }
  $('orders').onclick=ev=>{
    const button=ev.target.closest('button');if(!button||button.disabled||busy)return;
    if(button.dataset.tab){tab=button.dataset.tab;target=null;panel();map()}
    else issue(commands[Number(button.dataset.command)]);
  };
  $('end').onclick=()=>issue({type:'end'});
  function boot(){
    tab='recruit';target=null;source=(owned(player).find(p=>p.capital===player)||owned(player)[0])?.id;
    $('land').innerHTML=art.terrain(s.provinces);render();home();
    if(source&&board.clientWidth<650)look(...center(byId(source)));
  }
  $('save').onclick=()=>{
    if(busy||isOver())return;
    try{localStorage.setItem(key,JSON.stringify({s,journal}));say('Campaign saved in this browser.')}
    catch{say('Save failed. Browser storage unavailable.')}
  };
  // Only copy mutable campaign values. Map geometry, yields and artwork come from the engine.
  function restore({s:saved,journal:log}){
    const fresh=E.create(1);
    function requireValid(ok){if(!ok)throw Error('Invalid campaign')}
    function count(n,min=0,max=Number.MAX_SAFE_INTEGER){
      requireValid(Number.isSafeInteger(n)&&n>=min&&n<=max);
      return n;
    }
    function copyCounts(dest,values,max){
      const keys=Object.keys(dest);
      requireValid(Object.keys(values).length===keys.length);
      for(const key of keys)dest[key]=count(values[key],0,max);
    }
    requireValid(Array.isArray(log)&&log.length<=40&&log.every(line=>typeof line==='string'));
    requireValid(saved.active===player&&saved.winner===null&&saved.reason==='');
    fresh.turn=count(saved.turn,1);
    fresh.rng=count(saved.rng,0,0xffffffff);
    requireValid(Array.isArray(saved.factions)&&saved.factions.length===fresh.factions.length);
    for(const [i,f] of fresh.factions.entries()){
      const data=saved.factions[i];
      requireValid(data.id===f.id&&Number.isFinite(data.morale)&&data.morale>=.3&&data.morale<=1);
      f.morale=data.morale;
      f.streak=count(data.streak,0,2);
      copyCounts(f.resources,data.resources);
    }
    requireValid(Array.isArray(saved.provinces)&&saved.provinces.length===fresh.provinces.length);
    for(const [i,p] of fresh.provinces.entries()){
      const data=saved.provinces[i], job=data.construction;
      requireValid(data.id===p.id&&fresh.factions.some(f=>f.id===data.ownerId));
      p.ownerId=data.ownerId;
      copyCounts(p.units,data.units);
      count(Object.values(p.units).reduce((a,b)=>a+b),1);
      copyCounts(p.buildings,data.buildings,2);
      if(job!==null){
        const {type,total,left}=job;
        requireValid(typeof type==='string'&&Object.hasOwn(p.buildings,type)&&p.buildings[type]<2);
        requireValid(total===1+p.buildings[type]+Number(['fortress','foundry'].includes(type)));
        p.construction={type,left:count(left,1,total),total};
      }
      if(data.recruited!==undefined)p.recruited=count(data.recruited,0,1+p.buildings.barracks);
      if(data.attacked!==undefined){
        requireValid(typeof data.attacked==='boolean');
        p.attacked=data.attacked;
      }
    }
    requireValid(fresh.provinces.some(p=>p.ownerId===player));
    for(const f of fresh.factions){
      const held=fresh.provinces.filter(p=>p.ownerId===f.id);
      requireValid(held.filter(p=>p.capital&&p.capital!==f.id).length<3);
      requireValid(!f.streak||(held.length>=16&&held.filter(p=>p.buildings.foundry).length>=4));
    }
    return fresh;
  }
  $('resume').onclick=()=>{
    if(busy)return;
    const previous=s,log=journal;
    try{
      const data=JSON.parse(localStorage.getItem(key));if(!data)return say('No saved Iron & Grain campaign in this browser.');
      const restored=restore(data);
      if(!confirm('Replace this campaign with the saved position?'))return;
      s=restored;journal=data.journal;boot();say('Campaign resumed.');
    }catch{
      if(s!==previous){s=previous;journal=log;boot()}
      say('Could not restore this save.');
    }
  };
  $('reset').onclick=()=>{
    if(!busy&&confirm('Start over? Your last manual save will remain available.')){s=E.create();journal=[];boot();say('A new campaign begins.')}
  };
  $('guide').onclick=()=>document.querySelector('dialog').showModal();
  function sound(){$('sound').textContent=audio.isMuted()?'Sound off':'Sound on'}
  $('sound').onclick=()=>{audio.toggle();sound();chime(240)};
  sound();boot();say('You command Valoria. Choose a province, then recruit, build or march.');
})();
