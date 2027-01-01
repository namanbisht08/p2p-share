/* Peer 2 Peer home page motion: file tiles in orbit, words that light up on scroll, and the letters that ride the right edge.
   All decoration. It never reads anything about the visitor, and only loads the two dance pictures, after everything else.
   The app script in index.html works without it. */
(function(){
const root=document.documentElement, RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

/* one colour and one drawing per kind of file, on an 88 grid */
const P='#fff8e7', K='#14211b';
const ART={
 photo:['#3f8fd2',`<rect x="18" y="20" width="52" height="48" rx="5" fill="${P}"/><circle cx="55" cy="34" r="6" fill="#f2b632"/><path d="M22 64l15-22 11 14 7-8 11 16z" fill="${K}"/>`],
 video:['#e2574c',`<rect x="15" y="22" width="58" height="44" rx="6" fill="${K}"/><path d="M15 33h58" stroke="${P}" stroke-width="3"/><path d="M24 22l-5 11M38 22l-5 11M52 22l-5 11M66 22l-5 11" stroke="${P}" stroke-width="4"/><path d="M38 40v19l16-9.500z" fill="${P}"/>`],
 doc:['#f2b632',`<path d="M25 16h27l13 13v43H25z" fill="${P}"/><path d="M52 16v13h13" fill="none" stroke="${K}" stroke-width="3"/><path d="M33 40h24M33 49h24M33 58h15" stroke="${K}" stroke-width="4"/>`],
 zip:['#8a62d6',`<rect x="23" y="16" width="42" height="56" rx="5" fill="${P}"/><path d="M44 16v30" stroke="${K}" stroke-width="7" stroke-dasharray="4 4"/><rect x="37" y="47" width="14" height="17" rx="4" fill="${K}"/><rect x="41.500" y="54" width="5" height="6" fill="${P}"/>`],
 music:['#e56aa6',`<path d="M35 60V27l28-7v33" fill="none" stroke="${P}" stroke-width="6"/><path d="M35 36l28-7" stroke="${P}" stroke-width="6"/><ellipse cx="28" cy="61" rx="9" ry="7.500" fill="${P}"/><ellipse cx="56" cy="54" rx="9" ry="7.500" fill="${P}"/>`],
 text:['#48b97b',`<path d="M16 22h56v36H42L29 70V58H16z" fill="${P}"/><path d="M26 34h36M26 45h23" stroke="${K}" stroke-width="5"/>`],
 code:['#2f4a40',`<path d="M33 28L18 44l15 16M55 28l15 16-15 16" fill="none" stroke="${P}" stroke-width="6.500"/><path d="M49 22L39 66" stroke="#5fd38d" stroke-width="6.500"/>`],
 sheet:['#1f9d8b',`<rect x="17" y="20" width="54" height="48" rx="4" fill="${P}"/><path d="M17 33h54M17 45h54M17 57h54M35 20v48M53 20v48" stroke="${K}" stroke-width="3"/><rect x="37" y="35" width="14" height="8" fill="#f2b632"/>`],
 cube:['#e8823a',`<path d="M44 15l26 14v30L44 73 18 59V29z" fill="${P}"/><path d="M44 44v29l26-14V29z" fill="${K}"/><path d="M18 29l26 15 26-15" fill="none" stroke="${K}" stroke-width="3"/>`],
 link:['#5468d9',`<g fill="none" stroke="${P}" stroke-width="7"><path d="M40 52L56 36"/><path d="M36 41l-9 9a9.500 9.500 0 0 0 13.500 13.500l9-9"/><path d="M52 47l9-9A9.500 9.500 0 0 0 47.500 24.500l-9 9"/></g>`]
};
const ORBIT=Object.keys(ART);   // these ten orbit; the two below are only for the cards
ART.qr=['#2f4a40',`<g fill="none" stroke="${P}" stroke-width="6"><rect x="20" y="20" width="18" height="18"/><rect x="50" y="20" width="18" height="18"/><rect x="20" y="50" width="18" height="18"/></g><path d="M47 47h9v9h-9zM62 47h9v9h-9zM54 62h9v9h-9z" fill="#5fd38d"/>`];
ART.people=['#e56aa6',`<circle cx="33" cy="33" r="10" fill="${P}"/><path d="M15 68c0-14 8-20 18-20s18 6 18 20z" fill="${P}"/><circle cx="59" cy="37" r="8" fill="${K}"/><path d="M55 68c0-9-2-14-5-18 12-4 23 3 23 18z" fill="${K}"/>`];
const svg=k=>`<svg viewBox="0 0 88 88" aria-hidden="true">${ART[k][1]}</svg>`;
window.ART2={kinds:ORBIT,tile:k=>`<span class="tl" style="--c:${ART[k][0]}">${svg(k)}</span>`};   // the courier carries the same tiles

/* every character of an element with its centre on screen, spaces left out */
function chars(el){
  const out=[], w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), r=document.createRange();
  for(let n;n=w.nextNode();) for(let i=0;i<n.length;i++){ const c=n.data[i]; if(/\s/.test(c))continue;
    r.setStart(n,i); r.setEnd(n,i+1); const b=r.getBoundingClientRect(); out.push({c,x:b.left+b.width/2,y:b.top+b.height/2,em:!!n.parentElement.closest('em')}) }
  return out;
}

function boot(){
  const hero=$('.hero'), text=$('.hcol'), h1=$('#title'), main=$('#main');
  const flipTheme=()=>{ const light=root.dataset.theme!=='light'; if(light)root.dataset.theme='light'; else delete root.dataset.theme;   // not saved: the site keeps nothing in the browser
    $('#theme').textContent=light?'Dark':'Light'; $('meta[name=theme-color]').content=light?'#f7f3e8':'#0e1311'; if(!root.classList.contains('recv'))readColours() };
  $('#theme').onclick=()=>{ if(!RM&&document.startViewTransition) document.startViewTransition(flipTheme); else flipTheme() };
  if(root.classList.contains('recv')) return;

  $$('[data-send]').forEach(b=>b.onclick=()=>{ scrollTo({top:0,behavior:'instant'}); const d=$('#drop'); if(d)d.click() });
  $$('[data-art]').forEach(e=>{ e.style.setProperty('--c',ART[e.dataset.art][0]); e.innerHTML=svg(e.dataset.art) });

  /* ---------- blocks that sharpen as they arrive ---------- */
  const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('on'); io.unobserve(e.target) } }),{rootMargin:'0px 0px -10% 0px'});
  $$('.rv,.fsec').forEach(e=>io.observe(e));

  /* ---------- the hero: tiles in orbit; choosing files pulls them into "This tab" ---------- */
  const cv=$('#sky'), cx=cv.getContext('2d'), RINGS=[{x:.315,y:.40,s:.72,v:.05,b:2.2,o:.6},{x:.40,y:.52,s:.95,v:-.036,b:0,o:1},{x:.50,y:.66,s:1.14,v:.026,b:0,o:1}];
  const T=ORBIT.map((k,i)=>{ const r=i%3, el=document.createElement('div'); el.className='t'; el.style.setProperty('--c',ART[k][0]); el.innerHTML=svg(k); el.style.filter=RINGS[r].b?`blur(${RINGS[r].b}px)`:''; $('#tiles').append(el);
    return {el,r,a:Math.floor(i/3)/(r?3:4)*Math.PI*2+r*.9+.4,c:ART[k][0]} });
  let W=0,H=0,mx=0,my=0,px=0,py=0,visible=true,raf=0,dots='',gather=0,aim=null,paused=false,clock=0,prev=0;
  function readColours(){ dots=getComputedStyle(root).getPropertyValue('--mut') }
  function size(){ const d=Math.min(devicePixelRatio||1,2); W=hero.clientWidth; H=hero.clientHeight; cv.width=W*d; cv.height=H*d; cx.setTransform(d,0,0,d,0,0) }
  function draw(now){
    clock+=Math.min(100,Math.max(0,now-prev)); prev=now;   // its own clock, so pausing or hiding the tab never makes the tiles jump
    const s=RM?0:clock/1000, m=W<800, g=gather?clamp((now-gather)/900):0, tx=text.offsetLeft, ty=text.offsetTop, tw=text.offsetWidth, th=text.offsetHeight;
    px+=(mx-px)*.05; py+=(my-py)*.05; cx.clearRect(0,0,W,H);
    const ring=r=>{ const R=RINGS[r], k=(r+1)*27; return {x:W/2-px*k,y:H/2-py*k,rx:(m?R.x*1.75:R.x)*W,ry:(m?R.y*1.05:R.y)*H} };
    cx.lineWidth=1; cx.strokeStyle=dots; cx.globalAlpha=.22*(1-g); cx.setLineDash([2,9]);
    for(let r=0;r<3;r++){ const q=ring(r); cx.beginPath(); cx.ellipse(q.x,q.y,q.rx,q.ry,0,0,7); cx.stroke() }
    cx.setLineDash([]); cx.lineWidth=2.5;
    T.forEach((t,i)=>{ const R=RINGS[t.r], q=ring(t.r), a=t.a+s*R.v, dir=Math.sign(R.v); let x=q.x+Math.cos(a)*q.rx, y=q.y+Math.sin(a)*q.ry, sc=R.s, op=R.o;
      const near=clamp(Math.hypot(Math.max(tx-x,0,x-tx-tw),Math.max(ty-y,0,y-ty-th))/80); op=mix(.1,op,near);   // step back behind the words
      cx.strokeStyle=t.c;   // the trail, in the file's own colour
      for(let j=0;j<26;j++){ const b=a-dir*(.02+j*.027), e=b-dir*.03; cx.globalAlpha=(1-j/26)*.75*op*(1-g); cx.beginPath(); cx.ellipse(q.x,q.y,q.rx,q.ry,0,Math.min(b,e),Math.max(b,e)); cx.stroke() }
      if(g&&aim){ const e=ease(clamp(g*1.6-i*.06)); x=mix(x,aim.x,e); y=mix(y,aim.y,e); sc=mix(sc,.3,e); op=mix(op,0,clamp(e*4-3)) }
      t.el.style.transform=`translate3d(${x}px,${y}px,0) scale(${sc})`; t.el.style.opacity=op });
    cx.globalAlpha=1;
    if(g>=1){ gather=0; hero.classList.add('away') }
  }
  function loop(now){ raf=0; draw(now); start() }
  function start(){ if(!raf&&!RM&&(!paused||gather)&&visible&&!document.hidden&&!hero.classList.contains('away')) raf=requestAnimationFrame(loop) }
  readColours(); size(); draw(0);
  new ResizeObserver(()=>{ size(); draw(performance.now()) }).observe(hero);
  new IntersectionObserver(e=>{ visible=e[0].isIntersecting; start() }).observe(hero);
  document.addEventListener('visibilitychange',start);
  hero.addEventListener('pointermove',e=>{ mx=e.clientX/W-.5; my=e.clientY/innerHeight-.5 });
  const stop=$('#still'); stop.hidden=RM;
  stop.onclick=()=>{ paused=!paused; root.classList.toggle('paused',paused); stop.textContent=paused?'Play motion':'Pause motion'; start() };
  // the app swaps #route in when a link is made and out when sharing stops
  let sending=false;
  new MutationObserver(()=>{ const r=$('#route'); if(!!r===sending)return; sending=!!r;
    if(r){ scrollTo({top:0,behavior:'instant'}); const b=r.querySelector('.win.a').getBoundingClientRect(), h=hero.getBoundingClientRect(); aim={x:b.left-h.left+b.width/2,y:b.top-h.top+b.height/2};
      if(RM) hero.classList.add('away'); else gather=performance.now() }
    else{ scrollTo({top:0,behavior:'instant'}); gather=0; hero.classList.remove('away') }
    start(); update() }).observe(main,{childList:true});
  start();
  // the moonwalk comes last: only when the page has loaded, he is shown at this size, and data saving is off
  const dance=()=>{ if(sending||getComputedStyle($('.hero>.mj')).display==='none'||navigator.connection?.saveData)return;
    Promise.all(['body','legs'].map(n=>{ const i=new Image(); i.fetchPriority='low'; i.src=`/courier/dance-${n}.webp`; return i.decode() })).then(()=>root.classList.add('dance'),()=>{}) };
  if(document.readyState==='complete')dance(); else addEventListener('load',dance);

  /* ---------- scroll ---------- */
  const track=$('#track'), lane=$('#lane'), car=$('#car'), arr=$('#arr'), tag=$('.tag');
  // section headings and leads, split into words that light up one after another
  const texts=RM?[]:$$('.fsec h2,.fsec .lead').map(el=>{ const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), nodes=[]; for(let n;n=w.nextNode();)nodes.push(n);
    for(const n of nodes) n.replaceWith(...n.data.split(/(\s+)/).filter(Boolean).map(s=>{ if(!s.trim())return s; const e=document.createElement('span'); e.className='wd'; e.textContent=s; return e }));
    return {el,wd:[...el.querySelectorAll('.wd')],big:el.tagName==='H2',last:-1} });

  // the right edge: the headline flies up there letter by letter, then each section's name climbs the edge the same way
  const edge=$('#edge'), wide=matchMedia('(min-width:1160px) and (min-height:600px)'), secs=$$('.fsec'), F=20, SMALL=.62;
  let E=[], bar=0;
  function measure(){
    edge.querySelectorAll('.w,.l').forEach(e=>e.remove()); E=[]; bar=$('.band').offsetHeight;
    if(RM||!wide.matches||sending) return;
    const fs=parseFloat(getComputedStyle(h1).fontSize), line=document.createElement('div'); line.className='w'; edge.append(line);
    E=[h1.textContent,...secs.map(s=>s.dataset.w)].map((name,i)=>{ line.textContent=name; const right=line.getBoundingClientRect().right, from=i?null:chars(h1);
      const L=chars(line).map((c,k)=>{ const el=document.createElement('span'); el.className='l'; el.textContent=c.c; el.style.fontSize=(i?F:fs)+'px'; if(from&&from[k].em)el.classList.add('em'); edge.append(el);
        return {el,off:right-c.x,hx:from&&from[k].x,hy:from&&from[k].y+scrollY} });   // off: distance from the name's right end
      return {L,len:Math.max(...L.map(l=>l.off)),k:i?1:F/fs,sec:i?secs[i-1]:null} });
    line.remove();
  }
  function rail(Y,V){
    if(!E.length){ root.classList.remove('fly'); return }
    const X=innerWidth-48, VX=innerWidth-34, n=E.length, S=1.3;
    // v: how far each name has come, 0 waiting in the list, 1 settled at the top
    const end=root.scrollHeight-V;
    const v=E.map(e=>{ if(!e.sec)return clamp(Y/(V*.5));
      const t=e.sec.getBoundingClientRect().top+Y, b=Math.min(t-V*.18,end-2), a=Math.min(t-V*.98,b-V*.4); return clamp((Y-a)/(b-a)) });   // the last names must settle before the page runs out
    const settled=v.map((x,i)=>ease(clamp(i?(x-.72)/.28:x))), act=settled.map((x,i)=>x*(1-(settled[i+1]||0)));
    root.classList.toggle('fly',v[0]>0); E[0].L.forEach(l=>l.el.hidden=!v[0]);
    let top=bar+28;
    E.forEach((e,i)=>{ const s=mix(SMALL,1,act[i]), by=V-26-(n-1-i)*18, N=e.L.length, vy=mix(V-90-e.len*SMALL/2,bar+110+e.len*SMALL/2,clamp((v[i]-.12)/.76));
      e.L.forEach((l,k)=>{ const rank=(N-1-k)/N, st=(a,b)=>clamp(clamp((v[i]-a)/(b-a))*(1+S)-S*rank);   // the last letter leads
        let x,y,rot=0,sc=s;
        const tx=X-l.off*s, ty=top;
        if(!i){ const t=ease(st(0,1)); x=mix(l.hx,tx,t); y=mix(l.hy-Y,ty,t); sc=mix(1/e.k,s,t) }
        else{ const up=st(0,.34), over=st(.62,1), sx=VX, sy=vy+(l.off-e.len/2)*SMALL;   // on the edge the name reads upwards
          x=mix(X-l.off*SMALL,sx,Math.sin(up*Math.PI/2)); y=mix(by,sy,1-Math.cos(up*Math.PI/2)); rot=-90*ease(up); sc=SMALL;
          if(over){ x=mix(sx,tx,Math.sin(over*Math.PI/2)); y=mix(sy,ty,1-Math.cos(over*Math.PI/2));   // across first, then up, so no letter passes over one that has landed
            rot=-90*(1-ease(over)); sc=mix(SMALL,s,over) } }
        l.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${rot}deg) scale(${sc*e.k})`; l.el.style.opacity=mix(.6,1,i?act[i]:Math.max(act[0],1-settled[0])) });
      top+=mix(17,31,act[i])*settled[i] });
    const all=clamp(Y/(root.scrollHeight-V)); $('#run').style.transform=`translateY(${bar+all*(V-bar-26)}px)`; $('#run span').textContent=Math.round(all*100)+'%';
  }
  function words(Y,V){
    const left=root.scrollHeight-V-Y;   // near the end of the page everything is lit, however tall the window
    const p=texts.map(t=>Math.max(clamp((V*.96-t.el.getBoundingClientRect().top)/(V*(t.big?.38:.32))),1-clamp(left/(V*.12))));
    texts.forEach((t,j)=>{ if(p[j]===t.last)return; t.last=p[j]; const n=t.wd.length, soft=t.big?1.6:5;
      t.wd.forEach((w,i)=>{ const q=clamp((p[j]*(n+soft)-i)/soft); w.style.opacity=mix(t.big?0:.4,1,q); if(t.big){ w.style.transform=q<1?`translateY(${(1-q)*.45}em)`:''; w.style.filter=q<1?`blur(${(1-q)*10}px)`:'' } }) });
  }
  function update(){
    if(sending)return; const Y=scrollY, V=innerHeight, r=track.getBoundingClientRect(), stick=bar+tag.offsetHeight;
    const p=RM?1:ease(clamp((stick-r.top)/(r.height-Math.min(V,1400)+stick)*1.2-.05)), half=innerWidth<=800?56:95, wl=lane.clientWidth;
    rail(Y,V); words(Y,V);
    lane.style.setProperty('--p',p); car.style.transform=`translateX(${mix(half,wl-half,p)}px)`; lane.classList.toggle('done',p>=1);
    arr.textContent=p>=1?'Got it':p>0?Math.round(p*100)+'%':'Waiting';
  }
  let tick=0; const queue=()=>{ if(!tick)tick=requestAnimationFrame(()=>{ tick=0; update() }) };
  const again=()=>{ measure(); update() };
  addEventListener('scroll',queue,{passive:true}); addEventListener('resize',again);
  new MutationObserver(()=>setTimeout(again)).observe(main,{childList:true});   // the headline moves when the tool above it changes
  main.addEventListener('click',()=>setTimeout(again)); main.addEventListener('folded',again);
  again(); document.fonts.ready.then(again);
  setTimeout(again,60);   // the app script fills the tool right after this runs

  /* the example code on its card */
  const AB='23456789ABCDEFGHJKMNPQRSTUVWXYZ', any=()=>AB[Math.random()*AB.length|0], flip=$$('#flip span');
  let turns=0; if(!RM) setInterval(()=>{ const y=flip[0].getBoundingClientRect().top; if(document.hidden||sending||paused||turns>3||y<0||y>innerHeight)return; turns++; flip.forEach((s,i)=>{ let n=0; const id=setInterval(()=>{ s.textContent=any(); if(n++>5+i*2)clearInterval(id) },45) }) },3400);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
