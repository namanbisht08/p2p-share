/* The courier: he carries the file from one tab to the other on the send and receive screens.
   Where he stands is the real share of bytes moved, never a guess. Sounds play once per moment and can be muted;
   the choice is not saved, because the site keeps nothing in the browser. Loaded after home-art.js, which has the file drawings. */
const V='?v=3';   // raise when a pose or clip changes
const Sound=(()=>{
  const files={}; let ctx=null, cur=null, on=true;
  // browsers only allow sound after a tap or a key press, so the first one gets it ready
  const wake=()=>{ if(!on)return; try{ ctx??=new (window.AudioContext||window.webkitAudioContext)(); if(ctx.state!=='running')ctx.resume().catch(()=>{}) }catch{} };
  addEventListener('pointerup',wake,true); addEventListener('keydown',wake,true);
  const load=k=>files[k]??=fetch(`/courier/${k}.mp3${V}`).then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)).catch(()=>{ delete files[k] });
  const stop=()=>{ if(!cur)return; const {s,g}=cur; cur=null; g.gain.setTargetAtTime(0,ctx.currentTime,.02); s.stop(ctx.currentTime+.1) };
  return { load, get on(){ return on }, last:null,
    set(v){ on=v; if(v)wake(); else stop() },
    async play(k){ if(!on||!ctx)return;
      try{ const raw=await load(k); if(!raw)return; const b=await ctx.decodeAudioData(raw.slice(0)); if(!on||ctx.state!=='running')return;   // too late is worse than silent
        stop(); const s=ctx.createBufferSource(), g=ctx.createGain(); g.gain.value=.7; s.buffer=b; s.connect(g).connect(ctx.destination); s.start(); cur={s,g}; this.last=k }catch{} } };
})();

