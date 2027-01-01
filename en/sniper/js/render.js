// 하늘, 태양, 이중 그림자(도시 전체 고정 + 주변 정밀), 후처리(SSAO·블룸·톤매핑·FXAA)
import * as THREE from 'three';
export const SUN = new THREE.Vector3(-.34, .66, .67).normalize();
const FOG = new THREE.Color(.60, .66, .72);
{ // 두 그림자를 겹쳐 쓰도록 조명 청크 수정
  const C = THREE.ShaderChunk, s = C.lights_fragment_begin, a = s.indexOf('#pragma unroll_loop_start', s.indexOf('DirectionalLight directionalLight;')), e = s.indexOf('#pragma unroll_loop_end', a) + '#pragma unroll_loop_end'.length;
  C.lights_fragment_begin = s.slice(0, a) + `
	directionalLight = directionalLights[ 0 ];
	getDirectionalLightInfo( directionalLight, directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
	if(receiveShadow){float sA=getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
	float sB=getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
	directLight.color*=min(sA,sB);}
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
` + s.slice(e);
  C.fog_fragment = `#ifdef USE_FOG
	float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*.55-fogDensity*vFogDepth*.42);
	gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*mix(vec3(.80,.92,1.10),vec3(1.06,1.02,.96),smoothstep(0.,.9,fogFactor)),fogFactor);
#endif`;
}
const SKY = `varying vec3 d;uniform sampler2D n;uniform vec3 sun;uniform float t,pm;
 float N(vec2 p){return texture2D(n,p).r*.55+texture2D(n,p*2.7+.3).g*.28+texture2D(n,p*7.1+.7).b*.17;}
 void main(){vec3 v=normalize(d);float h=max(v.y,0.),s=max(dot(v,sun),0.);
 vec3 c=mix(vec3(.66,.72,.78),vec3(.20,.38,.70),pow(h,.48));c=mix(c,vec3(.95,.74,.50),pow(s,5.)*.42*(1.-h));c+=vec3(1.,.80,.55)*(pow(s,40.)*.28+pow(s,420.)*1.3);
 if(v.y>.015){vec2 p=v.xz/(v.y+.16);float a=N(p*.032+t*.00012),b=N(p*.032+sun.xz*.012+t*.00012),k=smoothstep(.50,.72,a);float ci=smoothstep(.45,.8,N(p*vec2(.012,.05)+.4))*.22;float li=clamp(.62+(a-b)*4.,.25,1.3);vec3 cl=mix(vec3(.46,.50,.58),vec3(1.25,1.12,.96),li);c=mix(c,cl,max(k*.86,ci)*smoothstep(.015,.16,v.y));}
 c+=vec3(1.,.86,.62)*smoothstep(.99965,.9998,s)*60.*(1.-pm);
 c=mix(vec3(.60,.655,.72)*1.02,c,smoothstep(-.01,.10,v.y));if(pm>.5&&v.y<0.)c=mix(vec3(.45,.46,.46),vec3(.20,.20,.195),smoothstep(0.,-.25,v.y));
 gl_FragColor=vec4(c,1.);}`;
