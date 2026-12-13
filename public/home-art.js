/* Peer 2 Peer home page illustrations: a rotating globe, a scroll-scrubbed arc between two example cities, and a distance counter.
   All of it is decoration with preset cities. It never reads the visitor's location and makes no network requests.
   It does not touch the app script in index.html. */
(function(){
var root=document.documentElement;
// the same page serves /t/<id> receive links: mark them at once so the marketing blocks never flash
if(/^\/t\//.test(location.pathname))root.classList.add('recv');
function boot(){
var $=function(i){return document.getElementById(i)};
if(!$('globe')||!$('map'))return;
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
window.__flagship={globeFrames:0,arcProgress:0};
var NS='http://www.w3.org/2000/svg';

/* shared data: five preset pairs [lon,lat,name], illustration only */
var P=[[[-74,40.7,'New York'],[139.7,35.7,'Tokyo']],[[-0.1,51.5,'London'],[151.2,-33.9,'Sydney']],[[77.6,13,'Bengaluru'],[-46.6,-23.5,'Sao Paulo']],[[-122.4,37.8,'San Francisco'],[18.4,-33.9,'Cape Town']],[[2.3,48.9,'Paris'],[103.8,1.3,'Singapore']]];
var LAND=[
'33,67 111,56 236,47 278,56 328,83 347,111 306,128 289,153 275,181 231,178 250,192 269,222 283,228 261,214 208,194 175,161 156,139 153,111 125,89 83,83 42,83',
'375,83 444,56 417,19 333,28 306,39 340,70',
'283,228 328,222 361,250 403,267 389,311 339,356 311,400 292,389 300,333 306,300 275,264 278,244',
'472,150 475,131 494,117 514,106 528,89 556,56 611,61 694,47 806,36 889,50 1000,61 972,83 889,106 875,131 839,139 836,167 800,192 792,222 778,242 772,208 750,189 722,222 703,194 683,181 658,181 639,167 622,214 597,172 597,161 578,150 572,139 539,139 522,128 508,131 486,150',
'453,192 472,153 528,147 589,164 619,217 642,219 611,264 611,292 592,322 556,347 539,311 533,264 525,239 478,239 453,211',
'817,311 861,283 894,281 925,322 908,356 875,347 819,344'].map(function(s){return s.split(' ').map(function(p){p=p.split(',');return[+p[0],+p[1]]})});
function inPoly(x,y,poly){var c=false;for(var i=0,j=poly.length-1;i<poly.length;j=i++){var a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function isLand(lon,lat){var x=(lon+180)*1000/360,y=(90-lat)*500/180;for(var i=0;i<LAND.length;i++)if(inPoly(x,y,LAND[i]))return true;return false}
function hav(a,b){var r=Math.PI/180,dl=(b[1]-a[1])*r,dn=(b[0]-a[0])*r,h=Math.sin(dl/2)*Math.sin(dl/2)+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dn/2)*Math.sin(dn/2);return Math.round(12742*Math.asin(Math.sqrt(h)))}
function fmt(n){return Math.round(n).toLocaleString('en-US')}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}

/* land polygons into the flat map */
(function(){var g=$('land');LAND.forEach(function(p){var e=document.createElementNS(NS,'polygon');e.setAttribute('points',p.map(function(q){return q.join(',')}).join(' '));g.appendChild(e)})})();

/* ---------- 1. Globe ---------- */
var cv=$('globe'),cx=cv.getContext('2d'),W=0,dpr=1,dots=[],rot=-1.2,TILT=.38,onScreen=true,gRaf=0;
(function(){var N=2400,ga=Math.PI*(3-Math.sqrt(5));
  for(var i=0;i<N;i++){var y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),t=ga*i,lat=Math.asin(y)*180/Math.PI,lon=((Math.atan2(Math.sin(t),Math.cos(t))*180/Math.PI));
    var land=isLand(lon,lat);if(!land&&i%4)continue;
    dots.push({la:Math.asin(y),lo:lon*Math.PI/180,land:land})}})();
var PINS=[];P.forEach(function(pr,k){pr.forEach(function(c,e){PINS.push({la:c[1]*Math.PI/180,lo:c[0]*Math.PI/180,n:c[2],k:k})})});
function size(){var r=cv.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,2);W=Math.round(r.width);cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr)}
function proj(la,lo){var l=lo+rot,cl=Math.cos(la),x=cl*Math.sin(l),y=Math.sin(la),z=cl*Math.cos(l),
  ct=Math.cos(TILT),st=Math.sin(TILT);return[x,y*ct-z*st,y*st+z*ct]}
function drawGlobe(){
  if(!W)return;var R=W*.44,c=W/2;cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,W);
  var g=cx.createRadialGradient(c-R*.3,c-R*.3,R*.1,c,c,R*1.02);g.addColorStop(0,'rgba(31,191,106,.10)');g.addColorStop(1,'rgba(31,191,106,.01)');
  cx.fillStyle=g;cx.beginPath();cx.arc(c,c,R,0,7);cx.fill();
  cx.strokeStyle='rgba(233,239,235,.14)';cx.lineWidth=1;cx.stroke();
  for(var i=0;i<dots.length;i++){var d=dots[i],p=proj(d.la,d.lo);if(p[2]<0)continue;
    var a=d.land?.25+.65*p[2]:.05+.12*p[2];cx.fillStyle=d.land?'rgba(120,235,170,'+a+')':'rgba(233,239,235,'+a+')';
    var s=d.land?1.5:1;cx.fillRect(c+p[0]*R-s/2,c-p[1]*R-s/2,s,s)}
  cx.font='500 '+(W<420?9:11)+'px ui-monospace,Menlo,monospace';
  for(var j=0;j<PINS.length;j++){var q=PINS[j],pp=proj(q.la,q.lo);if(pp[2]<.05)continue;var px=c+pp[0]*R,py=c-pp[1]*R;
    var ph=(performance.now()/1400+j*.37)%1;
    cx.strokeStyle='rgba(31,191,106,'+(.6*(1-ph)*pp[2])+')';cx.lineWidth=1.5;cx.beginPath();cx.arc(px,py,4+ph*13,0,7);cx.stroke();
    cx.fillStyle='#1fbf6a';cx.beginPath();cx.arc(px,py,3.2,0,7);cx.fill();
    if(pp[2]>.4){cx.fillStyle='rgba(233,239,235,'+Math.min(1,pp[2])*.85+')';cx.fillText(q.n,px+8,py+3.5)}}
}
function gFrame(){if(!onScreen||document.hidden){gRaf=0;return}rot+=.0032;drawGlobe();window.__flagship.globeFrames++;gRaf=requestAnimationFrame(gFrame)}
function gStart(){if(RM||gRaf||!onScreen||document.hidden)return;gRaf=requestAnimationFrame(gFrame)}
size();drawGlobe();
if(window.ResizeObserver)new ResizeObserver(function(){size();drawGlobe()}).observe(cv);else addEventListener('resize',function(){size();drawGlobe()});
new IntersectionObserver(function(e){onScreen=e[0].isIntersecting;gStart()}).observe($('globeBox'));
document.addEventListener('visibilitychange',gStart);
if(!RM)gStart();

