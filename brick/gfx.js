// 와장창 — 화면 그리기 (three.js r160)
const GLSL=`
precision highp float;
#define dec(c) decode(c)
vec3 decode(vec3 y){y=pow(y,vec3(2.2));return y/max(1.-y,vec3(.004));}
vec3 encode(vec3 x){return pow(x/(1.+x),vec3(1./2.2));}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
uniform vec2 uRes,uHalf,uPlate;uniform float uTime,uD;uniform sampler2D tBg,tEnv,tMask;uniform vec3 uSunDir;uniform vec4 uBall[4];uniform vec4 uBoom[4];
vec2 plateUV(){vec2 n=gl_FragCoord.xy/uRes*2.-1.;return .5+n*uHalf/uPlate;}
vec3 bg(vec2 uv,float l){return dec(textureLod(tBg,uv,l).rgb);}
vec3 env(vec3 d,float l){return dec(textureLod(tEnv,vec2(.5+atan(d.x,-d.z)/6.2831853,.5+asin(clamp(d.y,-1.,1.))/3.1415927),l).rgb);}
vec3 lights(vec3 p){vec3 s=vec3(0);for(int i=0;i<4;i++){vec3 d=uBall[i].xyz-p;s+=vec3(1.,.42,.12)*uBall[i].w/(.35+dot(d,d));d=uBoom[i].xyz-p;s+=vec3(1.,.5,.18)*uBoom[i].w/(1.+dot(d,d)*.35);}return s;}
`;
const LAY={
 L:{W:10,TOP:5.75,BOT:-6,D:22,FY:-6.35,ZB:-14,HW:13.2,PW:29,PH:29*1500/2560,sun:[1.03,3.9],needW:21.5,needH:13.3,cols:12,rows:7,bh:.74,top:4.95,pad:-5.25,r:.27,sx:.78,cx:.8,speed:14},
 P:{W:4.7,TOP:8.3,BOT:-8.7,D:34,FY:-9.1,ZB:-16,HW:8.2,PW:16,PH:25,sun:[.83,8],needW:10.5,needH:21,cols:6,rows:10,bh:.74,top:7.2,pad:-7.7,r:.25,sx:.40,cx:1.1,speed:13}
};
class Gfx{
 constructor(canvas,tex){
  const r=this.r=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:!!window.CAP});
  r.outputColorSpace=THREE.LinearSRGBColorSpace;r.autoClear=false;r.toneMapping=THREE.NoToneMapping;
  this.tex=tex;this.q=1;
  this.U={uRes:{value:new THREE.Vector2()},uHalf:{value:new THREE.Vector2()},uPlate:{value:new THREE.Vector2()},uTime:{value:0},uD:{value:22},tBg:{value:null},tEnv:{value:null},tMask:{value:null},
   uSunDir:{value:new THREE.Vector3(.1,.35,-1).normalize()},uBall:{value:[0,1,2,3].map(()=>new THREE.Vector4())},uBoom:{value:[0,1,2,3].map(()=>new THREE.Vector4())},
   uTint:{value:new THREE.Vector3(1,1,1)},uCand:{value:1},uLight:{value:1},uSun:{value:new THREE.Vector2()}};
  this.fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.fsScene=new THREE.Scene();this.fsMesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.fsMesh.frustumCulled=false;this.fsScene.add(this.fsMesh);
  this.cam=new THREE.PerspectiveCamera(30,1,.5,200);
  this.scene=new THREE.Scene();this.maskScene=new THREE.Scene();
  this.mats();
 }
 sm(fs,uni={},o={},vs){return new THREE.ShaderMaterial(Object.assign({vertexShader:vs||'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:GLSL+fs,uniforms:Object.assign({},this.U,uni),depthTest:!!vs,depthWrite:!!vs},o));}
 rt(w,h,o={}){return new THREE.WebGLRenderTarget(Math.max(2,w|0),Math.max(2,h|0),Object.assign({type:THREE.HalfFloatType,depthBuffer:false,magFilter:THREE.LinearFilter,minFilter:THREE.LinearFilter},o));}
 fs(mat,target){this.fsMesh.material=mat;this.r.setRenderTarget(target);this.r.render(this.fsScene,this.fsCam);}
 mats(){
  const t=n=>({value:n});
  this.mMix=this.sm('varying vec2 vUv;uniform sampler2D a,b;uniform vec3 uTint;uniform float uCand;void main(){gl_FragColor=vec4(encode(dec(texture2D(a,vUv).rgb)*uTint+dec(texture2D(b,vUv).rgb)*uCand),1.);}',{a:t(null),b:t(null)});
  // 배경: 해 + 촛불 + 유리빛이 비친 바닥
  this.mPlate=this.sm(`uniform sampler2D a,b;uniform vec3 uTint;uniform float uCand;uniform vec4 uF;uniform vec2 uTB;uniform vec3 uPad;
  void main(){vec2 uv=plateUV();vec2 p=(uv-.5)*uPlate;vec3 s=dec(texture2D(a,uv).rgb)*uTint,c=dec(texture2D(b,uv).rgb);
   float fl=.88+.12*sin(uTime*9.+sin(uTime*5.3+p.x)*2.)*sin(uTime*3.7+p.x*2.);
   vec3 col=s+c*uCand*fl;float yb=uF.x*uD/(uD-uF.y);float sc=p.y/uF.x;
   float m=smoothstep(yb+.05,yb-.35,p.y)*smoothstep(uF.z,uF.z-2.5,abs(p.x/sc));
   if(m>.0){float k=clamp((yb-p.y)/(yb-uF.x),0.,1.);vec2 q=vec2(p.x*.92,mix(uTB.y+1.5,uTB.x,k));vec2 mu=.5+.5*q/uHalf;float w=(vn(vec2(p.x*7.,p.y*22.))-.5)*.05;
    vec3 g=textureLod(tMask,mu+vec2(w,0),0.).rgb;float L=dot(s+c*.7,vec3(.33));col+=g*m*(.05+L*.55);}
   float bo=0.;for(int i=0;i<4;i++){vec2 d=uBoom[i].xy-p;bo+=uBoom[i].w/(3.+dot(d,d)*.25);bo+=.05*uBall[i].w/(1.+dot(uBall[i].xy-p,uBall[i].xy-p));}
   col+=(col+.02)*min(bo,1.6)*vec3(1.,.55,.25)*1.7;{vec2 d=(p-uPad.xy)/vec2(uPad.z+.7,.85);col*=1.-.62*exp(-dot(d,d)*dot(d,d));}gl_FragColor=vec4(col,1.);}`,{a:t(null),b:t(null),uF:t(new THREE.Vector4()),uTB:t(new THREE.Vector2()),uPad:t(new THREE.Vector3())});
  this.mMask=this.sm(`uniform sampler2D a;uniform vec3 uTint;uniform vec4 uF;void main(){vec2 uv=plateUV();vec2 p=(uv-.5)*uPlate;vec3 s=dec(texture2D(a,uv).rgb);float l=dot(s,vec3(.33));float yb=uF.x*uD/(uD-uF.y);
   gl_FragColor=vec4(min(s,vec3(1.5))*uTint*smoothstep(.32,.6,l)*smoothstep(yb+.8,yb+2.,p.y),1.);}`,{a:t(null),uF:this.mPlate.uniforms.uF});
  this.mRay=this.sm('varying vec2 vUv;uniform sampler2D a;uniform vec2 uSun;uniform float k;void main(){vec3 s=vec3(0);float w=0.;vec2 d=(uSun-vUv)*k;float j=h21(gl_FragCoord.xy+k*77.);for(int i=0;i<12;i++){float f=(float(i)+j)/12.;float ww=1.-f*.55;s+=texture2D(a,vUv+d*f).rgb*ww;w+=ww;}gl_FragColor=vec4(s/w,1.);}',{a:t(null),k:t(.3)});
  this.mBlur=this.sm('varying vec2 vUv;uniform sampler2D a;uniform vec2 d;void main(){vec3 s=texture2D(a,vUv).rgb*.227;s+=(texture2D(a,vUv+d*1.385).rgb+texture2D(a,vUv-d*1.385).rgb)*.316;s+=(texture2D(a,vUv+d*3.231).rgb+texture2D(a,vUv-d*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}',{a:t(null),d:t(new THREE.Vector2())});
  this.mBright=this.sm('varying vec2 vUv;uniform sampler2D a;uniform vec2 d;void main(){vec3 s=(texture2D(a,vUv+d).rgb+texture2D(a,vUv-d).rgb+texture2D(a,vUv+vec2(d.x,-d.y)).rgb+texture2D(a,vUv+vec2(-d.x,d.y)).rgb)*.25;s=min(s,vec3(12.));float l=max(s.r,max(s.g,s.b));gl_FragColor=vec4(s*smoothstep(.75,1.9,l),1.);}',{a:t(null),d:t(new THREE.Vector2())});
  this.mFin=this.sm(`varying vec2 vUv;uniform sampler2D a,b1,b2,b3,ry;uniform vec2 uSh;uniform vec4 uW[2];uniform float uCA,uFl,uEx,uRay,uDim;uniform vec3 uTint;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 uv=.5+(vUv-.5)*.985+uSh;float as=uRes.x/uRes.y;
   for(int i=0;i<2;i++){vec2 d=(uv-uW[i].xy)*vec2(as,1.);float l=length(d);float w=exp(-pow((l-uW[i].z)*16.,2.))*uW[i].w;uv-=d/max(l,.001)/vec2(as,1.)*w;}
   vec2 c=(uv-.5)*uCA;vec3 s=vec3(texture2D(a,uv+c).r,texture2D(a,uv).g,texture2D(a,uv-c).b);
   s+=texture2D(b1,uv).rgb*.28+texture2D(b2,uv).rgb*.26+texture2D(b3,uv).rgb*.24;
   s+=texture2D(ry,uv).rgb*uRay;s+=uFl*vec3(1.,.86,.66)*uTint;
   s*=uEx;s=aces(s);float g=dot(s,vec3(.3,.59,.11));s=mix(vec3(g),s,1.27);s=mix(s,s*s*(3.-2.*s),.35);
   vec2 v=vUv-.5;s*=1.-dot(v,v)*.75;s=pow(max(s,0.),vec3(1./2.2));s+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022;s*=uDim;gl_FragColor=vec4(s,1.);}`,
   {a:t(null),b1:t(null),b2:t(null),b3:t(null),ry:t(null),uSh:t(new THREE.Vector2()),uW:t([new THREE.Vector4(0,0,9,0),new THREE.Vector4(0,0,9,0)]),uCA:t(0),uFl:t(0),uEx:t(1),uRay:t(.5),uDim:t(1)});
  // 유리 벽돌
  const bv=`attribute vec3 iPos;attribute vec3 iCol;attribute vec4 iFx;attribute vec2 iRot;varying vec3 vP,vN,vL,vC;varying vec4 vF;
  void main(){vec3 p=position,n=normal;float c=cos(iRot.x),s=sin(iRot.x);p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;p*=iRot.y;vL=position;vN=n;vP=p+iPos;vC=iCol;vF=iFx;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
  this.mBrick=this.sm(`varying vec3 vP,vN,vL,vC;varying vec4 vF;uniform vec3 uB;
  float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
  void main(){vec3 V=normalize(vec3(0,0,uD)-vP);float sd=vF.w*37.;vec2 lp=vL.xy;vec2 w=lp*2.3+sd;
   vec2 gr=vec2(vn(w+vec2(.12,0))-vn(w-vec2(.12,0)),vn(w+vec2(0,.12))-vn(w-vec2(0,.12)));vec2 g2=vec2(vn(w*3.+vec2(.2,0))-vn(w*3.-vec2(.2,0)),vn(w*3.+vec2(0,.2))-vn(w*3.-vec2(0,.2)));
   vec3 N=normalize(vN);float face=smoothstep(.6,1.,N.z);vec3 n=normalize(N+vec3(gr*.55+g2*.16,0.)*face);
   float cr=0.,cs=0.;if(vF.y>0.){vec2 q=lp*vec2(3.2,3.6)+sd;vec2 ip=floor(q),f=fract(q);float a=9.,b=9.;vec2 id;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y);vec2 r=o+h22(ip+o)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=ip+o;}else if(d<b)b=d;}
     float e=sqrt(b)-sqrt(a);cr=smoothstep(.09,.0,e)*vF.y;cs=vF.y;n=normalize(n+vec3(h22(id)-.5,0.)*.7*vF.y);}
   vec3 R=refract(-V,n,1./1.46);float ndv=max(dot(n,V),0.);
   vec2 bp=lp+R.xy/max(-R.z,.2)*uB.z;float e1=-rr(lp,uB.xy*.5,.1);float e2=rr(bp,uB.xy*.5-.03,.12);float back=smoothstep(-.17,-.02,e2);
   vec2 bn=normalize(bp+1e-4);vec2 off=R.xy*.085+bn*back*.05;vec2 uv=plateUV();
   vec3 T=vec3(bg(uv+off*.92,2.6).r,bg(uv+off,2.6).g,bg(uv+off*1.08,2.6).b);T=mix(T,bg(uv+off*2.4,4.),back*.6);T=T/(1.+max(T.r,max(T.g,T.b))*.32);
   float len=1.15+back*1.1+(1.-face)*.9;vec3 ab=exp(-(1.-vC)*len*2.3);
   vec3 gl=textureLod(tMask,gl_FragCoord.xy/uRes,0.).rgb;vec3 win=bg(uv,6.);win/=1.+win*.35;
   vec3 li=lights(vP);vec3 sat=vC*vC*(.6+.4*vC);
   vec3 col=T*ab*1.25+sat*(win*.55+gl*.30+.035)*(1.-.35*back)+sat*li*(1.1+back)+mix(sat,vec3(1.),.25)*li*back*.5;
   // 빛 받은 가장자리
   float topE=smoothstep(.1,.9,N.y),rim=(1.-face);vec3 sunc=win*1.5+gl*.5+.05;col+=(sat*1.4+.12)*sunc*rim*(topE*1.3+.25);
   col+=(sat+.1)*sunc*smoothstep(.09,.0,abs(e2+.13))*.35*smoothstep(-.2,.9,-bn.y+.35);
   // 기포
   {vec2 q=(lp+R.xy*.45)*4.2+sd*1.7;vec2 ip=floor(q),f=fract(q)-.5;vec2 h=h22(ip);if(h.x>.72){vec2 c=f-(h-.5)*.35;float r=.05+h.y*.13;float d=length(c);col+=(sat*.7+.35)*sunc*(smoothstep(r,r-.03,d)*smoothstep(r-.075,r-.01,d))*(.5+.9*smoothstep(-.1,.1,c.y))*face*.8;}}
   int ty=int(vF.x+.5);
   if(ty==1){vec2 q=lp+R.xy*.4;q.x*=.62;float d=length(q);float nn=vn(vec2(q.x*9.,q.y*7.-uTime*2.6)+sd)+.5*vn(vec2(q.x*19.,q.y*15.-uTime*4.2)+sd);float f=smoothstep(.34,.0,d+(nn-.75)*.24);float pu=.85+.15*sin(uTime*5.+sd);col+=(vec3(3.4,.95,.12)*f+vec3(5.,3.4,1.2)*smoothstep(.55,1.,f))*pu+vec3(1.,.25,.03)*.35*exp(-d*3.5);}
   if(ty==2){vec2 q=lp+R.xy*.35;float d=length(q);float a=0.;for(int i=0;i<3;i++){float rr2=fract(uTime*.45+float(i)/3.)*.42;a+=smoothstep(.026,.0,abs(d-rr2))*(1.-rr2/.42);}float core=smoothstep(.10,.05,d);col+=(vec3(1.3,1.15,.8)*a*1.1+vec3(2.6,2.2,1.4)*core)*1.0;}
   if(ty==3&&vF.y<.5){float bx=min(abs(abs(lp.x)-uB.x*.30),9.);float m=smoothstep(.075,.06,bx);float hl=.35+.65*pow(max(0.,1.-abs(lp.y-.12)*3.),2.);vec3 mt=env(reflect(-V,normalize(vec3(sin((abs(lp.x)-uB.x*.30)*18.)*.6,lp.y*1.4,1.))),3.)*vec3(.95,.55,.25)*2.2+vec3(.18,.09,.035)*(hl+win);col=mix(col,mt,m);}
   float F=.045+.955*pow(1.-ndv,5.);vec3 nr=normalize(N+vec3(gr*.16,0.)*face+(vF.y>0.?(n-N)*.6:vec3(0.)));vec3 rf=env(reflect(-V,nr),2.6);col+=rf*F*1.15;
   col+=pow(max(dot(reflect(-V,n),normalize(vec3(-.35,.75,.55))),0.),90.)*vec3(1.,.93,.82)*(.9+win*2.);
   col+=(vec3(.9)+vC)*cr*(.35+sunc*.8+li);col+=vC*vF.z*2.2+vF.z*.5;
   gl_FragColor=vec4(col,1.);}`,{uB:t(new THREE.Vector3(1,1,1))},{},bv);
  this.mBrickMask=this.sm('varying vec3 vP,vN,vL,vC;varying vec4 vF;void main(){vec3 c=vC*vC;gl_FragColor=vec4(c*.95+.0+(vF.x>.5&&vF.x<1.5?vec3(.25,.08,0.):vec3(0)),1.);}',{},{depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendEquation:THREE.AddEquation},bv);
  // 유리 조각
  this.mShard=this.sm(`varying vec3 vP,vN,vC;varying float vA;void main(){vec3 V=normalize(vec3(0,0,uD)-vP);vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,V)<0.)n=-n;float ndv=max(dot(n,V),0.);vec3 R=refract(-V,n,.69);vec2 uv=plateUV();
   vec3 sat=vC*vC;vec3 win=bg(uv,6.);vec3 gl=textureLod(tMask,gl_FragCoord.xy/uRes,0.).rgb;float fc=.35+.9*pow(abs(n.y),1.5);vec3 bb=bg(uv+R.xy*.16,1.5);bb/=1.+max(bb.r,max(bb.g,bb.b))*.3;vec3 col=bb*exp(-(1.-vC)*(1.9+2.4*(1.-ndv)))*1.35+sat*sat*(win*.55*fc+gl*.3+.02)+sat*lights(vP)*1.3;
   vec3 rf=reflect(-V,n);col+=env(rf,1.)*(.06+.94*pow(1.-ndv,4.))*1.7;float gs=pow(max(dot(rf,normalize(vec3(-.3,.7,.6))),0.),40.)+pow(max(dot(R,uSunDir),0.),220.)*1.6;col+=gs*(vec3(1.4,1.2,1.)+vC*2.)*(.7+win*2.);gl_FragColor=vec4(col,1.);}`,{uG:t(15),uFY:t(-6)},{side:THREE.DoubleSide},`
   attribute vec3 aC;attribute vec4 aR;attribute vec3 iPos,iCol;attribute vec4 iHit;attribute vec2 iT;uniform float uTime,uG,uFY,uD;varying vec3 vP,vN,vC;varying float vA;
   vec3 rot(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
   void main(){float t=uTime-iT.x;vC=iCol;vN=normal;float life=3.2+aR.w*1.6;float sc=step(0.,t)*(1.-smoothstep(life-.7,life,t));
    vec2 d=aC.xy-iHit.xy;float l=length(d)+.12;float pw=iHit.w;vec3 v=vec3(d/l*(2.2+aR.x*3.6)*pw,0.);v.xy+=vec2(sin(iHit.z),cos(iHit.z))*(1.+3.*aR.y)*pw;v.z=(aR.z-.38)*13.*pw;v.y+=1.6*aR.x*pw;v/=(1.+l*.5);
    vec3 p0=iPos+aC;float fy=uFY+.06+aR.x*.08;vec3 p=p0+v*t;float disc=v.y*v.y+2.*uG*max(p0.y-fy,0.);float tb=(v.y+sqrt(disc))/uG;float ang=(aR.y-.5)*22.;float sp=t;
    if(t<tb)p.y=p0.y+v.y*t-.5*uG*t*t;else{float vb=sqrt(disc)*(.22+.2*aR.w);float t2=2.*vb/uG;float q=t-tb;if(q<t2)p.y=fy+vb*q-.5*uG*q*q;else{p.y=fy;q=t2;}p.xz=p0.xz+v.xz*(tb+q*.55);sp=tb+q*1.2;}
    vec3 k=normalize(vec3(aR.x-.5,aR.y-.5,aR.z-.5)+.001);vec3 q3=rot(position,k,ang*sp);vP=p+q3*sc*(.92+.0*vA);vA=1.;if(vP.z>uD-3.)sc=0.;gl_Position=sc<=0.?vec4(9.,9.,9.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`);
  this.mMetal=this.sm(`varying vec3 vP,vN,vL,vC;uniform vec3 uC;uniform float uGl,uRo;void main(){vec3 V=normalize(vec3(0,0,uD)-vP);vec3 n=normalize(vN);float br=vn(vec2(vL.x*2.,atan(vL.y,vL.z)*60.));n=normalize(n+vec3((br-.5)*.10,(vn(vL.xy*40.)-.5)*.06,0.));vec3 rf=env(reflect(-V,n),uRo);float f=pow(1.-max(dot(n,V),0.),4.);vec3 c=mix(uC,vec3(1.),f*.6);
   vec3 col=rf*c*2.6+c*lights(vP)*(.35+.9*max(n.y,0.))+c*bg(plateUV(),6.)*(.25+max(n.y,0.)*1.1)+c*.03;col+=c*pow(max(dot(reflect(-V,n),normalize(vec3(-.2,.8,.55))),0.),30.)*.9;col+=uGl*vec3(3.2,1.05,.2);gl_FragColor=vec4(col,1.);}`,{uC:t(new THREE.Vector3(.85,.5,.22)),uGl:t(0),uRo:t(3)},{},'varying vec3 vP,vN,vL,vC;void main(){vL=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vC=vec3(1);gl_Position=projectionMatrix*viewMatrix*w;}');
  this.mGlow=this.sm(`varying vec3 vP,vN,vL,vC;uniform float uK,uFill;uniform vec3 uC;void main(){vec3 V=normalize(vec3(0,0,uD)-vP);vec3 n=normalize(vN);float d=max(dot(n,V),0.);float on=smoothstep(uFill+.01,uFill-.01,abs(vL.x)/uK);vec3 col=uC*.05+uC*.06*bg(plateUV(),5.)+env(reflect(-V,n),1.)*(.05+pow(1.-d,4.))*1.5;float f=.7+.3*vn(vec2(vL.x*6.-uTime*2.,vL.y*6.));col+=on*(uC*2.4*f+vec3(1.,.7,.35)*pow(d,3.)*1.6*f);col+=uC*lights(vP)*.4;gl_FragColor=vec4(col,1.);}`,{uK:t(1),uFill:t(0),uC:t(new THREE.Vector3(1,.36,.07))},{},this.mMetal.vertexShader);
  this.mBallM=this.sm(`varying vec3 vP,vN,vL,vC;uniform float uHot;void main(){vec3 V=normalize(vec3(0,0,uD)-vP);vec3 n=normalize(vN);float d=max(dot(n,V),0.);float q=vn(n.xy*3.5+vec2(uTime*1.3,-uTime*.8))*.6+vn(n.xy*8.-uTime*1.7)*.4;float h=smoothstep(.15,.8,q*.7+d*.5);vec3 c=mix(vec3(1.5,.16,.02),vec3(3.6,1.15,.16),h);c=mix(c,vec3(6.,3.6,1.4),smoothstep(.74,1.,h)*(.4+uHot));c+=env(reflect(-V,n),1.)*pow(1.-d,3.)*1.2;gl_FragColor=vec4(c*(1.+uHot*.5),1.);}`,{uHot:t(0)},{},this.mMetal.vertexShader);
  this.mTrail=this.sm('varying vec2 vUv;varying float vH;void main(){float a=(1.-vUv.x);float e=1.-abs(vUv.y*2.-1.);e=pow(e,1.6);float n=.65+.5*vn(vec2(vUv.x*9.+uTime*7.,vUv.y*3.));vec3 c=mix(mix(vec3(.02,.5,1.5),vec3(.5,2.6,4.2),a*e),mix(vec3(1.3,.16,.015),vec3(4.2,1.5,.32),a*e),clamp(vH,0.,1.));gl_FragColor=vec4(c*a*a*e*n*(.6+vH),1.);}',{},{transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide},'attribute float h;varying vec2 vUv;varying float vH;void main(){vUv=uv;vH=h;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}');
  this.mBallTop=this.sm('varying vec2 vUv;uniform float uHot;void main(){vec2 p=(vUv*2.-1.)*2.6;float d=length(p);float w=.06;float core=1.-smoothstep(1.-w,1.+w,d);float dark=1.-smoothstep(1.36-w,1.36+w,d);float ring=1.-smoothstep(1.78-w,1.78+w,d);float glow=pow(max(0.,1.-d/2.6),1.5);vec3 rc=vec3(.02,1.2,3.2);vec3 bc=mix(vec3(3.2,3.5,3.8),vec3(3.4,.95,.06),uHot)*(.72+.28*smoothstep(1.3,0.,length(p-vec2(-.3,.35))));vec3 c=rc;c=mix(c,vec3(.004,.008,.03),dark);c=mix(c,bc,core);gl_FragColor=vec4(c,max(ring,glow*.75));}',{uHot:this.mBallM.uniforms.uHot},{transparent:true,depthTest:false,depthWrite:false},'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}');
  this.mPts=this.sm('varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float s=smoothstep(.5,.0,d);s=s*s+.25*smoothstep(.06,.0,min(abs(p.x),abs(p.y)))*smoothstep(.5,.1,d);gl_FragColor=vec4(vC*s*vA,1.);}',{uPx:t(1),uFY:this.mShard.uniforms.uFY},{transparent:true,blending:THREE.AdditiveBlending,depthWrite:false},`attribute vec3 v,c;attribute vec4 q;uniform float uTime,uPx,uFY,uD;varying vec3 vC;varying float vA;
   void main(){float t=uTime-q.x;float l=q.y;float k=t/l;float dr=2.2;vec3 p=position+v*(1.-exp(-dr*t))/dr;p.y-=q.w*t*t*.5;p.x+=sin(t*3.+q.x*40.)*.12*min(t,1.);if(p.y<uFY)p.y=uFY;vC=c;float tw=.55+.45*sin(uTime*(14.+fract(q.x*77.)*16.)+q.x*331.);vA=(1.-k)*(1.-k)*tw*step(0.,t)*step(k,1.);vec4 m=viewMatrix*vec4(p,1.);gl_PointSize=vA<=0.?0.:q.z*uPx/-m.z;gl_Position=vA<=0.?vec4(9.,9.,9.,1.):projectionMatrix*m;}`);
  this.mOrb=this.sm('varying vec2 vUv;uniform sampler2D a;uniform vec3 uC;void main(){vec2 p=vUv*2.-1.;float r=length(p);if(r>1.)discard;vec3 n=vec3(p,sqrt(1.-r*r));vec2 uv=plateUV();vec3 c=bg(uv-n.xy*.05*r,2.)*uC*1.2+uC*uC*(.35+.5*pow(r,3.))+uC*bg(uv,6.);float ic=texture2D(a,vUv).a;c=mix(c,vec3(2.4,2.1,1.6),ic);c+=env(reflect(vec3(0,0,-1),n),1.)*(.05+pow(1.-n.z,3.))*1.6;c+=pow(max(dot(n,normalize(vec3(-.4,.6,.7))),0.),60.)*2.5;float rg=smoothstep(.80,.84,r);c=mix(c,vec3(.9,.5,.2)*(.35+1.3*max(0.,dot(n.xy,vec2(-.4,.8)))),rg);gl_FragColor=vec4(c,1.);}',{a:t(null),uC:t(new THREE.Vector3(1,1,1))},{transparent:true},'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}');
 }
 setLayout(k){
  this.key=k;const l=this.l=LAY[k];const T=this.tex[k];
  this.scene.clear();this.maskScene.clear();
  this.bgRT?.dispose();this.envRT?.dispose();
  const mk=(im,w,h)=>{const r=this.rt(w,h,{type:THREE.UnsignedByteType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});r.src=im;return r;};
  this.bgRT=mk([T.sun,T.candle],T.sun.image.width/2,T.sun.image.height/2);this.envRT=mk([T.esun,T.ecandle],T.esun.image.width,T.esun.image.height);
  this.envRT.texture.wrapS=THREE.RepeatWrapping;
  this.U.tBg.value=this.bgRT.texture;this.U.tEnv.value=this.envRT.texture;this.U.uPlate.value.set(l.PW,l.PH);this.U.uD.value=l.D;
  this.mPlate.uniforms.a.value=this.mMask.uniforms.a.value=T.sun;this.mPlate.uniforms.b.value=T.candle;this.mPlate.uniforms.uF.value.set(l.FY,l.ZB,l.HW,0);this.mPlate.uniforms.uTB.value.set(l.TOP,l.BOT);this.mShard.uniforms.uFY.value=l.FY;
  const pq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.mPlate);pq.frustumCulled=false;pq.renderOrder=-10;this.scene.add(pq);
  // 벽돌
  const pw=2*l.W/l.cols;l.pw=pw;const bw=pw-.075,bh=l.bh-.075,bd=.95;l.bw=bw;l.bhh=bh;this.mBrick.uniforms.uB.value.set(bw,bh,bd);
  const g=new THREE.InstancedBufferGeometry();const rb=roundBox(bw,bh,bd,.085,4);g.setAttribute('position',rb.attributes.position);g.setAttribute('normal',rb.attributes.normal);g.setIndex(rb.index);
  const M=this.maxB=l.cols*l.rows;for(const[n,s]of[['iPos',3],['iCol',3],['iFx',4],['iRot',2]]){const a=new THREE.InstancedBufferAttribute(new Float32Array(M*s),s);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);}
  this.bg=g;const bm=new THREE.Mesh(g,this.mBrick);bm.frustumCulled=false;this.scene.add(bm);const mm=new THREE.Mesh(g,this.mBrickMask);mm.frustumCulled=false;this.maskScene.add(mm);
  // 조각
  this.sh=[];this.shN=0;for(let i=0;i<5;i++){const s=shardGeo(bw,bh,bd*.8,20);const G=new THREE.InstancedBufferGeometry();for(const k in s)G.setAttribute(k,s[k]);const n=44;G.slots=n;G.cur=0;for(const[k,z]of[['iPos',3],['iCol',3],['iHit',4],['iT',2]]){const a=new THREE.InstancedBufferAttribute(new Float32Array(n*z).fill(k=='iT'?-99:0),z);a.setUsage(THREE.DynamicDrawUsage);G.setAttribute(k,a);}const m=new THREE.Mesh(G,this.mShard);m.frustumCulled=false;this.scene.add(m);this.sh.push(G);}
  // 가루
  const N=this.pN=7000;const pg=this.pg=new THREE.BufferGeometry();for(const[k,z]of[['position',3],['v',3],['c',3],['q',4]]){const a=new THREE.BufferAttribute(new Float32Array(N*z).fill(k=='q'?-99:0),z);a.setUsage(THREE.DynamicDrawUsage);pg.setAttribute(k,a);}this.pc=0;const pm=new THREE.Points(pg,this.mPts);pm.frustumCulled=false;pm.renderOrder=5;this.scene.add(pm);
  // 받침
  const pd=this.pad=new THREE.Group();const lathe=(pts,seg=40)=>{const a=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);a.rotateZ(-Math.PI/2);return a;};
  const cap=lathe([[0,-.34],[.12,-.33],[.2,-.27],[.235,-.18],[.24,-.1],[.2,-.06],[.2,-.02],[.27,.02],[.28,.1],[.27,.17],[.21,.21],[.2,.24]]);
  const capR=lathe([[.2,-.24],[.21,-.21],[.27,-.17],[.28,-.1],[.27,-.02],[.2,.02],[.2,.06],[.24,.1],[.235,.18],[.2,.27],[.12,.33],[0,.34]]);
  this.pdL=new THREE.Mesh(cap,this.mMetal);this.pdR=new THREE.Mesh(capR,this.mMetal);this.pdT=new THREE.Mesh(lathe([[.185,-1],[.185,-.5],[.185,0],[.185,.5],[.185,1]]),this.mGlow);this.pdC=new THREE.Mesh(lathe([[.2,-.16],[.26,-.13],[.275,0],[.26,.13],[.2,.16]]),this.mMetal);
  pd.add(this.pdL,this.pdR,this.pdT,this.pdC);this.scene.add(pd);
  // 공
  this.balls=[];const bgeo=new THREE.SphereGeometry(l.r,32,24);const TN=this.TN=22;for(let i=0;i<4;i++){const m=new THREE.Mesh(bgeo,this.mBallM);const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TN*6),3));const uv=new Float32Array(TN*4),ix=[];for(let j=0;j<TN;j++){uv.set([j/(TN-1),0,j/(TN-1),1],j*4);if(j<TN-1){const a=j*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}}tg.setAttribute('uv',new THREE.BufferAttribute(uv,2));tg.setAttribute('h',new THREE.BufferAttribute(new Float32Array(TN*2),1));tg.setIndex(ix);const t=new THREE.Mesh(tg,this.mTrail);t.frustumCulled=false;t.renderOrder=4;m.trail=t;const tp=new THREE.Mesh(new THREE.PlaneGeometry(l.r*2.6*2*1.12,l.r*2.6*2*1.12),this.mBallTop);tp.renderOrder=30;m.add(tp);m.visible=t.visible=false;this.scene.add(m,t);this.balls.push(m);}
  // 선물 구슬
  this.orbs=[];for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15),this.mOrb.clone());for(const k in this.U)m.material.uniforms[k]=this.U[k];m.visible=false;m.renderOrder=3;this.scene.add(m);this.orbs.push(m);}
  this.dirty=1;this.resize();
 }
 resize(w=innerWidth,h=innerHeight){
  const l=this.l;const dpr=Math.min(window.CAP?1:devicePixelRatio||1,2)*this.q;this.r.setPixelRatio(1);const W=Math.round(w*dpr),H=Math.round(h*dpr);this.r.setSize(W,H,false);
  const as=w/h;const hh=Math.max(l.needH,l.needW/as)/2;this.hh=hh;this.hw=hh*as;this.U.uHalf.value.set(this.hw,hh);this.U.uRes.value.set(W,H);
  this.cam.aspect=as;this.cam.fov=2*Math.atan(hh/l.D)*180/Math.PI;this.cam.position.set(0,0,l.D);this.cam.updateProjectionMatrix();
  for(const k of['main','mk','m2','m3','fl1','fl2','b1','b1t','b2','b2t','b3','b3t'])this[k]?.dispose();
  this.main=this.rt(W,H,{depthBuffer:true,samples:this.q>.7?4:0});const s=Math.min(1,360/Math.max(W,H));this.mk=this.rt(W*s,H*s);this.m2=this.rt(W*s,H*s);this.m3=this.rt(W*s,H*s);this.fl1=this.rt(W*s/2,H*s/2);this.fl2=this.rt(W*s/2,H*s/2);
  const z=720/Math.max(W,H,720);let a=W*z/2,b=H*z/2;for(const k of['b1','b2','b3']){this[k]=this.rt(a,b);this[k+'t']=this.rt(a,b);a/=2.6;b/=2.6;}
  this.mPts.uniforms.uPx.value=H/(2*Math.tan(this.cam.fov*Math.PI/360));this.U.uSun.value.set(.5+l.sun[0]/this.hw/2,.5+l.sun[1]/hh/2);
 }
 grade(tint,cand){const t=this.U.uTint.value;if(Math.abs(t.x-tint[0])+Math.abs(t.y-tint[1])+Math.abs(t.z-tint[2])+Math.abs(this.U.uCand.value-cand)>.003){t.set(...tint);this.U.uCand.value=cand;this.dirty=1;}}
 spark(x,y,z,vx,vy,vz,r,g,b,life,size,grav,t){const i=this.pc;this.pc=(i+1)%this.pN;const G=this.pg.attributes;G.position.array.set([x,y,z],i*3);G.v.array.set([vx,vy,vz],i*3);G.c.array.set([r,g,b],i*3);G.q.array.set([t,life,size,grav],i*4);this.pd=1;}
 shatter(x,y,col,hx,hy,ang,pw,t){const G=this.sh[this.shN++%5];const i=G.cur;G.cur=(i+1)%G.slots;const A=G.attributes;A.iPos.array.set([x,y,0],i*3);A.iCol.array.set(col,i*3);A.iHit.array.set([hx,hy,ang,pw],i*4);A.iT.array.set([t,0],i*2);for(const k of['iPos','iCol','iHit','iT'])A[k].needsUpdate=true;}
 render(){
  const r=this.r,F=(m,u,t)=>{for(const k in u)m.uniforms[k].value=u[k];this.fs(m,t);};
  if(this.pd){for(const k of['position','v','c','q'])this.pg.attributes[k].needsUpdate=true;this.pd=0;}
  if(this.dirty){for(const T of[this.bgRT,this.envRT])F(this.mMix,{a:T.src[0],b:T.src[1]},T);this.dirty=0;}
  const res=this.U.uRes.value,W=res.x,H=res.y;
  res.set(this.mk.width,this.mk.height);this.U.tMask.value=null;this.fs(this.mMask,this.mk);r.render(this.maskScene,this.cam);
  F(this.mRay,{a:this.mk.texture,k:.34},this.m2);F(this.mRay,{a:this.m2.texture,k:.42},this.m3);
  const d=this.mBlur.uniforms.d.value;const bl=(src,tmp,dst,s=1)=>{d.set(s/tmp.width,0);F(this.mBlur,{a:src.texture},tmp);d.set(0,s/dst.height);F(this.mBlur,{a:tmp.texture},dst);};
  bl(this.mk,this.fl2,this.fl1,1.6);bl(this.fl1,this.fl2,this.fl1,2.4);
  res.set(W,H);this.U.tMask.value=this.fl1.texture;
  r.setRenderTarget(this.main);r.clear();r.render(this.scene,this.cam);
  this.mBright.uniforms.d.value.set(.7/this.b1.width,.7/this.b1.height);F(this.mBright,{a:this.main.texture},this.b1);bl(this.b1,this.b1t,this.b1);bl(this.b1,this.b2t,this.b2);bl(this.b2,this.b3t,this.b3);bl(this.b3,this.b3t,this.b3,1.6);
  F(this.mFin,{a:this.main.texture,b1:this.b1.texture,b2:this.b2.texture,b3:this.b3.texture,ry:this.m3.texture},null);
 }
}
function roundBox(w,h,d,r,s){const g=new THREE.BoxGeometry(2,2,2,2*s+1,2*s+1,2*s+1);const p=g.attributes.position,n=g.attributes.normal;const H=[w/2,h/2,d/2];const map=(v,H)=>{const i=Math.round((v+1)/2*(2*s+1));return i<=s?-H+r*i/s*1:H-r*(2*s+1-i)/s;};
 for(let i=0;i<p.count;i++){const a=[map(p.getX(i),H[0]),map(p.getY(i),H[1]),map(p.getZ(i),H[2])];const q=a.map((v,k)=>Math.max(-H[k]+r,Math.min(H[k]-r,v)));let e=a.map((v,k)=>v-q[k]);let L=Math.hypot(...e);if(L<1e-6){e=[n.getX(i),n.getY(i),n.getZ(i)];L=1;p.setXYZ(i,...a);}else p.setXYZ(i,...q.map((v,k)=>v+e[k]/L*r));n.setXYZ(i,e[0]/L,e[1]/L,e[2]/L);}
 return g;}
function shardGeo(w,h,d,n){const S=[];for(let i=0;i<n;i++)S.push([(rnd()-.5)*w,(rnd()-.5)*h]);const P=[],C=[],R=[],Nn=[];
 for(let i=0;i<n;i++){let poly=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];for(let j=0;j<n;j++)if(i!=j){const mx=(S[i][0]+S[j][0])/2,my=(S[i][1]+S[j][1])/2,nx=S[j][0]-S[i][0],ny=S[j][1]-S[i][1];const f=p=>(p[0]-mx)*nx+(p[1]-my)*ny;const o=[];for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length],fa=f(a),fb=f(b);if(fa<=0)o.push(a);if(fa*fb<0){const t=fa/(fa-fb);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}poly=o;if(poly.length<3)break;}
  if(poly.length<3)continue;const layers=rnd()<.6?2:1;for(let y=0;y<layers;y++){const dd=d/layers*(.55+rnd()*.4),cz=layers==1?0:(y-.5)*d/2;let cx=0,cy=0;poly.forEach(p=>{cx+=p[0]/poly.length;cy+=p[1]/poly.length});const k1=.8+rnd()*.2,k2=.45+rnd()*.5;const jit=()=>(rnd()-.5)*.09;const A=poly.map(p=>[(p[0]-cx)*k1,(p[1]-cy)*k1,dd/2+jit()]),B=poly.map(p=>[(p[0]-cx)*k2,(p[1]-cy)*k2,-dd/2+jit()]);const rr=[rnd(),rnd(),rnd(),rnd()];
   const tri=(a,b,c)=>{for(const v of[a,b,c]){P.push(...v);C.push(cx,cy,cz);R.push(...rr);Nn.push(0,0,1);}};for(let k=1;k<A.length-1;k++){tri(A[0],A[k],A[k+1]);tri(B[0],B[k+1],B[k]);}for(let k=0;k<A.length;k++){const q=(k+1)%A.length;tri(A[k],B[k],A[q]);tri(A[q],B[k],B[q]);}}}
 const f=(a,s)=>new THREE.BufferAttribute(new Float32Array(a),s);return{position:f(P,3),normal:f(Nn,3),aC:f(C,3),aR:f(R,4)};}
let _s=12345;function rnd(){_s=(_s*1664525+1013904223)>>>0;return _s/4294967296;}
