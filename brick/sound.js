// 와장창 — 소리: 녹음 파일 없이 전부 계산으로 만든 소리
class Snd{
 constructor(ctx,out){this.x=ctx;const x=ctx;this.on=true;this.m=x.createGain();this.m.gain.value=.8;const c=x.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=5;c.attack.value=.002;c.release.value=.16;this.m.connect(c);c.connect(out||x.destination);
  const sr=x.sampleRate;const mk=(s,ch=1)=>x.createBuffer(ch,Math.ceil(s*sr),sr);
  // 돌집 울림
  const ir=mk(2.6,2);for(let c=0;c<2;c++){const d=ir.getChannelData(c);let l=0;for(let i=0;i<d.length;i++){const t=i/sr;l+=((Math.random()*2-1)-l)*(.65*Math.exp(-t*1.4)+.08);d[i]=l*Math.exp(-t*2.5)*(t<.012?t/.012:1);}}
  this.rv=x.createConvolver();this.rv.buffer=ir;const rg=x.createGain();rg.gain.value=.55;this.rv.connect(rg);rg.connect(this.m);
  this.dry=x.createGain();this.dry.connect(this.m);this.wet=x.createGain();this.wet.gain.value=.35;this.dry.connect(this.wet);this.wet.connect(this.rv);
  // 유리 깨지는 소리 6가지
  this.gl=[];for(let k=0;k<6;k++){const b=mk(1.3),d=b.getChannelData(0);const add=(t0,f,a,dc)=>{const i0=t0*sr|0,n=Math.min(d.length-i0,dc*6*sr|0),w=6.2832*f/sr,ph=Math.random()*6;for(let i=0;i<n;i++)d[i0+i]+=Math.sin(w*i+ph)*a*Math.exp(-i/sr/dc);};
   for(let i=0;i<26;i++)add(Math.random()*.012,1400+Math.pow(Math.random(),1.4)*9000,.10*Math.random()+.03,.015+Math.random()*.07);
   let lp=0;for(let i=0;i<.09*sr;i++){const n=Math.random()*2-1;lp+=(n-lp)*.35;d[i]+=(n-lp)*.5*Math.exp(-i/sr/.014);}
   for(let i=0;i<34;i++){const t=.03+Math.pow(Math.random(),1.7)*.85;const f=2600+Math.random()*7500,a=.085*Math.exp(-t*2.6)*(.3+Math.random());add(t,f,a,.012+Math.random()*.035);add(t,f*1.51,a*.6,.012+Math.random()*.02);}
   let m=0;for(const v of d)m=Math.max(m,Math.abs(v));for(let i=0;i<d.length;i++)d[i]/=m;this.gl.push(b);}
  const nb=this.nb=mk(1.2),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
 }
 g(v,dst){const g=this.x.createGain();g.gain.value=v;g.connect(dst||this.dry);return g;}
 pan(p){const q=this.x.createStereoPanner();q.pan.value=Math.max(-.8,Math.min(.8,p));q.connect(this.dry);return q;}
 buf(b,t,v,r,dst,dur){const s=this.x.createBufferSource();s.buffer=b;s.playbackRate.value=r;s.connect(this.g(v,dst));s.start(t);if(dur)s.stop(t+dur);return s;}
 tone(t,f,v,dc,dst,ty='sine'){const o=this.x.createOscillator();o.type=ty;o.frequency.value=f;const g=this.g(0,dst);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dc);o.connect(g);o.start(t);o.stop(t+dc+.05);return o;}
 note(i){const s=[0,2,4,7,9];i=Math.max(0,Math.min(i,19));return 523.25*Math.pow(2,(s[i%5]+12*(i/5|0))/12);}
 play(n,p={},t=this.x.currentTime){if(!this.on)return;const P=this.pan((p.x||0)*.7);
  if(n=='smash'){this.buf(this.gl[Math.random()*6|0],t,.34*(p.v||1),.85+Math.random()*.4,P);const f=this.note(p.n||0);this.tone(t,f,.10,.7,P);this.tone(t,f*2.76,.035,.35,P);this.tone(t,f*5.4,.012,.18,P);}
  if(n=='crack'){this.buf(this.gl[Math.random()*6|0],t,.16,1.7,P,.09);this.tone(t,this.note(p.n||0)*.5,.10,.25,P,'triangle');}
  if(n=='pad'){this.tone(t,196,.3,.16,P,'triangle');this.tone(t,196*2.4,.09,.3,P);this.tone(t,196*5.1,.045,.4,P);this.buf(this.nb,t,.06,.5,P,.02);}
  if(n=='wall'){this.tone(t,310,.09,.1,P,'triangle');this.tone(t,1240,.02,.25,P);}
  if(n=='boom'){const o=this.tone(t,120,.7,.55,P);o.frequency.exponentialRampToValueAtTime(34,t+.35);const f=this.x.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(2600,t);f.frequency.exponentialRampToValueAtTime(120,t+.5);const g=this.g(.0,P);g.gain.setValueAtTime(.5,t);g.gain.exponentialRampToValueAtTime(.001,t+.6);f.connect(g);const s=this.x.createBufferSource();s.buffer=this.nb;s.connect(f);s.start(t);s.stop(t+.7);}
  if(n=='bell'){[1,2,2.4,3,4.2,5.4].forEach((k,i)=>this.tone(t,392*k,.16/(1+i*.8),2.4/(1+i*.5),P));}
  if(n=='item'){[0,1,2,4].forEach((k,i)=>this.tone(t+i*.055,this.note(5+k),.12,.5,P));}
  if(n=='fire'){const f=this.x.createBiquadFilter();f.type='bandpass';f.Q.value=.8;f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(2400,t+.35);const g=this.g(0,P);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.45,t+.22);g.gain.exponentialRampToValueAtTime(.001,t+.8);f.connect(g);const s=this.x.createBufferSource();s.buffer=this.nb;s.connect(f);s.start(t);s.stop(t+.9);}
  if(n=='lose'){[4,2,0].forEach((k,i)=>this.tone(t+i*.16,this.note(k)*.5,.16,.7,P,'triangle'));}
  if(n=='clear'){[0,2,4,5,7,9,10,12].forEach((k,i)=>{this.tone(t+i*.07,this.note(k),.11,1.6,P);this.tone(t+i*.07,this.note(k)*2.76,.02,.8,P);});}
 }
 // 잔잔한 유리잔 화음
 music(t0,len){const C=[[0,4,7,11],[-3,0,4,7],[-7,-3,0,4],[-5,-1,2,7]];const g=this.g(.0,this.rv);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.10,t0+2);const bar=4.8;for(let b=0;b*bar<len;b++){const c=C[b%4],t=t0+b*bar;c.forEach((n,i)=>{const f=261.63*Math.pow(2,n/12);for(const[k,v]of[[1,.32],[2.003,.09]]){const o=this.x.createOscillator();o.frequency.value=f*k;const e=this.g(0,g);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(v,t+1.6);e.gain.linearRampToValueAtTime(0,t+bar+1.4);o.connect(e);o.start(t);o.stop(t+bar+1.5);}
    this.tone(t+.6*i+(b%2?.3:0),f*4,.20,1.8,g);});}return g;}
}
