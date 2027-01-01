// 와장창 — 놀이 규칙
const PAL={r:[.95,.10,.10],o:[1,.42,.06],y:[1,.74,.14],g:[.12,.80,.30],c:[.10,.80,.86],b:[.10,.30,.98],v:[.58,.18,.95],p:[1,.36,.60],w:[.93,.90,.82]};
const LV=[
 {n:'First Light',t:[1,1,1],c:1,e:5,b:3,k:0,f:(u,v)=>'roygcbv'[Math.min(6,(v*.72+u*.28)*7|0)]},
 {n:'Glass Flower',t:[1.05,1.05,1.12],c:.7,e:5,b:3,k:.0,f:(u,v)=>{const d=Math.hypot((u-.5)*1.15,v-.5);return d<.15?'y':d<.30?'p':d<.44?'r':d<.58?'g':'b';}},
 {n:'Moonlit Night',t:[.13,.22,.52],c:1.5,e:5,b:3,k:.1,f:(u,v)=>{const d=Math.hypot(u-.62,(v-.42)*.9),e=Math.hypot(u-.74,(v-.34)*.9);return d<.3&&e>.2?'y':(Math.sin(u*31+v*57)>.93?'w':v>.8?'c':'b');}},
 {n:'Mountain Layers',t:[1.05,.62,.62],c:1.1,e:5,b:3,k:.15,f:(u,v)=>{const a=.42+.22*Math.sin(u*7+1),b=.68+.15*Math.sin(u*9+3);return v>b?'g':v>a?'c':v>a-.18?'v':v<.14?'o':'p';}},
 {n:'Waves',t:[.55,.85,1.05],c:1,e:6,b:4,k:.15,f:(u,v)=>{const q=v+.13*Math.sin(u*6.3*1.5);return'wcbvbcwcb'[Math.max(0,Math.min(8,q*9|0))];}},
 {n:'Tower',t:[1.15,.72,.45],c:1.2,e:5,b:3,k:.25,f:(u,v,c,r,C)=>c%3==2&&r%4?null:(r%4==0?'y':c%3==0?'r':'o')},
 {n:'Butterfly',t:[.75,.55,1.0],c:1.3,e:5,b:4,k:.2,f:(u,v)=>{const x=Math.abs(u-.5)*2,y=v-.45;if(x<.14)return'y';const d=Math.abs(Math.hypot(x-.55,(y+.12)*1.5)-.05),e=Math.hypot(x-.5,(y-.33)*1.6);return d<.16?'p':d<.36?'v':e<.3?'c':'b';}},
 {n:'Shatterglass',t:[1.1,.9,.75],c:1,e:9,b:7,k:.1,f:(u,v,c,r)=>'rpvbcgyo'[(c+r)%8]}
];
const IT={multi:{n:'Three Balls',c:[.2,.75,1]},wide:{n:'Wide Paddle',c:[.25,.95,.45]},fire:{n:'Fire Ball',c:[1,.38,.1]},life:{n:'Extra Ball',c:[1,.35,.55]}};
class Game{
 constructor(gfx,ui,snd){this.G=gfx;this.ui=ui;this.snd=snd;this.t=0;this.auto=true;this.score=0;this.lives=3;this.lv=0;this.balls=[];this.items=[];this.q=[];this.sh=0;this.fl=0;this.ts=1;this.log=[];this.best=0;try{this.best=+localStorage.wjBest||0}catch(e){}
  this.icons={};for(const k in IT)this.icons[k]=icon(k);}
 s(n,p){window.CAP&&this.log.push([this.rt||0,n,p]);this.snd&&this.snd().play(n,p);}
 start(k,lv=0){this.key=k;this.l=LAY[k];if(this.G.key!=k)this.G.setLayout(k);this.lv=lv;this.px=0;this.tx=0;this.build();}
 fresh(auto){this.auto=auto;this.score=0;this.lives=3;this.lv=0;this.gauge=0;this.build();this.ui.hud(this);}
 build(){const l=this.l,L=this.L=LV[this.lv%LV.length];const B=this.b=[];const C=l.cols,R=l.rows;
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){const k=L.f((c+.5)/C,(r+.5)/R,c,r,C,R);if(!k)continue;const x=-l.W+(c+.5)*l.pw,y=l.top-r*l.bh;B.push({x,y,c,r,k,col:PAL[k].map(v=>Math.max(.03,Math.min(1,v*(.92+rnd()*.14)))),ty:0,hp:1,cr:0,gl:0,seed:rnd(),on:1,in:.25+.045*(c+(R-r)*1.1)+rnd()*.1,rot:(rnd()-.5)*.012});}
  const pick=(n,ty)=>{let g=0;while(n>0&&g++<300){const b=B[rnd()*B.length|0];if(b.ty||B.some(o=>o.ty==ty&&Math.hypot(o.c-b.c,(o.r-b.r))<2.1))continue;b.ty=ty;if(ty==3)b.hp=2;n--;}};
  const sc=B.length/84;pick(Math.max(2,Math.round(L.e*(.4+.6*sc))),1);pick(Math.max(1,Math.round(L.b*(.4+.6*sc))),2);pick(Math.round(L.k*B.length*.6),3);
  this.items=[];this.q=[];this.t0=this.t;this.balls=[this.nb()];this.fire=0;this.wide=0;this.combo=0;this.idle=0;this.state='ready';this.wait=0;this.total=B.length;this.gauge=this.gauge||0;this.done=0;
  if(this.lv>0||!this.auto)this.ui.pop(`${this.lv+1}. ${L.n}`,'lv');this.ui.hud(this);}
 nb(){return{x:this.px||0,y:this.l.pad+.55,vx:0,vy:0,st:1,off:(rnd()-.5)*.4,tr:[]};}
 pw(){return(this.key=='L'?(this.auto?1.6:2.2):(this.auto?1.28:1.6))*(1+.55*this.wk||1);}
 spd(){return(this.auto?this.l.speed:(this.key=='L'?9.4:8.8))*(1+Math.min(.45,this.lv*.05))*(1+(this.auto?.18:.12)*(1-this.b.length/this.total));}
 launch(){for(const b of this.balls)if(b.st){b.st=0;const a=.35*(b.off>0?1:-1)+b.off*.5;const s=this.spd();b.vx=Math.sin(a)*s;b.vy=Math.cos(a)*s;this.s('pad',{x:b.x/this.l.W});}this.state='play';}
 hit(b,x,y,ang,pw,from){if(!b.on)return;
  b.hp--;this.idle=0;if(b.hp>0){b.cr=1;b.gl=.7;this.s('crack',{x:b.x/this.l.W,n:this.combo});this.dust(b,8,.5);return;}
  this.brk(b,x,y,ang,pw,from);}
 brk(b,hx,hy,ang,pw,from){if(!b.on)return;b.on=0;const l=this.l;this.combo++;this.score+=10*Math.min(20,1+(this.combo/3|0));
  this.G.shatter(b.x,b.y,b.col,Math.max(-l.bw/2,Math.min(l.bw/2,hx-b.x)),Math.max(-.33,Math.min(.33,hy-b.y)),ang,pw,this.t);this.dust(b,26,pw);
  this.s('smash',{x:b.x/l.W,n:Math.min(19,this.combo-1),v:from=='wave'?.75:1});this.sh=Math.min(1,this.sh+(from=='wave'?.10:.16)*pw);this.fl=Math.min(.35,this.fl+.012);
  if(from=='ball'){this.gauge=Math.min(1,this.gauge+1/11);}
  if(b.ty==1){this.boom(b);}else if(b.ty==2)this.bell(b);
  else if(from=='ball'&&rnd()<.13&&this.items.length<3)this.drop(b);
  this.G.dirtyB=1;this.chain=(this.chain||0)+1;this.chainT=this.t;this.ui.combo(this.combo);this.ui.hud(this);
  if(this.combo==10||this.combo==20||this.combo%30==0)this.ui.pop(this.combo>=30?'SMASH!':this.combo>=20?'CRASH!':'CLINK!','cb',this.combo);
  this.b=this.b.filter(o=>o!==b);if(!this.b.length&&!this.q.length)this.clear();}
 boom(b){this.s('boom',{x:b.x/this.l.W});this.sh=1;this.stop=.05;this.fl=Math.min(.6,this.fl+.10);const U=this.G.U.uBoom.value;const i=this.bi=((this.bi||0)+1)%4;U[i].set(b.x,b.y,1.3,8);this.wave(b.x,b.y,.05);
  const R=this.key=='L'?2.75:2.5;for(const o of this.b)if(o!==b&&o.on){const d=Math.hypot(o.x-b.x,(o.y-b.y)*1.25);if(d<R)this.q.push({t:this.t+.04+d*.055,b:o,x:o.x-(o.x-b.x)*.3,y:o.y-(o.y-b.y)*.3,a:Math.atan2(o.x-b.x,o.y-b.y),p:1.5});}
  for(let i=0;i<70;i++){const a=rnd()*6.28,s=3+rnd()*13;this.G.spark(b.x,b.y,.5,Math.cos(a)*s,Math.sin(a)*s,rnd()*8,2.6,.75+rnd()*.5,.12,.6+rnd()*.9,.16+rnd()*.2,4,this.t);}}
 bell(b){this.s('bell',{x:b.x/this.l.W});this.stop=.05;this.wave(b.x,b.y,.035);this.fl=Math.min(.5,this.fl+.12);const L=this.b.filter(o=>o!==b&&o.on&&o.k==b.k).map(o=>[Math.hypot(o.x-b.x,o.y-b.y),o]).sort((a,c)=>a[0]-c[0]);L.forEach(([d,o],i)=>{o.gl=.14;this.q.push({t:this.t+.12+i*.055,b:o,x:o.x,y:o.y,a:rnd()*6.28,p:1.05});});}
 wave(x,y,a){const W=this.G.mFin.uniforms.uW.value,w=W[this.wi=((this.wi||0)+1)%2];w.set(.5+x/this.G.hw/2,.5+y/this.G.hh/2,.02,a);}
 dust(b,n,pw){const c=b.col,l=this.l;for(let i=0;i<n;i++){const s=(1+rnd()*5)*pw,a=rnd()*6.28;const w=rnd()<.35;const m=.5+rnd()*1.6;this.G.spark(b.x+(rnd()-.5)*l.bw,b.y+(rnd()-.5)*.6,rnd()*.8,Math.cos(a)*s,Math.sin(a)*s+1,(rnd()-.3)*7,(w?1:c[0]*c[0]+.08)*m,(w?.85:c[1]*c[1]+.08)*m,(w?.65:c[2]*c[2]+.08)*m,.7+rnd()*2.2,.05+rnd()*.11,2.4+rnd()*3,this.t);}}
 drop(b){const r=rnd();const k=r<.38?'multi':r<.72?'wide':r<.94?'fire':'life';this.items.push({k,x:b.x,y:b.y,v:1.5,p:rnd()*6});}
 take(k){this.s('item',{x:this.px/this.l.W});this.ui.pop(IT[k].n,'it');this.score+=50;if(k=='wide')this.wide=14;if(k=='life')this.lives=Math.min(5,this.lives+1);if(k=='fire')this.goFire(5);
  if(k=='multi'){const a=this.balls.find(b=>!b.st)||this.balls[0];if(a.st)this.launch();for(const d of[-.45,.45])if(this.balls.length<4){const c=Math.cos(d),s=Math.sin(d);this.balls.push({x:a.x,y:a.y,vx:a.vx*c-a.vy*s,vy:a.vx*s+a.vy*c,st:0,off:0,tr:[]});}}this.ui.hud(this);}
 goFire(s){this.fire=Math.max(this.fire,s);this.s('fire',{});this.fl=Math.min(.4,this.fl+.12);}
 clear(){if(this.done)return;this.done=1;this.state='clear';this.wait=3.1;this.s('clear',{});this.slow=1.1;this.fl=.7;this.ui.pop('SMASH!','big');this.ui.combo(0);this.score+=500;for(const b of this.balls){for(let i=0;i<50;i++){const a=rnd()*6.28,s=2+rnd()*9;this.G.spark(b.x,b.y,.3,Math.cos(a)*s,Math.sin(a)*s,rnd()*5,2.5,1,.25,1+rnd()*1.4,.12+rnd()*.16,2,this.t);}}}
 aim(){let b=null,m=1e9;for(const o of this.balls)if(!o.st&&o.vy<0){const t=(o.y-this.l.pad)/-o.vy;if(t<m){m=t;b=o;}}if(!b)return;let x=b.x+b.vx*m;const W=this.l.W-this.l.r;for(let i=0;i<4;i++){if(x>W)x=2*W-x;if(x<-W)x=-2*W-x;}
  if(this.ab!==b||this.abv!==b.vx){this.ab=b;this.abv=b.vx;const tg=this.b.filter(o=>o.ty==1||o.ty==2);const T=(tg.length?tg:this.b)[rnd()*(tg.length||this.b.length)|0];this.ao=T?Math.max(-.8,Math.min(.8,Math.atan2(T.x-x,T.y-this.l.pad)/1.02)):0;}
  this.tx=x-this.ao*this.pw();}
 land(){let b=null,m=1e9;const l=this.l;for(const o of this.balls)if(!o.st&&o.vy<0&&o.y>l.pad){const t=(o.y-l.pad-.27-l.r)/-o.vy;if(t<m){m=t;b=o;}}if(!b||b.y>this.low)return null;let x=b.x+b.vx*m;const W=l.W-l.r;for(let i=0;i<4;i++){if(x>W)x=2*W-x;if(x<-W)x=-2*W-x;}return[x,m];}
 step(dt){// dt: 실제 흐른 시간
  const l=this.l;this.rt=(this.rt||0)+dt;this.sh*=Math.exp(-dt*7);this.fl*=Math.exp(-dt*4.2);if(this.stop>0){this.stop-=dt;dt*=.06;}
  let ts=1;if(this.slow>0){this.slow-=dt;ts=.28;}else if(this.q.length>7)ts=.62;this.ts+=(ts-this.ts)*Math.min(1,dt*12);dt*=this.ts;this.t+=dt;
  for(const w of this.G.mFin.uniforms.uW.value){w.z+=dt*1.35;w.w*=Math.exp(-dt*4);}for(const u of this.G.U.uBoom.value)u.w*=Math.exp(-dt*5.5);
  this.wk=(this.wk||0)+((this.wide>0?1:0)-(this.wk||0))*Math.min(1,dt*9);this.wide-=dt;this.fire-=dt;this.idle+=dt;
  if(this.auto)this.aim();const pw=this.pw();const m=l.W-pw-.02;this.tx=Math.max(-m,Math.min(m,this.tx));const pp=this.px;this.px+=(this.tx-this.px)*Math.min(1,dt/this.ts*(this.auto?11:28));this.pv=(this.px-pp)/Math.max(dt,1e-3);
  if(this.state=='ready'){this.wait+=dt;if(this.auto&&this.wait>1.5)this.launch();}
  if(this.state=='clear'){this.wait-=dt/this.ts;if(this.wait<=0){this.lv++;this.build();return;}}
  // 연쇄
  for(let i=0;i<this.q.length;i++){const e=this.q[i];if(e.t<=this.t){this.q.splice(i--,1);this.brk(e.b,e.x,e.y,e.a,e.p,'wave');if(!this.b.length&&!this.q.length)this.clear();}}
  if(!this.b.length&&!this.q.length&&this.state=='play')this.clear();
  // 몇 개 안 남고 오래 걸리면 저절로 울려 깨짐
  if(this.state=='play'&&!this.q.length&&((this.b.length<=4&&this.idle>4)||this.idle>14)){this.b.forEach((o,i)=>this.q.push({t:this.t+.1+i*.09,b:o,x:o.x,y:o.y,a:rnd()*6,p:1.2}));if(this.b.length>6)this.q.length=6;this.s('bell',{});this.idle=0;}
  const sp=this.spd();
  for(const b of this.balls){if(b.st){b.x=this.px+b.off;b.y=l.pad+.27+l.r;b.tr.length=0;continue;}
   if(this.state=='clear'){b.x+=b.vx*dt*.2;b.y+=b.vy*dt*.2;continue;}
   const n=Math.ceil(sp*dt/.12);for(let i=0;i<n;i++)this.mv(b,dt/n,pw);const v=Math.hypot(b.vx,b.vy)||1;if(Math.abs(b.vy)<v*.24)b.vy=(b.vy<0?-1:1)*v*.24;const k=sp/Math.hypot(b.vx,b.vy);b.vx*=k;b.vy*=k;
   b.tr.unshift([b.x,b.y]);if(b.tr.length>this.G.TN)b.tr.pop();
   const f=this.fire>0;for(let i=0;i<(f?5:1);i++)if(rnd()<.7)this.G.spark(b.x+(rnd()-.5)*.25,b.y+(rnd()-.5)*.25,.1,-b.vx*.12+(rnd()-.5)*2,-b.vy*.12+(rnd()-.5)*2,(rnd()-.5)*2,2.2,.7,.1,.3+rnd()*.6,.07+rnd()*(f?.2:.08),1.5,this.t);}
  const alive=this.balls.filter(b=>b.y>l.BOT-.9);if(alive.length!=this.balls.length&&this.state=='play'){this.balls=alive;if(!alive.length){this.s('lose',{});this.combo=0;this.ui.combo(0);this.sh=.6;if(!this.auto)this.lives--;if(this.lives<=0){this.state='over';this.balls=[];try{if(this.score>this.best)localStorage.wjBest=this.best=this.score}catch(e){}this.ui.over(this);}else{this.balls=[this.nb()];this.state='ready';this.wait=0;this.fire=0;}this.ui.hud(this);}}
  for(const o of this.items){o.v=Math.min(4.2,o.v+dt*2.2);o.y-=o.v*dt;if(Math.abs(o.x-this.px)<pw+.45&&Math.abs(o.y-l.pad)<.55){o.d=1;this.take(o.k);}if(o.y<l.BOT-1)o.d=1;}this.items=this.items.filter(o=>!o.d);
  for(const b of this.b)b.gl*=Math.exp(-dt*3);
 }
 mv(b,dt,pw){const l=this.l,r=l.r*(this.fire>0?1.25:1);b.x+=b.vx*dt;b.y+=b.vy*dt;
  if(b.x>l.W-r&&b.vx>0||b.x<-l.W+r&&b.vx<0){b.vx*=-1;this.s('wall',{x:b.x/l.W});this.chip(b,Math.sign(b.x),0);}if(b.y>l.TOP-r&&b.vy>0){b.vy*=-1;this.s('wall',{x:b.x/l.W});this.chip(b,0,1);}
  if(b.vy<0&&b.y<l.pad+.27+r&&b.y>l.pad-(this.auto?.3:.75)&&Math.abs(b.x-this.px)<pw+(this.auto?r*.8:r+.3)){const a=Math.max(-1,Math.min(1,(b.x-this.px)/pw))*1.02;const s=Math.hypot(b.vx,b.vy);b.vx=Math.sin(a)*s;b.vy=Math.cos(a)*s;b.y=l.pad+.27+r;this.combo=0;this.ui.combo(0);this.s('pad',{x:b.x/l.W});this.kick=1;
   for(let i=0;i<10;i++)this.G.spark(b.x,b.y-r,.2,(rnd()-.5)*7,rnd()*5,(rnd()-.3)*4,2.2,.8,.15,.3+rnd()*.5,.07+rnd()*.08,7,this.t);if(this.gauge>=1){this.gauge=0;this.goFire(3.2);this.ui.pop('FIRE BALL!','it');}}
  const hw=l.bw/2,hh=l.bhh/2;for(const o of this.b){if(this.t-this.t0<o.in)continue;const dx=b.x-o.x,dy=b.y-o.y;if(Math.abs(dx)>hw+r||Math.abs(dy)>hh+r)continue;const qx=Math.max(-hw,Math.min(hw,dx)),qy=Math.max(-hh,Math.min(hh,dy));const ex=dx-qx,ey=dy-qy;if(ex*ex+ey*ey>r*r)continue;
   const ang=Math.atan2(b.vx,b.vy);if(this.fire>0){o.hp=1;this.hit(o,o.x+qx,o.y+qy,ang,1.45,'ball');continue;}
   const ox=hw+r-Math.abs(dx),oy=hh+r-Math.abs(dy);if(ox<oy){if(b.vx*dx<0)b.vx*=-1;b.x+=Math.sign(dx)*ox*.5;}else{if(b.vy*dy<0)b.vy*=-1;b.y+=Math.sign(dy)*oy*.5;}this.hit(o,o.x+qx,o.y+qy,ang,1,'ball');break;}}
 chip(b,x,y){for(let i=0;i<6;i++)this.G.spark(b.x+x*.2,b.y+y*.2,.1,-x*rnd()*5+(rnd()-.5)*3,-y*rnd()*5+(rnd()-.5)*3,rnd()*2,2,.8,.2,.2+rnd()*.4,.06+rnd()*.06,5,this.t);}
 draw(){const G=this.G,l=this.l,U=G.U,A=G.bg.attributes,t=this.t-this.t0;U.uTime.value=this.t;
  let n=0;for(const b of this.b){let k=Math.max(0,Math.min(1,(t-b.in)/.45));if(t<b.in)continue;const e=1+2.2*Math.pow(k-1,3)+1.2*Math.pow(k-1,2);const y=b.y+(1-e)*5;A.iPos.array.set([b.x,y,0],n*3);A.iCol.array.set(b.col,n*3);A.iFx.array.set([b.ty,b.cr,b.gl+(k<1?.0:0),b.seed],n*4);A.iRot.array.set([b.rot+(1-e)*.5*(b.seed-.5),1],n*2);n++;}G.bg.instanceCount=n;for(const k of['iPos','iCol','iFx','iRot'])A[k].needsUpdate=true;
  // 빛은 벽이 뚫릴수록 밝아짐
  const L=this.L;const op=this.state=='clear'?1:1-this.b.length/this.total;this.gr=this.gr||{t:[...L.t],c:L.c};const g=this.gr;for(let i=0;i<3;i++)g.t[i]+=(L.t[i]-g.t[i])*.05;g.c+=(L.c-g.c)*.05;G.grade(g.t.map(v=>v*l.sx),g.c*l.cx);
  const f=G.mFin.uniforms;this.op=(this.op||0)+(op-(this.op||0))*.05;f.uRay.value=.13+.30*this.op;f.uEx.value=1.0+.12*this.op;f.uFl.value=this.fl*.3;f.uCA.value=.0012+this.sh*.007;const a=this.sh*this.sh*.011;f.uSh.value.set((rnd2(this.t*61)-.5)*a,(rnd2(this.t*47+9)-.5)*a);
  const pw=this.pw();const P=G.pad;this.kick=(this.kick||0)*.86;P.scale.set(1,1.2,1.2);P.position.set(this.px,l.pad-this.kick*.12,0);G.mPlate.uniforms.uPad.value.set(this.px,l.pad,pw);P.rotation.set(0,0,Math.max(-.13,Math.min(.13,-(this.pv||0)*.004)));const h=pw-.34;G.pdL.position.x=-pw+.34;G.pdR.position.x=pw-.34;G.pdT.scale.set(h,1,1);G.mGlow.uniforms.uK.value=1;G.mGlow.uniforms.uFill.value=.12+.95*(this.fire>0?1:this.gauge||0);
  const F=this.fire>0;this.hot=(this.hot||0)+((F?1:0)-(this.hot||0))*.15;G.mBallM.uniforms.uHot.value=this.hot;
  for(let i=0;i<4;i++){const m=G.balls[i],b=this.balls[i];const v=!!b&&(b.y>l.BOT-1);m.visible=v;m.trail.visible=v&&b.tr.length>2;const u=U.uBall.value[i];if(!v){u.w=0;continue;}m.position.set(b.x,b.y,0);m.scale.setScalar(1+.25*this.hot);u.set(b.x,b.y,.55,.75+this.hot*1.1);
   if(m.trail.visible){const p=m.trail.geometry.attributes.position.array,hh=m.trail.geometry.attributes.h.array;const T=b.tr,N=G.TN;for(let j=0;j<N;j++){const a=T[Math.min(j,T.length-1)],c=T[Math.min(j+1,T.length-1)],d=T[Math.max(0,Math.min(j,T.length-1)-1)];let dx=d[0]-c[0],dy=d[1]-c[1];const q=Math.hypot(dx,dy)||1;const w=l.r*(1.05+.5*this.hot)*(1-j/N*.8);p.set([a[0]-dy/q*w,a[1]+dx/q*w,-.1,a[0]+dy/q*w,a[1]-dx/q*w,-.1],j*6);hh[j*2]=hh[j*2+1]=this.hot;}m.trail.geometry.attributes.position.needsUpdate=m.trail.geometry.attributes.h.needsUpdate=true;}}
  this.low=this.b.reduce((a,b)=>Math.min(a,b.y),l.TOP)-.2;const ld=!this.auto&&this.state=='play'?this.land():null;if(!G.mark){G.mark=new THREE.Mesh(new THREE.RingGeometry(.30,.44,40),new THREE.MeshBasicMaterial({color:0xffe9a8,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending}));G.mark.renderOrder=20;G.pad.parent.add(G.mark);}G.mark.visible=!!ld;if(ld){G.mark.position.set(ld[0],l.pad+.5,.3);const q=Math.min(1,ld[1]*1.5);G.mark.scale.setScalar(1+q*.9);G.mark.material.opacity=.95-.45*q;}
  G.orbs.forEach((m,i)=>{const o=this.items[i];m.visible=!!o;if(o){m.position.set(o.x,o.y,.4);m.rotation.z=Math.sin(this.t*2+o.p)*.12;m.material.uniforms.a.value=this.icons[o.k];m.material.uniforms.uC.value.set(...IT[o.k].c);}});
  G.render();}
}
const rnd2=x=>{const s=Math.sin(x*12.9898)*43758.5453;return s-Math.floor(s);};
function icon(k){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle=g.strokeStyle='#fff';g.lineWidth=9;g.lineCap=g.lineJoin='round';
 if(k=='multi')for(const[x,y]of[[64,44],[42,80],[86,80]]){g.beginPath();g.arc(x,y,14,0,7);g.fill();}
 if(k=='wide'){g.beginPath();g.moveTo(28,64);g.lineTo(100,64);g.moveTo(42,48);g.lineTo(26,64);g.lineTo(42,80);g.moveTo(86,48);g.lineTo(102,64);g.lineTo(86,80);g.stroke();}
 if(k=='fire'){g.beginPath();g.moveTo(66,24);g.bezierCurveTo(70,46,96,54,92,80);g.bezierCurveTo(88,104,40,104,36,80);g.bezierCurveTo(34,64,48,60,50,44);g.bezierCurveTo(58,48,60,56,60,60);g.bezierCurveTo(68,50,68,36,66,24);g.fill();}
 if(k=='life'){g.beginPath();g.moveTo(64,98);g.bezierCurveTo(10,60,34,28,64,50);g.bezierCurveTo(94,28,118,60,64,98);g.fill();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t;}
