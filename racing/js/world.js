// 월드: 바이너리 로더, 재질 셰이더, 하늘, 물, 나무, 정적 태양 그림자
import * as THREE from 'three';
export const SUN = new THREE.Vector3(-0.7602, 0.6164, -0.2055).normalize();
export const SUNCOL = new THREE.Color(1, .90, .76), SUNI = 11;
export const U = { // 모든 재질이 공유하는 유니폼
  uTime: { value: 0 }, uFarMap: { value: null }, uFarMat: { value: new THREE.Matrix4() }, uSky: { value: null },
  uAmb: { value: new THREE.Color(.3, .32, .38) }, uCube: { value: null }, uCubeOn: { value: 0 }, uEnvK: { value: 1 }, uNoise: { value: null }, uWind: { value: 1 },
  uFogD: { value: .00042 }, uLen: { value: 1 }, uDet: { value: null }, uPOM: { value: 0 }, uLM: { value: null }, uLMr: { value: new THREE.Vector4(0, 0, 1, 1) }
};
const FS_COMMON = /* glsl */`
varying vec3 vWP;
uniform highp sampler2DShadow uFarMap; uniform mat4 uFarMat; uniform float uTime,uFogD; uniform sampler2D uNoise;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h23(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float farSh(){ vec4 c=uFarMat*vec4(vWP,1.); vec3 p=c.xyz; float s=4.; if(!(p.x<.001||p.y<.001||p.x>.999||p.y>.999||p.z>1.)){ s=0.;
  p.z-=.0009; float t=1./4096.*.75; s+=texture(uFarMap,p+vec3(-t,-t,0.));s+=texture(uFarMap,p+vec3(t,-t,0.));s+=texture(uFarMap,p+vec3(-t,t,0.));s+=texture(uFarMap,p+vec3(t,t,0.)); } return s*.25; }
float sunMix(float near,vec4 sc){ vec3 q=abs(sc.xyz/sc.w*2.-1.); float e=max(q.x,q.y); float w=smoothstep(.82,.98,max(e,step(1.,q.z))); float res=near; if(w>0.)res=mix(near,min(near,farSh()),w); return res; }
vec3 skyFog(vec3 d){ float s=max(dot(d,vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})),0.); return mix(vec3(.60,.70,.84),vec3(.80,.82,.86),exp(-max(d.y,0.)*6.))*.92+vec3(1.,.82,.58)*(pow(s,6.)*.35+pow(s,40.)*.6); }
vec3 airFog(vec3 c){ vec3 v=vWP-cameraPosition; float d=length(v); float f=1.-exp(-pow(d*uFogD,1.25)); f*=mix(1.,.55,smoothstep(40.,260.,vWP.y)); return mix(c,skyFog(v/d),clamp(f,0.,1.)); }
`;
const chunk = THREE.ShaderChunk;
const LFB = chunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/, 'directLight.color *= sunMix( $1, vDirectionalShadowCoord[ i ] )*gSunK;')
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if !defined( USE_SHADOWMAP )\n directLight.color *= farSh()*gSunK;\n#endif');
/** 재질 패치. o: {bake, car, vpars, vmain, vnorm, fpars, color, rough, normal, phys, emis, end} */
export function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform float uTime,uWind;\n${o.bake ? 'attribute vec4 aTint;attribute vec3 aBake;varying vec4 vTint;varying vec3 vBake;' : ''}\nvarying vec2 vU;\n${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_UV\n#endif\nvU=uv;${o.bake ? 'vTint=vec4(aTint.rgb*1.6,aTint.a);vBake=aBake*aBake*8.6;vBake=mix(vBake,vec3(dot(vBake,vec3(.30,.45,.25))),.45);' : ''}${o.vmain || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}`);
    if (o.vnorm) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.vnorm);
    let f = s.fragmentShader;
    f = f.replace('#include <common>', `#include <common>\n${FS_COMMON}\nvarying vec2 vU;${o.bake ? 'varying vec4 vTint;' + (o.lm ? '' : 'varying vec3 vBake;') : ''}\n${o.lm ? 'vec3 vBake;uniform sampler2D uLM;uniform vec4 uLMr;' : ''}uniform vec3 uAmb;uniform samplerCube uCube;uniform float uCubeOn,uEnvK;\nvec3 wN,wT;float gSpecOcc=1.,gSunK=1.;vec3 gEm=vec3(0.);${o.fpars || ''}`)
      .replace('#include <map_fragment>', `${o.lm ? '{vec3 q=texture2D(uLM,(vWP.xz-uLMr.xy)*uLMr.zw).rgb;vBake=q*q*8.6;vBake=mix(vBake,vec3(dot(vBake,vec3(.30,.45,.25))),.45);}' : ''}\n#include <map_fragment>\n${o.bake && !o.notint ? 'diffuseColor.rgb*=vTint.rgb;' : ''}${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal || ''}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${o.phys || ''}`)
      .replace('#include <lights_fragment_begin>', LFB)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emis || ''}`);
    let maps = chunk.lights_fragment_maps;
    if (o.car) maps = maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', `{vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix);irradiance+=PI*uAmb*(uCut>1.5?.86+.14*wn.y:.62+.38*wn.y+.10*(1.-abs(wn.y)))*gAO;}`)
      .replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'radiance+=carRefl(geometryViewDir,geometryNormal,material.roughness)*gSpecOcc;')
      .replace('clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', 'clearcoatRadiance+=carRefl(geometryViewDir,geometryClearcoatNormal,material.clearcoatRoughness)*gSpecOcc;');
    else if (o.bake) maps = maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'irradiance+=vBake*PI;').replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', `radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(dot(vBake,vec3(.33))*${(o.occ || 2.4).toFixed(2)}+.03,0.,1.);`);
    else if (o.amb) maps = maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', o.amb);
    f = f.replace('#include <lights_fragment_maps>', maps).replace('#include <fog_fragment>', `${o.end || ''}\ngl_FragColor.rgb=airFog(gl_FragColor.rgb);if(!(dot(gl_FragColor.rgb,vec3(1.))<1e5))gl_FragColor.rgb=vec3(.02);`);
    if (o.car) f = f.replace('void main() {', `vec3 carRefl(vec3 V,vec3 N,float r){vec3 R=reflect(-V,N);R=inverseTransformDirection(normalize(mix(R,N,r*r)),viewMatrix);vec3 res=vec3(0.);
      if(uCubeOn>.5){vec3 q=textureLod(uCube,R,sqrt(r)*6.).rgb;q/=1.+max(q.r,max(q.g,q.b))*.07;float lq=dot(q,vec3(.3,.5,.2));q=mix(vec3(lq),q,.72);res=q*mix(.45,1.,smoothstep(-.35,.05,R.y));}
      #ifdef ENVMAP_TYPE_CUBE_UV
      else{vec3 e=textureCubeUV(envMap,R,r).rgb*uEnvK;res=mix(vec3(.10)*uEnvK,e,smoothstep(-.18,.02,R.y));}
      #endif
      return res;}\nvoid main() {`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => o.key || m.name; return m;
}
/** 한 번 받은 데이터는 브라우저에 보관 */
export const VER = 'neongp-circuit-1.2';
export async function fetchBytes(url, onp) {
  let C = null; try { C = await caches.open(VER); const h = await C.match(url); if (h) { const b = await h.arrayBuffer(); onp && onp(b.byteLength); return b; } } catch (e) { C = null; }
  const r = await fetch(url, { cache: 'no-cache' }); try { caches.delete('neongp-circuit-1.0').catch(() => { }); } catch (e) { } if (!r.ok) throw new Error(url + ' ' + r.status); const rd = r.body.getReader(), parts = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onp && onp(n); } const bl = new Blob(parts); if (C) C.put(url, new Response(bl)).catch(() => { }); return bl.arrayBuffer();
}
export const b64 = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const a = atob(s), n = a.length, o = new Uint8Array(n); for (let i = 0; i < n; i++)o[i] = a.charCodeAt(i); return o; };
export async function loadPack(url, onp) {
  const t = new TextDecoder().decode(await fetchBytes(url, onp)), bs = b64(t.slice(t.indexOf('"') + 1, t.lastIndexOf('"'))), buf = await new Response(new Blob([bs]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), D = new Uint8Array(buf, 4 + hl), S = H.sec, P = { H };
  const dec = (k, nc, st, w, T, z, f) => { if (!S[k]) return null; const [o, n] = S[k], out = new T(n * st); for (let c = 0; c < nc; c++) { const b = o + c * w * n; let a = 0; if (w === 1) for (let i = 0, j = c; i < n; i++, j += st) { a = a + D[b + i] & 255; out[j] = a; } else if (w === 2) for (let i = 0, j = c; i < n; i++, j += st) { a = a + (D[b + i] | D[b + n + i] << 8) & 65535; out[j] = a; } else for (let i = 0, j = c; i < n; i++, j += st) { const v = D[b + i] | D[b + n + i] << 8 | D[b + 2 * n + i] << 16 | D[b + 3 * n + i] << 24; a += (v >>> 1) ^ -(v & 1); out[j] = f ? a * f : a; } } return out; };
  P.p = dec('p', 3, 3, 2, Uint16Array); P.n = dec('n', 3, 4, 1, Int8Array); P.c = dec('c', 4, 4, 1, Uint8Array); P.k = dec('k', 3, 3, 1, Uint8Array); P.u = dec('u', 2, 2, 4, Float32Array, 1, 1 / 1024) || new Float32Array(S.p[1] * 2); P.i = dec('i', 1, 1, 4, Uint32Array, 1); return P;
}
export function chunkGeo(P, d) {
  const g = new THREE.BufferGeometry(), nv = d.nv;
  g.setAttribute('position', new THREE.BufferAttribute(P.p.subarray(d.p, d.p + nv * 3), 3, true)); // 65535 -> 1
  g.setAttribute('normal', new THREE.BufferAttribute(P.n.subarray(d.n, d.n + nv * 4), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(P.u.subarray(d.u, d.u + nv * 2), 2));
  g.setAttribute('aTint', new THREE.BufferAttribute(P.c.subarray(d.c, d.c + nv * 4), 4, true));
  g.setAttribute('aBake', new THREE.BufferAttribute(P.k.subarray(d.k, d.k + nv * 3), 3, true));
  const ix = P.i.subarray(d.i, d.i + d.ni); g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(ix) : ix, 1));
  const b = d.bb.map((v, i) => Math.max(1e-4, (v - d.lo[i]) / d.s)); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(...b)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
}
const TB = 'vec3 wn=inverseTransformDirection(normal,viewMatrix);vec3 wu=normalize(cross(vec3(0.,1.,0.),wn)+vec3(1e-5));';
const INTERIOR = /* glsl */`
vec3 roomCol(vec2 uv,vec2 cell,float depth,vec3 V,vec3 wn,vec3 wu,float lightAmt,float seed){
  vec2 id=floor(uv/cell);vec2 f=fract(uv/cell)*cell;vec3 rd=vec3(-dot(V,wu),-V.y,dot(V,wn));rd.z=max(rd.z,.02); // 안쪽 +z
  vec3 r=h23(id+seed);vec3 inv=1./(rd+vec3(1e-5));vec3 t=vec3((rd.x>0.?cell.x-f.x:-f.x)*inv.x,(rd.y>0.?cell.y-f.y:-f.y)*inv.y,depth*inv.z);
  float m=min(t.x,min(t.y,t.z));vec3 p=vec3(f,0.)+rd*m;vec3 c;float on=step(.45,r.x);
  vec3 wall=mix(vec3(.55,.52,.47),vec3(.42,.47,.52),r.y);
  if(m==t.y){ if(rd.y>0.){c=vec3(.6);vec2 q=abs(fract(vec2(p.x/cell.x*2.,p.z/depth*2.))-.5);c+=on*step(q.x,.10)*step(q.y,.32)*vec3(4.5,4.1,3.5);}else c=mix(vec3(.16,.12,.09),vec3(.2),r.z);}
  else if(m==t.z){c=wall;float s=step(fract(p.x*1.1+r.z),.5)*step(p.y,cell.y*(.35+.3*h11(floor(p.x*1.1+r.z)+r.x*9.)));c=mix(c,h23(vec2(floor(p.x*1.1+r.z),id.x*3.+id.y))*.45,s);}
  else c=wall*.8;
  float day=exp(-p.z*.55);return c*(day*.34+on*lightAmt*.5*exp(-p.z*.08)+.02);}
`;
export function makeMaterials(T, env) {
  const M = {}, std = (name, p, o) => { const m = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, envMap: env, ...p }); m.name = name; M[name] = patch(m, { bake: true, key: name, ...o }); return m; };
  const rep = (t, s) => { const c = t.clone(); c.repeat.set(1 / s, 1 / s); c.needsUpdate = true; return c; };
  const macro = 'vec3 nz=texture2D(uNoise,vWP.xz*.013+vWP.y*.017).rgb;vec3 nz2=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y)*.031).rgb;';
  const vert = '(1.-abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y))';
  std('conc', { map: rep(T.concrete_c, 6), normalMap: rep(T.concrete_n, 6), normalScale: new THREE.Vector2(.8, .8), roughness: .88 }, { color: macro + `diffuseColor.rgb*=.80+.42*nz.r;diffuseColor.rgb*=mix(1.,.74,smoothstep(.52,.80,nz2.b)*${vert});` });
  std('plain', { color: 0xc4c1ba, roughness: .9 }, { color: macro + `diffuseColor.rgb*=.86+.26*nz.r;diffuseColor.rgb*=mix(1.,.80,smoothstep(.50,.82,nz2.b)*${vert});` });
  std('stone', { map: rep(T.concrete_c, 9), roughness: .6 }, { color: macro + 'diffuseColor.rgb*=.9+.3*nz.g;' });
  const grass = 'float g1=texture2D(uNoise,vWP.xz*.21).g,g2=texture2D(uNoise,vWP.xz*1.7).g,g3=texture2D(uNoise,vWP.xz*vec2(.9,2.3)+.4).r;diffuseColor.rgb=mix(vec3(.040,.056,.018),vec3(.145,.128,.050),smoothstep(.25,.75,nz.r*.6+g1*.4))*(.30+.75*g1+.55*g2)*(.75+.5*g3);';
  std('ground', { roughness: .95 }, { lm: true, color: macro + grass });
  std('roof', { roughness: .95, color: 0x9a9a98 }, { color: macro + 'diffuseColor.rgb*=.7+.6*nz.r;' });
  std('metal', { roughness: .42, metalness: .55 }, { occ: 2.6 });
  std('cloth', { roughness: .95, side: THREE.DoubleSide }, {});
  std('hazard', { roughness: .6 }, { color: 'float hz=step(.5,fract((vU.x*2.+vU.y)*1.));diffuseColor.rgb=mix(vec3(.015),vec3(.75,.42,.01),hz);' });
  std('race', { map: T.race, roughness: .5 }, { emis: 'totalEmissiveRadiance+=diffuseColor.rgb*.16;' });
  std('gravel', { roughness: .96 }, { lm: true, color: macro + 'float g1=texture2D(uNoise,vWP.xz*1.3).g,g2=texture2D(uNoise,vWP.zx*3.1+.3).r,g3=texture2D(uNoise,vWP.xz*.21).b;diffuseColor.rgb=mix(vec3(.25,.20,.145),vec3(.46,.39,.30),g1*.55+g2*.45)*(.72+.42*g3);' });
  std('sand', { roughness: .97 }, { lm: true, color: macro + 'float g1=texture2D(uNoise,vWP.xz*.9).g,g3=texture2D(uNoise,vWP.xz*.11).b;float wet=smoothstep(-2.6,-4.6,vWP.y);diffuseColor.rgb=mix(vec3(.40,.34,.25),vec3(.52,.45,.34),g1)*(.78+.34*g3)*mix(1.,.45,wet);' });
  std('kerb', { roughness: .55 }, { color: 'float k1=texture2D(uNoise,vWP.xz*.6).g,k2=texture2D(uNoise,vWP.xz*.09).r;diffuseColor.rgb*=.80+.30*k1;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045),smoothstep(.52,.80,k2*.6+k1*.4)*.45);' });
  std('tyre', { roughness: .82 }, { color: 'diffuseColor.rgb*=.75+.45*texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y)*.9).g;' });
  std('tile', { roughness: .35 }, { color: 'vec2 tq=abs(fract(vWP.xz/.6)-.5);float tf=max(fwidth(vWP.x),fwidth(vWP.z))/.6;diffuseColor.rgb*=mix(1.,.72,smoothstep(.485-tf,.49,max(tq.x,tq.y))*smoothstep(.8,.1,tf));' });
  std('cont', { roughness: .55, metalness: .15 }, { color: macro + `float cf=fwidth(vU.x)*3.6;float cw=vU.x*3.6;float cs=smoothstep(.12,.30,abs(fract(cw)-.5));diffuseColor.rgb*=mix(mix(.62,1.,cs),.86,smoothstep(.25,.8,cf));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.09,.04),smoothstep(.62,.86,nz2.b)*.35*${vert});`, normal: `{${TB}float cf=fwidth(vU.x)*3.6;float q=fract(vU.x*3.6)-.5;float n1=(smoothstep(.12,.21,abs(q))-smoothstep(.21,.30,abs(q)))*sign(q)*.55*(1.-smoothstep(.15,.6,cf))*${vert};wn=normalize(wn+wu*n1);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}` });
  std('led', { color: 0xffffff, roughness: .5 }, { emis: 'totalEmissiveRadiance+=vec3(5.2,5.0,4.7);' });
  std('fence', { color: 0x8a8f94, roughness: .5, metalness: .4, transparent: true, depthWrite: false, side: THREE.DoubleSide }, { color: 'vec2 fq=vU*vec2(9.,9.);vec2 fw=fwidth(fq);vec2 fd=abs(fract(fq)-.5);vec2 fl=smoothstep(vec2(.445)-fw,vec2(.48),fd);float fa=max(fl.x,fl.y);float ff=smoothstep(.35,1.1,max(fw.x,fw.y));diffuseColor.a*=mix(fa,.20,ff)*.85;' });
  std('glassrail', { transparent: true, opacity: .22, roughness: .05, depthWrite: false, side: THREE.DoubleSide }, {});
  // ----- 노면: 아스팔트 + 넓은 얼룩 + 보수 자국
  const asp = `vec3 nz=texture2D(uNoise,vWP.xz*.011).rgb,nf=texture2D(uNoise,vWP.xz*.17).rgb,nm=texture2D(uNoise,vWP.xz*.047+.3).rgb;vec3 a2=texture2D(map,vWP.zx*.093).rgb;diffuseColor.rgb=diffuseColor.rgb*(.60+.40*a2.g*4.);float br=.78+.46*nz.r;br*=mix(1.,.86,smoothstep(.55,.72,nm.r));
     vec2 rp=mat2(.928,.372,-.372,.928)*vWP.xz;vec2 pc=vec2(floor(rp.x/13.),floor(rp.y/3.4));vec2 pf=vec2(fract(rp.x/13.)*13.,fract(rp.y/3.4)*3.4);float h=h21(pc);float pt=step(.86,h)*step(1.5,pf.x)*step(pf.x,6.+5.*h11(h*91.))*step(.3,pf.y)*step(pf.y,3.);br*=1.-.17*pt;diffuseColor.rgb*=br*vec3(1.02,1.,.97)*1.30;`;
  std('road', { map: rep(T.asphalt_c, 3.4), normalMap: rep(T.asphalt_n, 3.4), roughnessMap: rep(T.asphalt_r, 3.4), roughness: 1 }, { lm: true, occ: 1.6, color: asp, rough: 'roughnessFactor=clamp(roughnessFactor*.92-.06*nz.b,.35,1.);' });
  std('asph2', { map: rep(T.asphalt_c, 4), normalMap: rep(T.asphalt_n, 4), roughness: .92 }, { lm: true, occ: 1.6, color: asp + 'diffuseColor.rgb*=1.12;' });
  std('paint', { color: 0xa2a29c, roughness: .58, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, transparent: true, depthWrite: false }, { lm: true, color: 'float wr=texture2D(uNoise,vWP.xz*.17).g*.55+texture2D(uNoise,vWP.xz*.047+.3).r*.45;diffuseColor.a*=smoothstep(.20,.60,wr)*.95;' });
  // ----- 유리 -----
  const F0 = 'material.specularColor=mix(vec3(.10),vTint.rgb*.34,.7);material.specularF90=1.;';
  std('glass', { roughness: .045, color: 0x0b0e12 }, {
    occ: 1.7, notint: true, fpars: INTERIOR + 'float gM=0.,gSp=0.;vec3 gId;',
    color: `vec2 cz=vec2(1.5,4.);vec2 q=vU/cz;vec2 fw=max(fwidth(q),1e-4);vec2 fq=fract(q);vec2 id=floor(q);gId=h23(id+vTint.a*91.);
     vec2 mw=vec2(.035,.018);vec2 e=min(fq,1.-fq);vec2 l=clamp((mw-e)/fw+.5,0.,1.)*min(vec2(1.),mw*2./fw);gM=max(l.x,l.y);
     gSp=(1.-clamp((fq.y-.24)/fw.y+.5,0.,1.));gM=max(gM,clamp((.012-abs(fq.y-.24))/fw.y+.5,0.,1.)*min(1.,.024/fw.y));
     float far=smoothstep(.4,1.2,max(fw.x,fw.y));vec3 g=vTint.rgb*mix(.018,.05,gId.x);diffuseColor.rgb=mix(g,vTint.rgb*.10,gSp);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.21,.22),gM);`,
    rough: 'roughnessFactor=mix(.05,.35,gM);roughnessFactor=mix(roughnessFactor,.16,gSp);',
    normal: `{${TB}vec2 j=(gId.yz-.5)*.030*(1.-far)+ (texture2D(uNoise,vU*.045).rg-.5)*.030;wn=normalize(wn+wu*j.x+vec3(0.,1.,0.)*j.y);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`,
    phys: F0 + 'material.specularColor*=1.-.8*gM;',
    emis: `if(gSp<.5&&gM<.9){float far=smoothstep(.25,1.,length(fwidth(vU)));${TB}vec3 V=normalize(cameraPosition-vWP);float bl=step(gId.y,.38)*step(1.-gId.z*.75,fq.y);vec3 rc=roomCol(vU,vec2(3.,4.),5.,V,wn,wu,.30,vTint.a*77.);rc=mix(rc,vec3(.20,.20,.19)*(.8+.2*sin(fq.y*200.)*(1.-far)),bl);totalEmissiveRadiance+=mix(min(rc,vec3(1.6)),vec3(.09,.10,.11),far*.85)*vTint.rgb*.34*(1.-gM)*(1.-gSp);}`
  });
  return M;
}
export function treeMaterials(T, env) {
  const wind = `
  {
  #ifdef USE_INSTANCING
    vec3 ip=instanceMatrix[3].xyz;
  #else
    vec3 ip=vec3(0.);
  #endif
    float hh=aTint.a;float ph=ip.x*.13+ip.z*.17;float g=sin(uTime*.9+ph)+.5*sin(uTime*2.1+ph*1.7);transformed.x+=hh*hh*g*.07*uWind;transformed.z+=hh*hh*cos(uTime*1.1+ph)*.05*uWind;`;
  const leaf = new THREE.MeshStandardMaterial({ map: T.leaf, alphaTest: .42, side: THREE.DoubleSide, roughness: .62, envMap: env }); leaf.name = 'leaf';
  patch(leaf, {
    bake: true, notint: true, key: 'leaf', phys: 'material.specularColor=vec3(.012);material.specularF90=.05;', vpars: 'attribute float aBr;varying float vBr;', vmain: wind + `float fl=sin(uTime*5.3+aTint.g*40.+position.x*6.)*.022*uWind;transformed+=normal*fl;vBr=aBr;}`, fpars: 'varying float vBr;',
    color: `vec3 tc=diffuseColor.rgb;float ao=vTint.r/1.0;diffuseColor.rgb=tc*mix(vec3(.80,.86,.86),vec3(1.12,.98,.66),fract(vTint.g*3.7))*1.02*mix(.45,1.,clamp(ao,0.,1.));{float dd=length(fwidth(vU))*512.;diffuseColor.a*=1.+clamp(log2(max(dd,1.)),0.,4.)*.11;}`,
    normal: 'normal=normalize(vNormal);', // 양면 동일 노멀
    amb: 'irradiance+=PI*vec3(.44,.50,.60)*(.55+.45*inverseTransformDirection(geometryNormal,viewMatrix).y)*clamp(vTint.r,0.,1.)*vBr;{float tl=pow(max(dot(-geometryViewDir,directionalLights[0].direction),0.),3.);}'
  });
  leaf.onBeforeCompile = (o => s => {
    o(s); s.fragmentShader = s.fragmentShader.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'NOPE');
    s.fragmentShader = s.fragmentShader.replace('irradiance+=vBake*PI;', `irradiance+=PI*vec3(.44,.50,.60)*(.60+.40*inverseTransformDirection(geometryNormal,viewMatrix).y)*clamp(vTint.r,0.,1.)*vBr;
     {float sh=farSh();float bk=.5+.5*dot(-geometryNormal,directionalLights[0].direction);reflectedLight.directDiffuse+=directionalLights[0].color*sh*bk*bk*clamp(vTint.r,0.,1.)*material.diffuseColor*vec3(1.05,1.18,.42)*.10;}`).replace(/radiance\+=getIBLRadiance\([^;]*;/, 'radiance+=vec3(.30,.34,.40)*vBr*.5;');
  })(leaf.onBeforeCompile);
  const bark = new THREE.MeshStandardMaterial({ color: 0x6b5a4a, roughness: .95 }); bark.name = 'bark'; bark.envMap = env;
  patch(bark, { bake: true, notint: true, key: 'bark', vpars: 'attribute float aBr;varying float vBr;', vmain: wind + 'vBr=aBr;}', fpars: 'varying float vBr;', color: 'float bn=texture2D(uNoise,vU*vec2(1.,.6)).b;diffuseColor.rgb*=(.55+.8*bn)*mix(.5,1.,vTint.r);' });
  bark.onBeforeCompile = (o => s => { o(s); s.fragmentShader = s.fragmentShader.replace('irradiance+=vBake*PI;', 'irradiance+=PI*vec3(.36,.40,.46)*vBr*clamp(vTint.r,0.,1.);'); })(bark.onBeforeCompile);
  return { leaf, bark };
}
/** 나무 1.1만 그루: 거리 3단계 + 시야 선별 */
export class Trees {
  constructor(scene, P, mats, list) {
    this.list = list; this.g = []; const get = n => chunkGeoFlat(P, P.H.chunks.find(c => c.name === n)); const CAP = [260, 900, 3600, 1600];
    for (let k = 0; k < 3; k++) this.g.push([['leaf', mats.leaf], ['leafL', mats.leaf], ['leafF', mats.leaf], ['bark', mats.bark]].map(([n, m], j) => { const g = get(n + k), N = CAP[j]; g.setAttribute('aBr', new THREE.InstancedBufferAttribute(new Float32Array(N), 1)); const im = new THREE.InstancedMesh(g, m, N); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.userData.cap = N; scene.add(im); return im; }));
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); this.m = list.map(t => new THREE.Matrix4().compose(new THREE.Vector3(t[0], t[1], t[2]), q.setFromAxisAngle(up, t[3]), new THREE.Vector3(t[4], t[4], t[4]))); this.last = new THREE.Vector4(1e9, 0, 0, 0);
    this.cell = new Map(); list.forEach((t, i) => { const c = Math.floor(t[0] / 60) * 1000 + Math.floor(t[2] / 60); this.cell.has(c) || this.cell.set(c, []); this.cell.get(c).push(i); });
  }
  update(p, yaw, near, far, all = 0, rear = 0) {
    const L = this.last; if (!all && (p.x - L.x) ** 2 + (p.z - L.z) ** 2 < 25 && Math.abs(Math.sin((yaw - L.w) / 2)) < .05) return; L.set(p.x, 0, p.z, yaw); const n = this.g.map(() => [0, 0, 0, 0]), fx = Math.sin(yaw), fz = -Math.cos(yaw), R = all || far, a0 = Math.floor((p.x - R) / 60), a1 = Math.floor((p.x + R) / 60), b0 = Math.floor((p.z - R) / 60), b1 = Math.floor((p.z + R) / 60);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const c = this.cell.get(a * 1000 + b); if (!c) continue; for (const i of c) { const t = this.list[i], dx = t[0] - p.x, dz = t[2] - p.z, d = Math.hypot(dx, dz), f = dx * fx + dz * fz; if (d > R || !all && f < (rear ? -110 : -28)) continue; if (!all && d > 60 && (rear && f < 0 ? -f : f) < d * .42) continue; const k = t[5], G = this.g[k], put = j => { const q = n[k][j]; if (q >= G[j].userData.cap) return; G[j].setMatrixAt(q, this.m[i]); G[j].geometry.attributes.aBr.array[q] = t[6]; n[k][j]++; }; put(all || rear && f < -8 ? 2 : d < near ? 0 : d < near * 2.6 ? 1 : 2); if (d < (rear && f < 0 ? 40 : 130)) put(3); } }
    this.g.forEach((G, k) => G.forEach((im, j) => { im.count = n[k][j]; im.instanceMatrix.needsUpdate = true; im.geometry.attributes.aBr.needsUpdate = true; }));
  }
}
export function chunkGeoFlat(P, d) { // 실좌표 float 버전
  const g = chunkGeo(P, d), a = new Float32Array(d.nv * 3), p = P.p; for (let i = 0; i < d.nv * 3; i++)a[i] = p[d.p + i] / 65535 * d.s + d.lo[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
export function makeSky(T) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: T.sky } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform sampler2D t;void main(){vec3 n=normalize(d);float el=asin(clamp(n.y,-1.,1.))/1.5707963;float a=atan(n.x,-n.z)/6.2831853;vec2 uv=vec2(a+.5,max(el,.0025));
    vec2 dx=vec2(dFdx(a),dFdx(el)),dy=vec2(dFdy(a),dFdy(el));if(abs(dx.x)>.5)dx.x-=sign(dx.x);if(abs(dy.x)>.5)dy.x-=sign(dy.x);
    vec3 c=textureGrad(t,uv,dx,dy).rgb;c=c*c*4.;float s=max(dot(n,vec3(${SUN.toArray().map(v => v.toFixed(5)).join(',')})),0.);c+=vec3(1.,.9,.74)*(pow(s,9000.)*60.+pow(s,600.)*1.6);
    vec3 fog=mix(vec3(.60,.70,.84),vec3(.80,.82,.86),1.)*.92+vec3(1.,.82,.58)*(pow(s,6.)*.35+pow(s,40.)*.6);c=mix(fog,c,smoothstep(-.005,.075,n.y));
    gl_FragColor=vec4(c,1.);}`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m); s.frustumCulled = false; s.renderOrder = 10; s.name = 'sky'; return s;
}
export function makeWater(T) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, n: { value: T.water_n }, sky: { value: T.sky } }, vertexShader: 'varying vec3 vWP;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D n,sky;${FS_COMMON}
    vec3 skyc(vec3 r){float el=asin(clamp(r.y,0.,1.))/1.5707963;float a=atan(r.x,-r.z)/6.2831853;vec3 c=textureLod(sky,vec2(a+.5,max(el,.03)),3.).rgb;return c*c*4.;}
    float city(vec3 r){float a=atan(r.x,-r.z)*46.;float i=floor(a);float h=0.;for(int k=0;k<3;k++){float j=i+float(k)-1.;float w=.45+.5*h11(j+7.);h=max(h,step(abs(a-j-.5),w)*(.018+.085*pow(h11(j*1.7+3.),2.5)));}return smoothstep(h+.006,h-.006,r.y);}
    void main(){vec3 V=cameraPosition-vWP;float D=length(V);V/=D;vec2 p=vWP.xz;
    vec3 a=texture2D(n,p*.021+uTime*vec2(.006,.010)).xyz*2.-1.,b=texture2D(n,p.yx*.057-uTime*vec2(.013,.007)).xyz*2.-1.,c=texture2D(n,p*.19+uTime*vec2(-.021,.03)).xyz*2.-1.;
    float k=1./(1.+D*.006);vec3 N=normalize(vec3((a.xy*.55+b.xy*.5+c.xy*.42*k)*(.16+.20*k),1.).xzy);
    float f=.02+.98*pow(1.-max(dot(N,V),0.),5.);f=mix(f,min(f,.72),.6);vec3 R=reflect(-V,N);R.y=abs(R.y);
    vec3 sk=skyc(R);float bd=city(normalize(vec3(R.x,max(R.y,0.),R.z)));sk=mix(sk,vec3(.20,.24,.29),bd*.8);sk*=vec3(.74,.84,.92);
    vec3 deep=vec3(.012,.046,.058)+vec3(.02,.05,.045)*max(a.x+b.y,0.);vec3 col=mix(deep,sk,f);
    vec3 S=vec3(${SUN.toArray().map(v => v.toFixed(5)).join(',')});vec3 H=normalize(S+V);float sp=pow(max(dot(N,H),0.),420.)*18.;col+=vec3(1.,.88,.7)*sp;
    gl_FragColor=vec4(airFog(col),1.);}`
  });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), m); w.rotation.x = -Math.PI / 2; w.position.set(0, -4.75, 0); return w;
}
export function makeHills() { // 원경 산 능선 3겹
  const g = new THREE.Group(), N = 360, fb = (a, s) => { let v = 0, m = 1, f = 1; for (let i = 0; i < 6; i++) { v += m * Math.sin(a * 3 * f + s * 1.7 * f + Math.sin(a * 5 * f + s) * 1.3); m *= .52; f *= 1.93; } return v * .5; };
  [[2300, 150, 1, .22], [3300, 330, 7, .44], [4600, 560, 13, .66]].forEach(([r, h, s, f]) => {
    const p = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, y = Math.max(20, h * (.45 + .55 * fb(a, s))) * (.55 + .45 * Math.sin(a * 2 + s) ** 2); const j = 1 + .0; p.push(Math.sin(a) * r, -30, -Math.cos(a) * r, Math.sin(a) * r * j, y, -Math.cos(a) * r * j); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex(ix);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, k: { value: f } }, vertexShader: 'varying vec3 vWP;void main(){vWP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: FS_COMMON + 'uniform float k;void main(){vec3 v=normalize(vWP-cameraPosition);float n=texture2D(uNoise,vec2(atan(vWP.x,vWP.z)*3.,vWP.y*.0016)).b*.5+texture2D(uNoise,vec2(atan(vWP.x,vWP.z)*11.,vWP.y*.006)).r*.5;vec3 c=mix(vec3(.045,.075,.06),vec3(.17,.20,.15),smoothstep(.3,.7,n));gl_FragColor=vec4(mix(c,skyFog(vec3(v.x,.02,v.z)),clamp(k+.22*exp(-vWP.y*.006),0.,.95)),1.);}' });
    const o = new THREE.Mesh(b, m); o.frustumCulled = false; g.add(o);
  }); return g;
}
/** 넓은 태양 그림자: 플레이어 주변 840m를 이동할 때마다 다시 그림 */
export class FarShadow {
  constructor(r, scene, leaf, size) { this.r = r; this.s = scene; this.E = 420; const E = this.E; this.cam = new THREE.OrthographicCamera(-E, E, E, -E, 10, 1700); const rt = this.rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true }); rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.LinearFilter; this.dm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); this.lm = new THREE.MeshBasicMaterial({ map: leaf.map, alphaTest: .4, side: THREE.DoubleSide, colorWrite: false }); this.p = new THREE.Vector3(1e9, 0, 0); U.uFarMap.value = rt.depthTexture; }
  update(x, z, trees, yaw, fx = 0, fz = 0) {
    const cx = x + fx * 170, cz = z + fz * 170; if (Math.hypot(cx - this.p.x, cz - this.p.z) < 120) return false; this.p.set(cx, 0, cz); const c = this.cam, r = this.r, s = this.s; c.position.copy(this.p).addScaledVector(SUN, 900); c.up.set(0, 0, -1); c.lookAt(this.p); c.updateMatrixWorld(); c.updateProjectionMatrix(); trees.update(this.p, 0, 0, 0, this.E * 1.2); trees.last.x = 1e9;
    const V = [], ac = r.autoClear, se = r.shadowMap.enabled; r.setRenderTarget(this.rt); r.autoClear = true; r.clear(); r.autoClear = false; r.shadowMap.autoUpdate = false; const ne = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; const pass = (f, m) => { s.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) { V.push([o, o.visible]); o.visible = !!f(o); } }); s.overrideMaterial = m; r.render(s, c); s.overrideMaterial = null; V.forEach(([o, v]) => o.visible = v); V.length = 0; }; const L = o => o.material.name === 'leaf'; pass(o => o.castShadow && !L(o) && !o.userData.dyn && (o.visible || o.userData.st), this.dm); pass(o => L(o), this.lm); r.setRenderTarget(null); r.autoClear = ac; r.shadowMap.needsUpdate = ne; U.uFarMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); return true;
  }
}