class Courier{
  static MANY=10; static BIG=1073741824; static BORED=60000;
  static kind(f){ if(f.note)return 'text'; const x=(f.name||'').split('.').pop().toLowerCase();
    for(const [k,r] of [['photo',/^(jpe?g|png|gif|webp|avif|heic|bmp|svg)$/],['video',/^(mp4|mov|mkv|webm|avi|m4v)$/],['zip',/^(zip|rar|7z|gz|tar)$/],['music',/^(mp3|wav|m4a|flac|aac|ogg)$/],['sheet',/^(xlsx?|csv|numbers|ods)$/],['code',/^(js|ts|py|json|html|css|go|sh|yml|yaml)$/]]) if(r.test(x))return k;
    return 'doc' }
  // o: recv, files, name and size (already escaped), all (bytes), photo (a blob address)
  constructor(el,o){
    this.el=el; this.o=o; this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches; this.said=new Set(); this.pts=[]; this.pct=0;
    const {tile}=window.ART2, fs=o.files||[], own=fs.length?(o.photo?`<img alt="" src="${o.photo}">`:tile(Courier.kind(fs[0]))):'';
    el.classList.add('sc'); el.innerHTML=`<div class="hd"><span class="big"></span><span class="say"></span></div>
      <div class="st"><div class="win a" aria-hidden="true">${own}</div><div class="wind" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="cr" aria-hidden="true"><div class="body"><img class="me" alt=""><div class="load${o.all>=Courier.BIG?' huge':''}">${fs.slice(0,4).map(f=>tile(Courier.kind(f))).join('')}</div></div></div>
        <div class="win b" aria-hidden="true"><i class="fill"></i><span class="k"></span></div><div class="ground" aria-hidden="true"><i></i></div></div>
      <div class="lb"><span><b>${o.recv?"Sender's tab":'This tab'}</b>${o.name||''}</span><span><b>${o.recv?'This tab':'Their tab'}</b><span class="dest"></span></span></div>
      <div class="srv"><span><b>Our server</b> introduces the tabs<span class="lg">, never sees the contents</span></span></div>`;
    this.q=s=>el.querySelector(s); this.me=this.q('.me'); this.body=this.q('.body');
    this.walk=this.body.animate([{transform:'none'},{transform:'translate(0,5px) rotate(-2.5deg)'},{transform:'none'},{transform:'translate(0,5px) rotate(2.5deg)'},{transform:'none'}],{duration:760,iterations:Infinity}); this.walk.cancel();
    const fit=()=>{ const w=this.q('.st').clientWidth; if(w)el.style.setProperty('--w0',this.q('.win').offsetWidth/2/w) }; fit(); this.ro=new ResizeObserver(fit); this.ro.observe(el);
    // pictures and sounds come one at a time while nothing is being sent, so the file never shares a slow line with them
    this.lite=!!navigator.connection?.saveData; const pic=n=>()=>new Promise(r=>{ const i=new Image(); i.fetchPriority='low'; i.onload=i.onerror=r; i.src='/courier/'+n }), pose=p=>pic(p+'.webp'+V), clip=k=>()=>Sound.load(k), big=this.load();
    this.queue=[...(o.recv||!o.all?[]:[clip('join')]),...(big?[clip(big)]:[]),pose('run'),pose('think'),pose('sad'),...(this.lite?[]:[pose('thumbs_up'),pose('wink'),clip(o.recv?'got':'sent'),pic('dance-body.webp'),pic('dance-legs.webp'),clip('fail'),clip('slow'),...(o.recv?[]:[pose('doze'),clip('wait')]),pose('sleep')])];
    document.readyState==='complete'?this.feed():addEventListener('load',()=>this.feed(),{once:true}) }
  async feed(){ if(this.fed)return; this.fed=true; while(this.queue.length&&this.el.isConnected&&(!this.busy||this.pct>=90)) await this.queue.shift()(); this.fed=false }
  load(){ return this.o.all>=Courier.BIG?'big':(this.o.files||[]).length>=Courier.MANY?'many':'' }
  once(k){ if(!this.said.has(k)){ this.said.add(k); Sound.play(k) } }
  pose(n){ if(this.p===n)return; this.p=n; this.me.src=`/courier/${n}.webp${V}`;
    if(!this.calm)this.me.animate([{transform:'translateY(22%) scale(.94,.9)'},{transform:'translateY(-3%) scale(1.02,1.03)',offset:.6},{transform:'none'}],{duration:420,easing:'cubic-bezier(.16,1,.3,1)'}) }
  put(s,head,say,pose,dest){ const el=this.el, was=el.dataset.s, b=this.q('.big'); el.dataset.s=s; this.busy=s==='go'||pose==='think';   // connecting or carrying
    b.textContent=head||this.pct+'%'; b.classList.toggle('w',!!head); this.q('.say').textContent=say; if(dest!=null)this.q('.dest').textContent=dest; this.pose(pose);
    if(s!=='go'&&was==='go'||s!==was)clearTimeout(this.t); if(s!=='go'){ clearInterval(this.tick); this.tick=0; this.walk.cancel(); el.classList.remove('fast','slow') }
    if(s!=='done'){ el.classList.remove('dancing'); this.q('.mj')?.remove() }
    if(!this.busy||this.pct>=90)this.feed();
    return was!==s }
  // nobody there yet; after a minute he nods off
  wait(head,say,dest,asleep){ const key=head+say; if(this.el.dataset.s==='wait'&&this.key===key)return; this.key=key; this.at(0); this.put('wait',head,say,asleep?'sleep':this.sign?'hold':'wave',dest); clearTimeout(this.t);
    if(!asleep&&!this.o.recv)this.t=setTimeout(()=>{ this.pose(this.sign?'doze':'sleep'); this.q('.big').textContent='Still here'; this.once('wait') },Courier.BORED) }
  // he holds a board with the QR code on it; null puts it away
  hold(q){ const on=!!q; if(on===!!this.sign)return; this.sign=on; if(on)this.q('.st').append(q); this.el.classList.toggle('sign',on); this.key='';
    if(on&&!this.calm)q.animate([{opacity:0},{opacity:0,offset:.6},{opacity:1}],{duration:480}) }
  think(head,say,dest){ this.at(0); this.put('wait',head,say,'think',dest); clearTimeout(this.t) }
  at(p){ this.pct=Math.floor(p*100); this.el.style.setProperty('--p',p) }
  // bytes really moved so far. i: which file, when there are several
  move(bytes,i){ const now=performance.now();
    if(this.el.dataset.s!=='go'){ this.t0=now; this.pts=[]; this.long=0; this.fell?.cancel(); this.fell=null; this.q('.k').textContent=''; if(this.load())this.once(this.load()) }
    this.bytes=bytes; this.i=i; this.at(Math.min(1,bytes/Math.max(1,this.o.all))); this.el.dataset.s='go'; this.pace(); this.tick||=setInterval(()=>this.pace(),500) }
  // speed over the last six seconds sets his pace, and tells slow from stuck
  pace(){ const now=performance.now(), b=this.bytes, run=now-this.t0, n=this.o.files.length, left=this.o.fmt(Math.max(0,this.o.all-b)); this.pts.push([now,b]); while(this.pts.length>2&&now-this.pts[1][0]>6000)this.pts.shift();
    const [t1,b1]=this.pts[0], span=now-t1, rate=(b-b1)/Math.max(.5,span/1000), sure=span>5000&&this.pct<99, stuck=sure&&b===b1, slow=stuck||sure&&rate<65536;
    if(slow)this.once('slow'); else if(run>90000&&!this.long&&this.pct<90){ this.long=now; this.once('slow') }
    const rest=this.long&&now-this.long<4000;
    this.put('go','',stuck?'Nothing has moved for a few seconds. Keep both tabs open.':slow?`Slow network. Still moving, ${left} to go.`:this.pct>=90?'Nearly there.':n>1&&this.i!=null?`File ${this.i+1} of ${n}`:`${left} to go`,
      slow||rest?'think':this.load()&&run<1600?'shocked':'run',this.o.recv?'Receiving':'Receiving');
    this.el.classList.toggle('slow',slow); this.el.classList.toggle('fast',!slow&&rate>1048576);
    if(!this.calm){ if(stuck)this.walk.pause(); else{ if(this.walk.playState!=='running')this.walk.play(); this.walk.playbackRate=slow?.3:Math.min(2,Math.max(.6,.6+Math.log10(Math.max(1,rate/50000))*.45)) } } }
  done(dest){ const s=this.t0?Math.max(1,Math.round((performance.now()-this.t0)/1000)):0, say=s?`${this.o.size} in ${s<90?s+(s===1?' second':' seconds'):Math.round(s/60)+' minutes'}`:this.o.size;
    if(this.el.dataset.s==='done'){ this.q('.dest').textContent=dest; return }
    this.at(1); this.put('done',this.o.recv?'Got it':'Delivered',say,'thumbs_up',dest); clearTimeout(this.t);
    if(!this.q('.k img'))this.q('.k').innerHTML='<svg class="i" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
    if(this.lite)return; this.el.classList.add('dancing'); this.calm?this.dance():this.cheer() }
  // then he moonwalks between the tabs with the home page's bubble, until something else happens
  async dance(){ const a=document.querySelector('.hero>.mj'); try{ await Promise.all(['body','legs'].map(n=>{ const i=new Image(); i.src=`/courier/dance-${n}.webp`; return i.decode() })) }catch{ return }
    if(!a||this.el.dataset.s!=='done'||this.q('.mj'))return; const c=a.cloneNode(true); c.classList.remove('mk'); this.q('.st').append(c) }
  fail(head,say,dest){ const moved=this.el.dataset.s==='go'; if(!this.put('fail',head||(this.pct?`Stopped at ${this.pct}%`:"Couldn't connect"),say,'sad',dest))return; Sound.play('fail');
    if(moved&&!this.calm)this.fell=this.q('.load').animate([{transform:'none'},{transform:'translateY(-14px) rotate(-8deg)',offset:.25},{transform:'translateY(130px) rotate(38deg)'}],{duration:700,easing:'cubic-bezier(.5,0,.8,.5)',fill:'forwards'}) }
  photo(u){ const im=new Image(); im.alt=''; im.src=u; this.q('.k').replaceChildren(im) }
  // it arrived: he grows out of the scene with a thumbs up, winks, and settles back where he stood. Nothing here can be clicked, and it clears itself
  async cheer(){ document.getElementById('cheer')?.remove(); const box=document.createElement('div'), me=this.me; box.id='cheer'; box.setAttribute('aria-hidden','true');
    const pic=n=>{ const m=new Image(); m.alt=''; m.src=`/courier/${n}.webp${V}`; return m }, up=pic('thumbs_up'), wink=pic('wink'), him=document.createElement('div'); him.append(up,wink); box.append(him);
    try{ await Promise.all([up.decode(),wink.decode()]) }catch{ return this.dance() } if(!me.isConnected||this.el.dataset.s!=='done')return;
    document.body.append(box); const W=innerWidth, H=innerHeight, big=Math.min(H*.86,W*1.25), T=3000, at=()=>{ const r=me.getBoundingClientRect(); return `translate(${r.left+r.width/2-big/2}px,${r.bottom-H}px) scale(${r.width/big})` }, full=`translate(${W/2-big/2}px,${big*.02}px) scale(1)`;
    him.style.width=him.style.height=big+'px'; me.style.visibility='hidden'; const ease='cubic-bezier(.3,1.35,.5,1)', back='cubic-bezier(.6,0,.2,1)';
    box.animate([{backgroundColor:'rgb(0 0 0/0)'},{backgroundColor:'rgb(0 0 0/.5)',offset:.2},{backgroundColor:'rgb(0 0 0/.5)',offset:.72},{backgroundColor:'rgb(0 0 0/0)'}],T);
    wink.animate([{opacity:0},{opacity:0,offset:.4},{opacity:1,offset:.401},{opacity:1,offset:.6},{opacity:0,offset:.601},{opacity:0}],T);
    const rest=()=>{ box.remove(); me.style.visibility=''; this.dance() };
    him.animate([{transform:at()},{transform:full}],{duration:T*.24,easing:ease,fill:'forwards'});
    setTimeout(()=>{ him.animate([{transform:full},{transform:at()}],{duration:T*.27,easing:back,fill:'forwards'}).finished.then(rest,rest) },T*.72) }
  end(){ clearTimeout(this.t); clearInterval(this.tick); this.tick=0; this.walk.cancel(); this.ro.disconnect() }
}
{ const b=document.getElementById('mute'), draw=()=>{ b.innerHTML=`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/>${Sound.on?'<path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>':'<path d="M17 9.500l5 5M22 9.500l-5 5"/>'}</svg>${Sound.on?'Sound on':'Sound off'}` };
  b.onclick=()=>{ Sound.set(!Sound.on); draw() }; draw() }
