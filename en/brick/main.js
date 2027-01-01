// 와장창 — 화면 글자, 손가락, 시작
const $=i=>document.getElementById(i);
const VER='1.2';
const ui={
 hud(g){$('sc').textContent=g.score.toLocaleString('ko-KR');$('lf').innerHTML='<i></i>'.repeat(Math.max(0,g.lives));},
 combo(n){const e=$('cb');if(n<3||G.auto&&!window.CAP){e.className='';return;}e.innerHTML=`<b>${n}</b>combo`;e.className='';void e.offsetWidth;e.className='on';},
 pop(s,c,n){if(G&&G.auto&&!window.CAP&&c!='cb'&&c!='big')return;const e=document.createElement('p');e.className='pop '+c;e.textContent=s;$('pops').append(e);setTimeout(()=>e.remove(),c=='big'?2600:1500);},
 over(g){$('ov').hidden=false;$('os').textContent=g.score.toLocaleString('ko-KR')+' points';$('ob').textContent=g.score>=g.best?'Your best score yet':'Best '+g.best.toLocaleString('ko-KR')+' points';}
};
let G,gfx,snd,paused=false,last=0,mus;
const orient=()=>innerWidth>=innerHeight?'L':'P';
const TL=new THREE.TextureLoader();const need={L:['L_sun','L_candle','E_sun','E_candle'],P:['P_sun','P_candle','EP_sun','EP_candle']};const texs={};let nl=0;
async function load(k){if(texs[k])return;const a=await Promise.all(need[k].map(n=>TL.loadAsync((window.ASSET||{})[n]||'art/'+n+'.jpg').then(t=>{t.colorSpace=THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;$('ld').style.width=(++nl*25)+'%';return t;})));texs[k]={sun:a[0],candle:a[1],esun:a[2],ecandle:a[3]};}
function audio(){if(!snd){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=new C();snd=new Snd(c);const loop=()=>{mus=snd.music(c.currentTime+.1,38.4);setTimeout(loop,38400);};loop();snd.on=on;snd.m.gain.value=on?.8:0;}snd.x.resume();}
let on=true;const none={play(){}};
async function boot(){
 const k=orient();await load(k);
 try{gfx=new Gfx($('c'),texs);}catch(e){$('msg').textContent='This device cannot show 3D graphics. Please try another browser.';throw e;}
 G=new Game(gfx,ui,()=>snd&&!G.auto?snd:none);window.G=G;G.start(k,0);ui.hud(G);document.body.className='title';
 if(window.CAP){window.READY=1;return;}
 requestAnimationFrame(loop);
}
$('hi').textContent=matchMedia('(pointer:coarse)').matches?'Slide to move the paddle. Let go to launch the ball':'Move the paddle with the mouse. Click to launch';
let ft=[],busy=0;
function loop(n){requestAnimationFrame(loop);const dt=Math.min(.04,(n-last)/1000||.016);const raw=n-last;last=n;if(paused)return;G.step(dt);G.draw();$('hi').className=!G.auto&&G.state=='ready'&&G.lv==0?'on':'';
 ft.push(raw);if(ft.length>50){ft.sort((a,b)=>a-b);const m=ft[25];ft=[];if(m>24&&gfx.q>.45){gfx.q*=.8;gfx.resize();}}}
function play(){audio();$('ov').hidden=true;document.body.className='play';G.gauge=0;G.fresh(false);}
async function rs(){if(!gfx)return;const k=orient();if(k!=G.key&&!busy){busy=1;await load(k);busy=0;const lv=G.lv;const a=G.auto;G.start(k,lv);G.auto=a;}gfx.resize();}
if(!window.CAP)addEventListener('resize',rs);
const toX=e=>(e.clientX/innerWidth*2-1)*gfx.hw;let drag=null;
const c=$('c');c.addEventListener('pointerdown',e=>{if(!G)return;audio();if(document.body.className=='title')return play();if(paused||G.auto)return;try{c.setPointerCapture(e.pointerId)}catch(_){}if(e.pointerType=='mouse'){if(G.state=='ready')G.launch();}else drag={x:toX(e),p:G.tx,m:0,t:performance.now()};});
c.addEventListener('pointermove',e=>{if(!G||G.auto||paused)return;if(e.pointerType=='mouse')G.tx=toX(e);else if(drag){const d=toX(e)-drag.x;drag.m=Math.max(drag.m,Math.abs(d));G.tx=drag.p+d*1.35;}});
const up=e=>{if(drag&&G.state=='ready')G.launch();drag=null;};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',()=>drag=null);
const keys={};addEventListener('keydown',e=>{if(!G||e.repeat)return;keys[e.key]=1;if(e.key==' '||e.key=='Enter'){if(e.target.closest&&e.target.closest('button'))return;e.preventDefault();if(document.body.className=='title')play();else if(G.state=='ready'&&!G.auto)G.launch();}if(e.key=='p'||e.key=='Escape')pause();});addEventListener('keyup',e=>delete keys[e.key]);
setInterval(()=>{if(!G||G.auto||paused)return;const d=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0);if(d)G.tx+=d*.28*(G.key=='L'?1:.7);},16);
function pause(f){if(!G||G.auto||G.state=='over')return;paused=f??!paused;$('pz').hidden=!paused;$('bp').setAttribute('aria-label',paused?'Resume':'Pause');}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!window.CAP)pause(true);if(snd)document.hidden?snd.x.suspend():snd.x.resume();});
$('go').onclick=play;$('re').onclick=play;$('ct').onclick=()=>pause(false);$('bp').onclick=()=>pause();$('bs').onclick=()=>{on=!on;audio();if(snd){snd.on=on;snd.m.gain.value=on?.8:0;}$('bs').classList.toggle('off',!on);$('bs').setAttribute('aria-label',on?'Sound off':'Sound on');};
boot();