/* ---------- 2 + 3. Scroll journey arc and counter ---------- */
var arc=$('arc'),base=$('base'),tok=$('tok'),tokH=$('tokH'),bar=$('bar'),kmEl=$('km'),sec=$('journey');
var pi=0,len=1,kmTarget=0,prog=0,sTick=false,cRaf=0,inView=false,counted=false;
function xy(c){return[(c[0]+180)*1000/360,(90-c[1])*500/180]}
function setPair(){
  var a=P[pi][0],b=P[pi][1],A=xy(a),B=xy(b),mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2-Math.min(200,Math.hypot(A[0]-B[0],A[1]-B[1])*.5);
  var d='M'+A[0]+' '+A[1]+'Q'+mx+' '+my+' '+B[0]+' '+B[1];
  arc.setAttribute('d',d);base.setAttribute('d',d);len=arc.getTotalLength();
  arc.style.strokeDasharray=len;
  [['pinA',A],['pinB',B]].forEach(function(e){$(e[0]).setAttribute('cx',e[1][0]);$(e[0]).setAttribute('cy',e[1][1])});
  [['lblA',A,a[2]],['lblB',B,b[2]]].forEach(function(e){var t=$(e[0]),left=e[1][0]>800;t.setAttribute('x',e[1][0]+(left?-16:16));t.setAttribute('y',e[1][1]+5);t.setAttribute('text-anchor',left?'end':'start');t.textContent=e[2]});
  kmTarget=hav(a,b);
  $('jroute').textContent=a[2]+' to '+b[2]+', '+fmt(kmTarget)+' km (great-circle distance between the two cities)';
  paintArc();
}
function paintArc(){
  var q=RM?1:prog;arc.style.strokeDashoffset=len*(1-q);bar.style.transform='scaleX('+q+')';
  var pt=arc.getPointAtLength(len*q);tok.setAttribute('cx',pt.x);tok.setAttribute('cy',pt.y);tokH.setAttribute('cx',pt.x);tokH.setAttribute('cy',pt.y);
  var show=q>0.001;tok.style.opacity=tokH.style.opacity=show?1:0;
  $('stat').textContent=q>=.999?'Landed. Tab to tab.':(q>0.001?'In flight, in this picture only.':'Tab to tab');
  window.__flagship.arcProgress=q;
}
function readProg(){var r=sec.getBoundingClientRect(),span=r.height-innerHeight;prog=span>0?clamp(-r.top/span,0,1):1;paintArc()}
function onScroll(){if(sTick)return;sTick=true;requestAnimationFrame(function(){sTick=false;readProg()})}
function tween(){
  cancelAnimationFrame(cRaf);
  if(RM){kmEl.firstChild.nodeValue=fmt(kmTarget);return}
  var t0=0,DUR=1700;
  (function f(ts){if(!t0)t0=ts;var p=clamp((ts-t0)/DUR,0,1),e=1-Math.pow(1-p,4);kmEl.firstChild.nodeValue=fmt(kmTarget*e);if(p<1)cRaf=requestAnimationFrame(f)})(performance.now());
}
setPair();
if(RM){kmEl.firstChild.nodeValue=fmt(kmTarget)}
else{addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);readProg();
  new IntersectionObserver(function(e){if(e[0].isIntersecting&&!counted){counted=true;tween()}},{threshold:.3}).observe($('map'))}
$('next').addEventListener('click',function(){pi=(pi+1)%P.length;setPair();counted=true;tween()});


/* ---------- reveal fallback for browsers without scroll-driven animation ---------- */
if(!(window.CSS&&CSS.supports('animation-timeline:view()'))&&!RM){
  root.classList.add('js');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in2');io.unobserve(e.target)}})},{threshold:.15});
  document.querySelectorAll('.rv').forEach(function(el){io.observe(el)});
}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