export function makeWorldLight(r, scene, noise, q) {
  const u = { n: { value: noise }, sun: { value: SUN }, t: { value: 0 }, pm: { value: 0 } }, sm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: SKY });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), sm); sky.frustumCulled = false; sky.renderOrder = 5;
  const es = new THREE.Scene(); u.pm.value = 1; const s2 = sky.clone(); es.add(s2); const g = new THREE.PMREMGenerator(r), rt = g.fromScene(es, 0, .1, 100); scene.environment = rt.texture; scene.environmentIntensity = 1.15; u.pm.value = 0; scene.add(sky); scene.fog = new THREE.FogExp2(FOG, .0007);
  const col = new THREE.Color(1, .855, .66), L = new THREE.DirectionalLight(col, 6.2), S = new THREE.DirectionalLight(0, .0001); for (const l of [L, S]) { l.castShadow = true; scene.add(l, l.target); }
  L.shadow.mapSize.set(q > 1 ? 4096 : 2048, q > 1 ? 4096 : 2048); L.shadow.bias = -.0002; L.shadow.normalBias = .035; Object.assign(L.shadow.camera, { near: 1, far: 420 });
  S.shadow.mapSize.set(q > 1 ? 8192 : 4096, q > 1 ? 8192 : 4096); S.shadow.bias = -.0006; S.shadow.normalBias = .25; S.position.copy(SUN).multiplyScalar(900); Object.assign(S.shadow.camera, { left: -470, right: 470, top: 420, bottom: -420, near: 200, far: 1600 }); S.shadow.camera.updateProjectionMatrix(); S.shadow.autoUpdate = false; S.shadow.needsUpdate = true;
  let ex = 0; const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN).normalize(), up = new THREE.Vector3().crossVectors(SUN, right);
  const rc = new THREE.Vector3(1e9, 0, 0); return { u, L, S, sky, region(p, d = 170) { if (Math.hypot(p.x - rc.x, p.z - rc.z) < d) return; rc.copy(p); const tx = 940 / S.shadow.mapSize.x, a = Math.round(p.dot(right) / tx) * tx, b = Math.round(p.dot(up) / tx) * tx; S.target.position.copy(right).multiplyScalar(a).addScaledVector(up, b); S.position.copy(S.target.position).addScaledVector(SUN, 900); S.target.updateMatrixWorld(); S.shadow.needsUpdate = true; }, focus(p, e) { if (e !== ex) { ex = e; Object.assign(L.shadow.camera, { left: -e, right: e, top: e, bottom: -e }); L.shadow.camera.updateProjectionMatrix(); L.shadow.normalBias = .018 + e * .0006; } const tx = 2 * e / L.shadow.mapSize.x, a = Math.round(p.dot(right) / tx) * tx, b = Math.round(p.dot(up) / tx) * tx, c = p.dot(SUN); L.target.position.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(SUN, c); L.position.copy(L.target.position).addScaledVector(SUN, 210); } };
}
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (fs, un) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false }), V2 = () => ({ value: new THREE.Vector2() }), N0 = () => ({ value: null });
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q);
    this.ao = pass(`uniform sampler2D d;uniform mat4 ip;uniform vec2 px;uniform float R,pj;
      vec3 P(vec2 u){float z=texture2D(d,u).r;vec4 p=ip*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
      void main(){float z=texture2D(d,v).r;if(z>.99999){gl_FragColor=vec4(1.);return;}vec3 p=P(v);vec3 a=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(px.x,0.)),c=P(v+vec2(0.,px.y))-p,e=p-P(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
      vec2 jc=mod(floor(gl_FragCoord.xy),4.);float j=mod(jc.x*5.+jc.y*9.+jc.x*jc.y*3.,16.)/16.*6.283,rs=clamp(R*pj/-p.z,3.*px.y,.12),o=0.;for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,an=j+float(i)*2.399;vec2 u=v+vec2(cos(an)*px.x/px.y,sin(an))*rs*f;vec3 q=P(u)-p;float l=length(q);o+=max(0.,dot(n,q/max(l,1e-4))-.12)*smoothstep(R*1.6,R*.3,l);}
      o=1.-clamp(o/12.*2.6,0.,1.);gl_FragColor=vec4(o,-p.z/500.,0.,1.);}`, { d: N0(), ip: { value: new THREE.Matrix4() }, px: V2(), R: { value: .9 }, pj: { value: 1 } });
    this.ap = pass(`uniform sampler2D c,o;uniform vec2 px;uniform float k;void main(){vec4 x=texture2D(c,v);if(k>0.){vec2 m=texture2D(o,v).rg;float s=m.r*2.,w=2.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=texture2D(o,v+(vec2(i,j)+.5)*px).rg;float g=exp(-abs(q.g-m.g)/(m.g*.02+1e-4));s+=q.r*g;w+=g;}x.rgb*=mix(1.,s/w,k);}gl_FragColor=x;}`, { c: N0(), o: N0(), px: V2(), k: { value: .85 } });
    this.dn = pass(`uniform sampler2D c;uniform vec2 px;uniform float f;void main(){vec3 s=vec3(0.);float w=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 q=min(texture2D(c,v+vec2(x,y)*px*1.4).rgb,vec3(40.));float g=(2.-abs(float(x)))*(2.-abs(float(y)));if(f>.5){g/=1.+max(q.r,max(q.g,q.b));}s+=q*g;w+=g;}s/=w;if(f>.5){float l=max(s.r,max(s.g,s.b));s*=smoothstep(1.3,4.,l);}gl_FragColor=vec4(s,1.);}`, { c: N0(), px: V2(), f: { value: 0 } });
    this.up = pass(`uniform sampler2D c;uniform vec2 px;void main(){vec3 s=texture2D(c,v).rgb*4.;s+=2.*(texture2D(c,v+vec2(px.x,0.)).rgb+texture2D(c,v-vec2(px.x,0.)).rgb+texture2D(c,v+vec2(0.,px.y)).rgb+texture2D(c,v-vec2(0.,px.y)).rgb);s+=texture2D(c,v+px).rgb+texture2D(c,v-px).rgb+texture2D(c,v+vec2(px.x,-px.y)).rgb+texture2D(c,v+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(s/16.,1.);}`, { c: N0(), px: V2() }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = pass(`uniform sampler2D c,b;uniform vec2 px;uniform float ex,bl,vg,ca,t,hurt,sat;
      vec3 agx(vec3 x){const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);x=I*max(x,1e-6);x=clamp((log2(x)+12.47393)/16.5,0.,1.);vec3 a=x*x,q=a*a;x=15.5*q*a-40.14*q*x+31.96*q-6.868*a*x+.4298*a+.1191*x-.00232;
        float l=dot(x,vec3(.2126,.7152,.0722));x=pow(max(x,0.),vec3(1.22));l=dot(x,vec3(.2126,.7152,.0722));x=l+(x-l)*1.28*sat;
        const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(O*x,0.,1.);}
      void main(){vec2 e=v-.5,o=e*dot(e,e)*ca;vec3 x=vec3(texture2D(c,v+o).r,texture2D(c,v).g,texture2D(c,v-o).b);vec3 m=(texture2D(c,v+vec2(px.x,0.)).rgb+texture2D(c,v-vec2(px.x,0.)).rgb+texture2D(c,v+vec2(0.,px.y)).rgb+texture2D(c,v-vec2(0.,px.y)).rgb)*.25;float l=dot(x,vec3(.3)),lm=dot(m,vec3(.3));x*=clamp(1.+.5*(l-lm)/(max(l,lm)+.08),.75,1.3);
      x+=texture2D(b,v).rgb*bl;x*=1.-vg*smoothstep(.12,.62,dot(e,e)*1.35);x=agx(x*ex);x=mix(x,x*x*(3.-2.*x),.22);x*=mix(vec3(.97,1.,1.05),vec3(1.03,1.,.965),smoothstep(.15,.75,x.g));
      x=mix(x,vec3(.35,.0,.0),hurt*smoothstep(.10,.5,dot(e,e)*1.4));x+=(fract(52.98*fract(dot(gl_FragCoord.xy+t*61.,vec2(.0671,.00583))))-.5)*.014;gl_FragColor=vec4(x,1.);}`, { c: N0(), b: N0(), px: V2(), ex: { value: 1.2 }, bl: { value: .05 }, vg: { value: .3 }, ca: { value: .008 }, t: { value: 0 }, hurt: { value: 0 }, sat: { value: 1 } });
    this.aa = pass(`uniform sampler2D c;uniform vec2 px;float L(vec3 a){return dot(a,vec3(.299,.587,.114));}void main(){vec3 m=texture2D(c,v).rgb;float a=L(texture2D(c,v+vec2(-px.x,-px.y)).rgb),b=L(texture2D(c,v+vec2(px.x,-px.y)).rgb),d=L(texture2D(c,v+vec2(-px.x,px.y)).rgb),e=L(texture2D(c,v+px).rgb),l=L(m);float lo=min(l,min(min(a,b),min(d,e))),hi=max(l,max(max(a,b),max(d,e)));if(hi-lo<max(.05,hi*.11)){gl_FragColor=vec4(m,1.);return;}vec2 g=vec2(-((a+b)-(d+e)),((a+d)-(b+e)));float r=max((a+b+d+e)*.03,.0078);float q=1./(min(abs(g.x),abs(g.y))+r);g=clamp(g*q,-8.,8.)*px;vec3 A=.5*(texture2D(c,v+g*(-.16667)).rgb+texture2D(c,v+g*.16667).rgb),B=A*.5+.25*(texture2D(c,v-g*.5).rgb+texture2D(c,v+g*.5).rgb);float lb=L(B);gl_FragColor=vec4(lb<lo||lb>hi?A:B,1.);}`, { c: N0(), px: V2() });
  }
  size(w, h, samples) { this.all?.forEach(x => x.dispose()); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.w = w; this.h = h; this.a = new THREE.WebGLRenderTarget(w, h, { ...o, samples, depthBuffer: true }); this.a.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.o = new THREE.WebGLRenderTarget(w >> 1, h >> 1, o); this.b = new THREE.WebGLRenderTarget(w, h, o); this.l = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); this.m = []; let x = w, y = h; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.m.push(new THREE.WebGLRenderTarget(x, y, o)); } this.all = [this.a, this.a.depthTexture, this.o, this.b, this.l, ...this.m]; }
  go(mat, rt) { this.q.material = mat; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); }
  render(scene, cam, o) {
    const r = this.r, w = this.w, h = this.h; r.setRenderTarget(this.a); r.autoClear = true; r.render(scene, cam); const sh = r.shadowMap.enabled; r.autoClear = false; let u;
    if (o.ao) { u = this.ao.uniforms; u.d.value = this.a.depthTexture; u.ip.value.copy(cam.projectionMatrixInverse); u.px.value.set(1 / w, 1 / h); u.pj.value = cam.projectionMatrix.elements[5] * .5; this.go(this.ao, this.o); }
    u = this.ap.uniforms; u.c.value = this.a.texture; u.o.value = this.o.texture; u.px.value.set(2 / w, 2 / h); u.k.value = o.ao ? .8 : 0; this.go(this.ap, this.b);
    let s = this.b; this.m.forEach((m, i) => { u = this.dn.uniforms; u.c.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); u.f.value = i ? 0 : 1; this.go(this.dn, m); s = m; }); for (let i = this.m.length - 1; i > 0; i--) { u = this.up.uniforms; u.c.value = this.m[i].texture; u.px.value.set(1 / this.m[i].width, 1 / this.m[i].height); this.go(this.up, this.m[i - 1]); }
    u = this.fin.uniforms; u.c.value = this.b.texture; u.b.value = this.m[0].texture; u.px.value.set(1 / w, 1 / h); u.t.value = o.t % 10; u.ca.value = o.ca ?? .006; u.hurt.value = o.hurt || 0; u.sat.value = o.sat ?? 1; u.ex.value = o.ex ?? 1.2; this.go(this.fin, this.l); u = this.aa.uniforms; u.c.value = this.l.texture; u.px.value.set(1 / w, 1 / h); if (o.view) { r.setRenderTarget(null); r.setViewport(...o.view); } this.go(this.aa, null); if (o.view) r.setViewport(0, 0, r.domElement.width, r.domElement.height); r.autoClear = true;
  }
}
