// The Iron Marches — static atlas and state-driven settlement miniatures.
(() => {
  'use strict';
  const center = p => [288 + 320*p.col + 160*(p.row%2), 214 + 156*p.row];
  const use = (id,x,y,s=1) => `<use href="#ia-${id}" transform="translate(${x} ${y}) scale(${s})"/>`;
  const line = (d,c,w,extra='') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  const tile = (id,d) => `<g id="ia-${id}">${d}</g>`;
  const hex = 'M0 -104L160 -52V52L0 104 -160 52V-52Z';
  const coast = 'M128 162'+ 'l160 -52 160 52'.repeat(6)+'v104l160 52v104l-160 52v104l160 52v104'+
    'l-160 52 -160 -52'.repeat(6)+'v-104l-160 -52v-104l160 -52v-104l-160 -52Z';
  const river = 'M1088 126V266L1248 318V422L1088 474V578L1248 630V772';
  const defs = `<defs>
    <radialGradient id="ia-sea"><stop stop-color="#438e89"/><stop offset=".8" stop-color="#225968"/><stop offset="1" stop-color="#102f43"/></radialGradient>
    <linearGradient id="ia-cliff" x2="0" y2="1"><stop stop-color="#9d855e"/><stop offset="1" stop-color="#54423a"/></linearGradient>
    <pattern id="ia-swells" width="118" height="52" patternUnits="userSpaceOnUse"><path d="M6 14q9 3 22 0t17 0M19 18h10M72 37q13 2 25 -1M81 40h8M60 7h4" fill="none" stroke="#ace3d6" opacity=".23"/></pattern>
    <pattern id="ia-grass" width="89" height="67" patternUnits="userSpaceOnUse"><path d="M5 20l21 -6 13 4 -24 5zM50 53l20 -8 16 5 -27 7z" fill="#ffe696" opacity=".18"/><path d="M8 37l3 3 -1 -6 3 5 5 -4M48 12l4 4 3 -6M35 57l3 4 4 -3M68 28h4M26 25h6" fill="none" stroke="#425a39" opacity=".45"/></pattern>
    <pattern id="ia-rows" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(63)"><path d="M1 0V6" stroke="#88532b" stroke-width="2" opacity=".55"/></pattern>
    ${tile('pine',`<ellipse cx="5" rx="13" ry="4" fill="#203832" opacity=".38"/><path fill="#603e26" d="M-2 0v-10h4V0z"/><path fill="#153f39" d="M0 -37L-8 -19h3L-12 -10h5L-14 -4Q0 2 14 -5L7 -10h5L5 -20h3Z"/><path fill="#347052" d="M0 -36L-8 -19l5 -2 -8 11 7 -3 -8 8 13 -4 -3 -3 6 -2 -6 -8 4 1Z"/><path fill="#92a855" d="M0 -34l-6 13 5 -4 -1 5 -6 8 8 -5 -3 1Z"/>`)}
    ${tile('peak',`<path fill="#515962" d="M-54 0l20 -25 8 -3 23 -49 17 26 6 3 13 22 9 3 18 22 -42 7 -37 -4Z"/><path fill="#b2a585" d="M-54 0l20 -25 8 -3 23 -49 -6 39 6 -7 -12 28 -17 14 13 -27Z"/><path fill="#798182" d="M-3 -77l16 43 6 5 10 25 -23 -19 -9 -22 -6 7Z"/><path fill="#f7eccc" d="M-3 -77l17 26 6 3 6 12 -15 -11 1 8 -12 -15 -9 17 2 -12 -13 9Z"/><path fill="#374747" d="M-17 4l19 -28 -4 19 10 -6 9 15 16 -18 19 16 -26 5Z"/>`)}
    ${tile('mine',`<path fill="#302b2b" stroke="#cb9757" stroke-width="4" d="M-15 0v-16l7 -8H8l7 8V0Z"/><path d="M-6 -6L-14 9M6 -6L14 9M-12 4H12M-9 0H9" stroke="#60402e" stroke-width="3"/><path d="M-14 -14h4v6h-4z" fill="#ffbd48"/>`)}
    ${tile('farm',`<path id="ia-plot" fill="#e3b651" stroke="#987438" d="M-46 0L0 -22 43 -1 -3 21Z"/><use href="#ia-plot" fill="none" style="opacity:.4"/><path fill="url(#ia-rows)" d="M-46 0L0 -22 43 -1 -3 21Z"/><path fill="#b67d30" d="M-46 0l43 21 46 -22v4L-3 25 -46 4Z"/>`)}
    ${tile('span',`<path d="M-33 10Q0 -1 33 10V-9Q0 -19 -33 -9Z" fill="#bc854c" stroke="#533728" stroke-width="4"/><path d="M-26 -9v17m6 -18V6m7 -17V5m7 -17V4m6 -16V4m6 -16V4m7 -15V5m7 -15V6m6 -15V8" stroke="#6d4428"/><path d="M-33 -13Q0 -23 33 -13M-33 5Q0 -5 33 5" stroke="#f7cf84" stroke-width="3" fill="none"/><path d="M-30 -18v12m60 -12v12M-30 0v12M30 0v12" stroke="#583c2e" stroke-width="5"/>`)}
  </defs>`;

  function landscape(p) {
    const [x,y] = center(p), kind = p.terrain;
    let seed = 73 + x*3 + y;
    const rand = n => Math.floor(((seed = seed*16807%2147483647)/2147483647)*n);
    let scene = '';
    for (const side of [-1,1]) {
      const edge = (p.col===2 && side===1)||(p.col===3 && side===-1);
      const a = side*(edge?104:113);
      if (kind==='pass'||(kind==='mine' && side===-1)) {
        scene += use('peak',a-side*26,-25,.76)+use('peak',a,-6,edge?.78:.95);
        if (kind==='mine') scene += use('mine',a,0);
      } else if (kind==='farm'||(kind==='plain' && side===1)) {
        scene += use('farm',a,-23,.83)+use('farm',a-side*9,24,.92);
      }
      const dense = kind==='forest';
      for(let i=0;i<(dense?14:5);i++) {
        const py = (dense?-46:11)+i*7+rand(5);
        scene += use('pine',side*(87+rand(edge?39:57)),py,(55+rand(55))/100);
      }
    }
    return `<g transform="translate(${x} ${y})">${scene}</g>`;
  }

  function terrain(provinces) {
    const ps = Object.values(provinces), byId = new Map(ps.map(p=>[p.id,p]));
    let ground='', roads='', spans='', scenery='';
    const visited = new Set();
    const hues = {forest:'#779452',farm:'#b7b459',mine:'#999262',pass:'#8a926d',plain:'#9caf59',bridge:'#98ad68'};
    for(const p of ps) {
      const [x,y] = center(p);
      ground += `<path transform="translate(${x} ${y})" d="${hex}" fill="${hues[p.terrain]||hues.plain}"/>`;
      scenery += landscape(p);
      for(const id of p.neighbors || []) {
        const q=byId.get(id), key=[id,p.id].sort().join(':');
        if(!q || visited.has(key)) continue;
        visited.add(key);
        const [u,v]=center(q), mx=(x+u)/2, my=(y+v)/2;
        if((p.col<3)!==(q.col<3)) {
          if(key!=='p3:p4' && key!=='p21:p22') continue;
          spans += use('span',mx,my);
        }
        roads += `M${x} ${y}Q${(x+mx)/2+10} ${(y+my)/2-12} ${mx} ${my}T${u} ${v}`;
      }
    }
    return `${defs}<g pointer-events="none" stroke-linejoin="round" stroke-linecap="round">
      <path fill="url(#ia-sea)" d="M0 0H2336V896H0Z"/><path fill="url(#ia-swells)" d="M0 0H2336V896H0Z"/>
      <g transform="translate(0 10)">${line(coast,'#74dacc',72,'opacity=".12"')}${line(coast,'#8ff6d8',42,'opacity=".23"')}${line(coast,'#d1f0cf',24)}
      <path d="${coast}" fill="url(#ia-cliff)" stroke="#493d34" stroke-width="19"/>
      ${line(coast,'#947454',15)}${line(coast,'#c4a174',13,'stroke-dasharray="3 14 6 22"')}</g>
      <path d="${coast}" fill="#9ba852" stroke="#efcf87" stroke-width="13"/>${ground}<path d="${coast}" fill="url(#ia-grass)"/>
      ${line(river,'#675b41',42)}${line(river,'#eed89a',36)}${line(river,'#54b8ae',30)}${line(river,'#277e8d',20)}${line(river,'#bce9d1',2,'stroke-dasharray="14 34 4 18"')}
      ${line(roads,'#745536',10,'opacity=".55"')}${line(roads,'#e6bf7a',7)}${line(roads,'#fff0ae',2,'stroke-dasharray="6 9"')}${scenery}${spans}</g>`;
  }
  // Bases are aligned to a common ground plane; roofs inherit the faction colour.
  const house = `<path fill="#efd6a0" d="M-15 -19L2 -13V1L-15 -5Z"/><path fill="#a67a55" d="M2 -13L15 -19V-5L2 1Z"/>
    <path fill="currentColor" d="M-18 -19L-7 -31 7 -27 18 -19 2 -12Z"/><path fill="#302133" opacity=".46" d="M-7 -31L2 -12 18 -19 7 -27Z"/>
    <path fill="#523624" stroke="none" d="M-11 -4v-10l5 2v10ZM6 -10l3 -1v5l-3 1Z"/>`;
  const turret = `<path fill="#e4d1ac" d="M-9 -30H9V-4L0 0 -9 -4Z"/><path fill="#958069" d="M0 -26L9 -30V-4L0 0Z"/><path fill="currentColor" d="M-12 -30L0 -51 12 -30 0 -25Z"/><path fill="#272032" opacity=".46" d="M0 -51L12 -30 0 -25Z"/><path d="M-5 -20v6M5 -21v6" stroke-width="2.5"/>`;
  const buildings = {
    granary: [-68,-2,`<path fill="#d7a052" d="M-12 -19H12V-4Q0 3 -12 -4Z"/><path fill="#ffe094" d="M-15 -18L0 -32 15 -18Q0 -11 -15 -18Z"/><path d="M-12 -10Q0 -5 12 -10M-6 -15V-3M5 -15V-3" fill="none"/>`],
    foundry: [67,-1,house+`<path fill="#76554a" d="M3 -21V-40h8v22Z"/><path fill="#ff9e35" d="M-12 -4v-7q4 -9 8 0v10Z"/><path stroke="#fff1d7" opacity=".7" fill="none" stroke-width="4" d="M7 -44q-4 -4 4 -7t3 -6"/>`],
    barracks: [-39,3,house+`<path d="M-14 -36L-3 -17M-2 -36L-15 -17" stroke="#fbedc2" stroke-width="3"/><path fill="currentColor" d="M-15 -26H-2Q-2 -15 -9 -14Q-15 -17 -15 -26Z"/>`],
    watchtower: [49,-21,turret+`<path fill="#805035" d="M-13 -28L0 -23 13 -28V-21L0 -16 -13 -21Z"/>`],
    fortress: [-47,-21,`<path fill="#c2ab8e" d="M0 0V-20h6v4h6v-4h6v4h6v-4h6v18Z"/>`+turret],
    marketplace: [34,4,`<path fill="#985737" d="M-14 -5L4 1 15 -5V-12L-14 -17Z"/><path fill="#fff2cb" d="M-18 -17L-6 -27 18 -20 6 -10Z"/><path d="M-14 -16L-2 -26M-6 -14L6 -24M2 -12L14 -21" stroke="#b73831" stroke-width="4"/>`]
  };
  function town(p,color) {
    const b=p.buildings||{}, large=p.capital||b.fortress;
    let s = `<ellipse cy="-6" rx="65" ry="14" fill="#253227" opacity=".4" stroke="none"/>`;
    const place=(x,y,k,body)=>`<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
    for(const [key,[x,y,body]] of Object.entries(buildings)) {
      if(y< -10 && b[key]) s+=place(x,y,b[key]===2?1.22:1,body);
    }
    s+=place(-24,-10,.87,house)+place(22,-10,.94,house);
    if(large) s+=place(-17,-11,1.06,turret)+place(17,-11,1.06,turret);
    s+=`<path d="M0 -39V-89" stroke-width="3"/><path fill="currentColor" d="M0 -88Q10 -92 19 -87T36 -87L29 -80 35 -73Q24 -69 16 -74T0 -74Z"/><path fill="#fff0b4" stroke="none" d="M10 -87l4 6 -4 5 -4 -6Z"/>`;
    s+=place(0,2,large?1.29:1,turret)+`<path fill="#47302a" d="M-5 0V-9Q0 -17 5 -9V0Z"/>`;
    for(const [key,[x,y,body]] of Object.entries(buildings)) {
      if(y>=-10 && b[key]) s+=place(x,y,b[key]===2?1.24:1,body);
      if(b[key]===2) s+=place(x,y-5,1,'<path fill="#ffd457" d="M0 -7L5 -2 0 3 -5 -2Z"/>');
    }
    if(p.construction) {
      const [x,y]=buildings[p.construction.type]||[64,0];
      const frame='M-16 0V-36M16 0V-36M-16 0L16 -28M16 0L-16 -28M-20 -28H20M-20 -13H20';
      s+=place(x,y,1,line(frame,'#513122',4)+line(frame,'#e7af62',2));
    }
    return `<g pointer-events="none" color="${color||'#807469'}" stroke="#392b27" stroke-width="1.5" stroke-linejoin="round">${s}</g>`;
  }
  (window.VV ||= {}).ironArt = {terrain,town};
})();
