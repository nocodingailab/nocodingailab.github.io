// 정밀 모델 불러오기와 도장·먼지·긁힘 재질
import * as THREE from 'three';
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export const MD = {}, MU = { uNoise: { value: null } };
export async function loadModels(url) {
  const D = await fetch(url).then(r => r.json()); for (const k in D) { const o = MD[k] = {}; for (const n in D[k]) { const d = D[k][n], p16 = b64(d.p, Uint16Array), p = new Float32Array(p16.length); for (let i = 0; i < p.length; i++) p[i] = p16[i] / 65535 * d.ex[i % 3] + d.lo[i % 3];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b64(d.n, Int8Array), 3, true)); g.setAttribute('aC', new THREE.BufferAttribute(b64(d.c, Uint8Array), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(b64(d.m, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(b64(d.i, d.big ? Uint32Array : Uint16Array), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); o[n] = { g, piv: new THREE.Vector3(...d.piv) }; } }
}
// 위장 무늬 [바탕, 무늬1, 무늬2], 먼지 높이, 무늬 크기
const CAMO = { tank: [[.215, .185, .115], [.075, .085, .045], [.055, .040, .026]], apc: [[.10, .115, .065], [.040, .050, .028], [.17, .145, .085]], truck: [[.13, .125, .075], [.13, .125, .075], [.10, .10, .06]], heli: [[.060, .068, .062], [.030, .036, .036], [.095, .092, .070]], gun: [[.20, .155, .095], [.20, .155, .095], [.17, .13, .08]] };
export function modelMat(kind, o = {}) {
  const c = CAMO[kind] || CAMO.gun, m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide, shadowSide: THREE.FrontSide, envMapIntensity: .95 }), u = { uB: { value: 0 }, uC0: { value: new THREE.Vector3(...c[0]) }, uC1: { value: new THREE.Vector3(...c[1]) }, uC2: { value: new THREE.Vector3(...c[2]) }, uOf: { value: o.of || new THREE.Vector3() }, uD: { value: o.dust ?? 1 }, uS: { value: o.s || 1 }, uNoise: MU.uNoise };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC,aM;varying vec4 vC2,vM;varying vec3 vL,vN0;uniform vec3 uOf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC2=aC;vM=aM;vL=position+uOf;vN0=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vC2,vM;varying vec3 vL,vN0;uniform sampler2D uNoise;uniform vec3 uC0,uC1,uC2;uniform float uB,uD,uS;float gH=0.,gW=0.,gDu=0.;
      vec3 T3(vec3 p,vec3 w){return texture2D(uNoise,p.zy).rgb*w.x+texture2D(uNoise,p.xz).rgb*w.y+texture2D(uNoise,p.xy).rgb*w.z;}`)
    .replace('#include <color_fragment>', `
      vec3 w=abs(normalize(vN0));w=pow(w,vec3(3.));w/=w.x+w.y+w.z;vec3 q=vL*uS;float fw=length(fwidth(q));float a1=1.-smoothstep(.01,.06,fw),a2=1.-smoothstep(.0015,.008,fw);
      vec3 n0=T3(q*.062+.17,w),n1=T3(q*.55,w),n2=T3(q*2.3+.4,w),n3=T3(q*9.+.2,w);vec3 bc=vC2.rgb*vC2.rgb;float pt=step(.5,vM.z);
      vec3 pc=uC0;float e1=n0.r+(n1.g-.5)*.10;pc=mix(pc,uC1,smoothstep(.505,.512,e1));float e2=n0.g+(n1.b-.5)*.10;pc=mix(pc,uC2,smoothstep(.60,.615,e2));
      bc=mix(bc,pc,pt);bc*=1.+(n1.r-.5)*.34+(n2.g-.5)*.30*a1+(n3.b-.5)*.24*a2;
      float ch=vM.w*smoothstep(.50,.66,n2.r*.6+n3.g*.4)*a1+smoothstep(.735,.77,n3.r*.5+n2.b*.5)*.8*a2;gW=ch*pt;bc=mix(bc,vec3(.16,.155,.15)*(.6+n3.g),gW*.8);
      float str=texture2D(uNoise,vec2((abs(vN0.x)>.6?q.z:q.x)*1.7,q.y*.09)).g;float vert=1.-abs(vN0.y);bc*=1.-pt*vert*smoothstep(.52,.75,str)*.24;
      float up=max(vN0.y,0.);gDu=clamp((smoothstep(1.35,.15,vL.y)*(.35+n1.g*.9)+up*.42*n1.b+smoothstep(.95,.35,vC2.a)*.35)*uD,0.,.86);bc=mix(bc,vec3(.235,.195,.145)*(.75+n2.g*.5),gDu*smoothstep(.2,.7,n1.r*.6+n2.r*.55));
      bc*=mix(.18,1.,vC2.a);vec3 sc=vec3(.017,.015,.014)*(.5+n2.r*1.1)+vec3(.10,.045,.018)*smoothstep(.56,.7,n1.g)*.65;bc=mix(bc,sc*mix(.4,1.,vC2.a),uB);diffuseColor.rgb=bc;gH=((n2.r-.5)*.5*a1+(n3.g-.5)*.7*a2)*.0016/uS-gW*.0006;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(vM.x,.40,gW)+(n2.g-.5)*.25*step(.1,vM.x)+gDu*.35*step(.1,vM.x),.03,1.);roughnessFactor=mix(roughnessFactor,.95,uB);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vM.y,.75,gW)*(1.-uB*.8)*(1.-gDu*.6);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(gH)*r1+dFdy(gH)*r2));}`)
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.25,1.,vC2.a);reflectedLight.indirectSpecular*=mix(.12,1.,vC2.a);'); };
  m.customProgramCacheKey = () => 'md'; m.userData.u = u; return m;
}
