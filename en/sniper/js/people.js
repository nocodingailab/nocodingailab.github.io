// 인물: 스키닝, 동작 재생, 손 자세 덧씌우기, 상처 표시, 래그돌
import * as THREE from 'three';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const b64 = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export const LIB = { chars: {}, anim: {}, bones: [], par: [], bi: {} };
export const G = { uTime: { value: 0 }, uNoise: { value: null } };
export async function loadPeople(url, loadTex, onChar) {
  const [C, A] = await Promise.all([fetch(url + 'chars.json').then(r => r.json()), fetch(url + 'anim.json').then(r => r.json())]);
  LIB.bones = C.bones; LIB.par = C.par; C.bones.forEach((b, i) => LIB.bi[b] = i);
  for (const k in A) { const a = A[k]; a.q = b64(a.q, Int16Array); LIB.anim[k] = a; }
  const names = Object.keys(C.c);
  await Promise.all(names.map(async n => {
    const mkg = c => { const p16 = b64(c.pos, Uint16Array), pos = new Float32Array(c.n * 3);
    for (let i = 0; i < c.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p16[i * 3 + k] / 65535 * c.ex[k] + c.lo[k];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b64(c.nor, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(b64(c.uv, Uint16Array), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(b64(c.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b64(c.sw, Uint8Array), 4, true)); g.setAttribute('aPart', new THREE.BufferAttribute(b64(c.pt, Uint8Array), 1)); g.setIndex(new THREE.BufferAttribute(b64(c.ix, Uint16Array), 1));
    g.boundingSphere = new THREE.Sphere(new V3(0, .8, 0), 2.4); return g; }; const c = C.c[n], g = mkg(c), gl = mkg(c.lod);
    const [map, nm] = await Promise.all([loadTex(`tex/${n}.webp`, true), loadTex(`tex/${n}_n.webp`, false)]);
    LIB.chars[n] = { name: n, g, gl, map, nm, H: c.heads.map(h => new V3(...h)), T: c.tails.map(h => new V3(...h)), h: c.h, female: n[1] === 'f' }; onChar && onChar(); const K = LIB.chars[n]; K.gv = vest(K);
  }));
}
// 옷 표면을 부풀려 만든 몸에 맞는 방탄조끼
function vest(C) { const g = C.g, P = g.attributes.position.array, N = g.attributes.normal.array, W = g.attributes.aPart.array, I = g.index.array, y0 = C.H[LIB.bi.spine_01].y + .015, y1 = C.H[LIB.bi.neck_01].y - .035, xs = Math.abs(C.H[LIB.bi.upperarm_l].x) - .012, map = new Map(), idx = [], src = [], ok = v => { const x = P[v * 3], y = P[v * 3 + 1]; return (W[v] === 1 || W[v] === 0) && y > y0 && y < y1 && Math.abs(x) < xs - Math.max(0, y - (y1 - .10)) * .25; }; for (let i = 0; i < I.length; i += 3) { if (!ok(I[i]) || !ok(I[i + 1]) || !ok(I[i + 2])) continue; for (let k = 0; k < 3; k++) { const v = I[i + k]; if (!map.has(v)) { map.set(v, src.length); src.push(v); } idx.push(map.get(v)); } }
  const n = src.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), G2 = new THREE.BufferGeometry(); let fz = -9, bz = 9; src.forEach((v, i) => { const t = 1 - Math.min(1, Math.max(0, (P[v * 3 + 1] - y0) / .02)); for (let k = 0; k < 3; k++) { nor[i * 3 + k] = N[v * 3 + k] / 127; pos[i * 3 + k] = P[v * 3 + k] + nor[i * 3 + k] * (.024 - t * .012); } if (Math.abs(pos[i * 3]) < .06) { fz = Math.max(fz, pos[i * 3 + 2]); bz = Math.min(bz, pos[i * 3 + 2]); } }); C.fz = fz; C.bz = bz;
  const cp = (a, s, T) => { const o = new T(n * s); src.forEach((v, i) => { for (let k = 0; k < s; k++) o[i * s + k] = a[v * s + k]; }); return o; }; G2.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G2.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G2.setAttribute('uv', new THREE.BufferAttribute(cp(g.attributes.uv.array, 2, Uint16Array), 2, true)); G2.setAttribute('skinIndex', new THREE.BufferAttribute(cp(g.attributes.skinIndex.array, 4, Uint8Array), 4)); G2.setAttribute('skinWeight', new THREE.BufferAttribute(cp(g.attributes.skinWeight.array, 4, Uint8Array), 4, true)); G2.setAttribute('aPart', new THREE.BufferAttribute(new Uint8Array(n).fill(8), 1)); G2.setIndex(idx); G2.boundingSphere = g.boundingSphere; return G2; }
function material(C, tint) {
  const m = new THREE.MeshStandardMaterial({ map: C.map, normalMap: C.nm, roughness: 1, metalness: 0, alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: true, shadowSide: THREE.FrontSide, envMapIntensity: .9 });
  const u = { uW: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -9, 0, 0)) }, uT1: { value: new THREE.Vector4(...(tint?.[0] || [0, 0, 0]), tint?.[0] ? 1 : 0) }, uT2: { value: new THREE.Vector4(...(tint?.[1] || [0, 0, 0]), tint?.[1] ? 1 : 0) }, uNoise: G.uNoise, uMk: { value: new THREE.Vector4(0, 0, 0, 0) }, uGy: { value: new THREE.Vector4(C.H[LIB.bi.neck_01].y - .03, C.H[LIB.bi.head].y + .036, C.H[LIB.bi.head].z + .055, Math.abs(C.H[LIB.bi.hand_l].x) - .012) }, uVs: { value: new THREE.Vector3(.055, .06, .035) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart;uniform vec4 uMk,uGy;varying float vPart;varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart=aPart;vRest=position;if(uMk.a>0.&&aPart<.5){float ey=smoothstep(.034,.022,abs(position.y-uGy.y))*step(uGy.z-.03,position.z);transformed+=normal*(position.y>uGy.x?.0075*(1.-ey):abs(position.x)>uGy.w?.0028:0.);}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vPart;varying vec3 vRest;uniform vec4 uW[6];uniform vec4 uT1,uT2,uMk,uGy;uniform vec3 uVs;float gC=0.;uniform sampler2D uNoise;float gBl=0.,gP=0.,gH=0.;float nT(vec3 p,vec3 w){return texture2D(uNoise,p.zy).g*w.x+texture2D(uNoise,p.xz).r*w.y+texture2D(uNoise,p.xy).b*w.z;}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      gP=floor(vPart+.5);if(gP!=3.)diffuseColor.a=1.;
      if(uMk.a>0.){if(gP==4.)diffuseColor.rgb*=.16;if(gP==3.)discard;if(gP==0.){float ey=smoothstep(.021,.017,abs(vRest.y-uGy.y))*smoothstep(uGy.z-.012,uGy.z,vRest.z);if(vRest.y>uGy.x&&ey<.5||abs(vRest.x)>uGy.w){gC=1.;gP=1.;}}}
      float lm=dot(diffuseColor.rgb,vec3(.33));if(gC>0.)diffuseColor.rgb=uMk.rgb;else if(gP==8.){vec2 mq=vec2(vRest.x+vRest.z*.4,vRest.y);float wb=smoothstep(.30,.38,abs(fract(mq.y/.036)-.5)*2.*.75);float st=step(.86,abs(fract(mq.x/.038)-.5)*2.);diffuseColor.rgb=uVs*mix(.72,1.15,wb)*(1.-st*wb*.35);gH=wb*.0022-st*wb*.0012;}else if(gP==1.&&uT1.a>0.)diffuseColor.rgb=uT1.rgb*clamp(lm*4.5,.25,1.7);if(gP==2.&&uT2.a>0.)diffuseColor.rgb=uT2.rgb*clamp(lm*5.,.25,1.7);
      {vec3 fx=dFdx(vRest),fy=dFdy(vRest);float fw=max(length(fx),length(fy));vec3 wn=abs(normalize(cross(fx,fy)));wn/=wn.x+wn.y+wn.z;float a1=1.-smoothstep(.0016,.0075,fw),a2=1.-smoothstep(.0003,.0013,fw);
      if(a1>0.){float n1=nT(vRest*2.6,wn),n2=nT(vRest*9.,wn),n3=nT(vRest*27.,wn);
       if(gP==0.){float bl=nT(vRest*1.1+.4,wn);diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.93,.90)*(1.+(bl-.5)*.5),a1*smoothstep(.35,.75,bl));diffuseColor.rgb*=1.+((n2-.5)*.20+(n3-.5)*.22*a2)*a1;gH=((n2-.5)*.35+(n3-.5)*.55*a2)*a1*.0011;}
       else if(gP==1.||gP==2.||gP==6.||gP==7.||gP==8.){vec2 q=(wn.x>.5?vRest.zy:vRest.xy)*(gP==2.?1500.:1900.);float wv=gP==2.?sin(q.x+q.y)*.6+sin(q.y*2.)*.4:sin(q.x)*sin(q.y);float fold=nT(vRest*vec3(1.6,.55,1.6),wn);diffuseColor.rgb*=1.+((n1-.5)*.18+(n2-.5)*.16)*a1+wv*.13*a2;gH+=((fold-.5)*(gP==8.?1.5:7.)+(n2-.5)*.45)*a1*.0011+wv*.00016*a2;}
       else if(gP==3.){float st=texture2D(uNoise,vec2(vRest.x*7.+vRest.z*7.,vRest.y*.35)).g;diffuseColor.rgb*=mix(1.,.45+st*1.3,a1*.8);gH=(st-.5)*.0014*a1;}
       else if(gP==4.){diffuseColor.rgb*=1.+(n2-.5)*.3*a1;gH=(n2-.5)*.0008*a1;}}}
      float nz=texture2D(uNoise,vRest.xy*2.3+vRest.zz).r*.6+texture2D(uNoise,vRest.xy*7.1-vRest.zz*3.).g*.4;float core=0.;
      for(int i=0;i<6;i++){if(uW[i].w<=0.)continue;vec3 d=vRest-uW[i].xyz;float dn=max(0.,-d.y);d.y*=d.y<0.?.42:1.25;float r=length(d);gBl=max(gBl,smoothstep(1.,.62,r/uW[i].w+(nz-.5)*.95));core=max(core,smoothstep(.022,.010,length(vRest-uW[i].xyz)+(nz-.5)*.012));}
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.115,.004,.003),vec3(.045,.002,.002),nz),gBl*.93);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.0,.0),core);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=gP==0.?.52:gP==3.?.48:gP==4.?.62:gP==5.?.12:.92;roughnessFactor=mix(roughnessFactor,.26,gBl);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(gC>0.)normal=normalize(vNormal)*faceDirection;
      if(gP!=5.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(gH)*r1+dFdy(gH)*r2));}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if(gP==0.)reflectedLight.directDiffuse+=reflectedLight.indirectDiffuse*vec3(.16,.05,.03);`);
  };
  m.customProgramCacheKey = () => 'person'; m.userData.u = u; return m;
}
const depthMat = C => C.dm ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
const qa = new Q4, qb = new Q4, qc = new Q4, va = new V3, vb = new V3, vc = new V3, vd = new V3;
const mask = {}; const maskOf = root => mask[root] ||= (() => { const r = new Uint8Array(LIB.bones.length), k = LIB.bi[root]; for (let i = 0; i < r.length; i++) { let j = i; while (j > k) j = LIB.par[j]; r[i] = j === k ? 1 : 0; } return r; })();
export class Actor {
  constructor(scene, name, tint) {
    const C = this.C = LIB.chars[name], n = LIB.bones.length; this.name = name; this.female = C.female; this.s = C.female ? 1.075 : 1.06;
    this.bones = LIB.bones.map(b => { const o = new THREE.Bone; o.name = b; return o; }); this.bones.forEach((b, i) => { const p = LIB.par[i]; b.position.copy(C.H[i]); if (p >= 0) { b.position.sub(C.H[p]); this.bones[p].add(b); } });
    this.sk = new THREE.Skeleton(this.bones, C.H.map(h => new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z)));
    this.mat = material(C, tint); this.mesh = new THREE.SkinnedMesh(C.g, this.mat); this.mesh.boundingSphere = new THREE.Sphere(new V3(0, .8, 0), 2.6); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.add(this.bones[0]); this.mesh.bind(this.sk, new THREE.Matrix4());
    this.g = new THREE.Group(); this.g.scale.setScalar(this.s); this.g.add(this.mesh); scene.add(this.g); this.scene = scene;
    this.q = Array.from({ length: n }, () => new Q4); this.r = new V3(0, C.H[0].y, 0); this.fq = this.q.map(q => q.clone()); this.fr = this.r.clone(); this.fade = 1; this.fadeT = .25;
    this.clip = 'idle'; this.t = Math.random() * 3; this.rate = 1; this.over = null; this.ow = 0; this.pitch = 0; this.yawOff = 0; this.recoil = 0; this.wn = 0; this.wounds = []; this.rag = null; this.wp = C.H.map(h => h.clone()); this.wq = this.q.map(q => q.clone());
  }
  dress(mask, vestC) { const u = this.mat.userData.u; if (mask) u.uMk.value.set(...mask, 1); if (vestC) { u.uVs.value.set(...vestC); const m = this.vm = new THREE.SkinnedMesh(this.C.gv, this.mat); m.boundingSphere = this.mesh.boundingSphere; m.castShadow = m.receiveShadow = true; m.bind(this.sk, new THREE.Matrix4()); this.g.add(m); } }
  play(c, fade = .28) { if (this.clip === c) return; this.fq.forEach((q, i) => q.copy(this.bones[i].quaternion)); this.fr.copy(this.r); this.fade = 0; this.fadeT = fade; this.clip = c; this.t = LIB.anim[c].n > 1 ? Math.random() * .3 : 0; }
  overlay(c, dt, on = 1) { if (c) this.over = c; this.ow += ((c ? on : 0) - this.ow) * Math.min(1, dt * 7); }
  sample(clip, t, out, root) {
    const a = LIB.anim[clip], n = LIB.bones.length; let f = t * a.fps, N = a.n - 1; if (N < 1) { f = 0; N = 1; } else f = a.loop ? f % N : Math.min(f, N - .001); const i = Math.floor(f), w = a.n > 1 ? f - i : 0, j = a.n > 1 ? i + 1 : 0;
    for (let b = 0; b < n; b++) { const o = (i * n + b) * 4, p = (j * n + b) * 4; out[b].set(a.q[o] / 32767, a.q[o + 1] / 32767, a.q[o + 2] / 32767, a.q[o + 3] / 32767); if (w) out[b].slerp(qb.set(a.q[p] / 32767, a.q[p + 1] / 32767, a.q[p + 2] / 32767, a.q[p + 3] / 32767), w); }
    const k = this.C.H[0].y, r0 = a.r[i], r1 = a.r[j]; if (root) root.set((r0[0] + (r1[0] - r0[0]) * w) * k, (r0[1] + (r1[1] - r0[1]) * w) * k, (r0[2] + (r1[2] - r0[2]) * w) * k);
  }
  lod(px) { const g = px < 170 ? this.C.gl : this.C.g; if (this.mesh.geometry !== g) this.mesh.geometry = g; }
  update(dt) {
    if (this.rag) { this.rag.step(dt); this.wound(dt); return; }
    this.t += dt * this.rate; this.sample(this.clip, this.t, this.q, this.r); this.fade = Math.min(1, this.fade + dt / this.fadeT); const w = this.fade * this.fade * (3 - 2 * this.fade), B = this.bones, bi = LIB.bi;
    if (w < 1) { this.r.lerp(this.fr, 1 - w); for (let i = 0; i < B.length; i++) this.q[i].slerp(this.fq[i], 1 - w); }
    if (this.ow > .01 && this.over) { const M = maskOf('spine_01'), a = LIB.anim[this.over], n = B.length; // 상체만 월드 기준으로 고정
      for (let b = 0; b < n; b++) if (M[b]) { const o = b * 4; qa.set(a.q[o] / 32767, a.q[o + 1] / 32767, a.q[o + 2] / 32767, a.q[o + 3] / 32767); if (b === bi.spine_01) { qb.set(a.q[0] / 32767, a.q[1] / 32767, a.q[2] / 32767, a.q[3] / 32767); qa.premultiply(qb).premultiply(qc.copy(this.q[0]).invert()); } this.q[b].slerp(qa, this.ow); } }
    if (this.pitch || this.recoil > .001 || this.yawOff) { qa.setFromEuler(new THREE.Euler(-this.pitch * .5 - this.recoil * .06, this.yawOff * .5, 0, 'YXZ')); this.q[bi.spine_02].premultiply(qa); this.q[bi.spine_03].premultiply(qa); this.recoil *= Math.exp(-dt * 12); }
    const br = Math.sin(this.t * 1.7) * .012; qa.setFromAxisAngle(va.set(1, 0, 0), br); this.q[bi.spine_03].premultiply(qa);
    B[0].position.copy(this.r); for (let i = 0; i < B.length; i++) B[i].quaternion.copy(this.q[i]); this.wound(dt);
  }
  pose() { // 뼈 월드 좌표
    this.g.updateMatrixWorld(true); for (let i = 0; i < this.bones.length; i++) { this.wp[i].setFromMatrixPosition(this.bones[i].matrixWorld); } return this.wp;
  }
  hit(o, d, max) { // 캡슐 판정: 가장 가까운 부위
    if (this.g.position.distanceTo(va.copy(o).addScaledVector(d, Math.max(0, vb.copy(this.g.position).sub(o).dot(d)))) > (this.rag ? 6 : 2.6)) return null; const P = this.pose(), bi = LIB.bi, s = this.s; let best = null;
    for (const [a, b, r, part, ext] of CAPS) { const p = P[bi[a]], q = vc.copy(P[bi[b]]); if (ext) q.addScaledVector(vd.copy(q).sub(p).normalize(), ext * s); const h = capsule(o, d, p, q, r * s); if (h !== null && h < max && (!best || h < best.t)) best = { t: h, part, bone: bi[a], actor: this }; }
    if (best && best.part === 'arm') for (const [a, b, r, part, ext] of CAPS) if (part === 'torso' || part === 'head') { const h = capsule(o, d, P[bi[a]], vc.copy(P[bi[b]]), r * s * .8); if (h !== null && h < max + .5 && h - best.t < .42 && h > best.t - .05) { best = { t: h, part, bone: bi[a], actor: this, thru: 1 }; break; } } if (best) best.p = o.clone().addScaledVector(d, best.t); return best;
  }
  addWound(p, bone, dir) { // 맞은 자리를 기본 자세 좌표로 변환
    const m = this.bones[bone].matrixWorld, l = p.clone().applyMatrix4(new THREE.Matrix4().copy(m).invert()).add(this.C.H[bone]); const put = (v, r) => { const w = { v, r: .012, R: r, k: this.wn++ % 6 }; this.wounds.push(w); }; const limb = /arm|thigh|calf|foot|hand/.test(LIB.bones[bone]), kr = limb ? .55 : 1; put(l, (.15 + Math.random() * .05) * kr);
    const inv = new Q4().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m)).invert(), e = l.clone().add(dir.clone().applyQuaternion(inv).multiplyScalar(.17)); put(e, (.25 + Math.random() * .08) * kr);
  }
  wound(dt) { const u = this.mat.userData.u.uW.value; for (const w of this.wounds) { w.r += (w.R - w.r) * (1 - Math.exp(-dt * 1.5)); u[w.k].set(w.v.x, w.v.y, w.v.z, w.r); } }
  setTint(t) { const u = this.mat.userData.u; u.uT1.value.set(...(t?.[0] || [0, 0, 0]), t?.[0] ? 1 : 0); u.uT2.value.set(...(t?.[1] || [0, 0, 0]), t?.[1] ? 1 : 0); }
  die(vel, hit, dir, force, world) { this.rag = new Ragdoll(this, vel, hit, dir, force, world); }
  remove() { this.scene.remove(this.g); this.mat.dispose(); this.sk.dispose(); }
}
const CAPS = [['neck_01', 'head', .058, 'head', .02], ['head', 'head', .1, 'head', 0], ['pelvis', 'spine_02', .145, 'torso'], ['spine_02', 'neck_01', .15, 'torso'], ['upperarm_l', 'lowerarm_l', .052, 'arm'], ['lowerarm_l', 'hand_l', .042, 'arm', .1], ['upperarm_r', 'lowerarm_r', .052, 'arm'], ['lowerarm_r', 'hand_r', .042, 'arm', .1], ['thigh_l', 'calf_l', .085, 'leg'], ['calf_l', 'foot_l', .062, 'leg'], ['thigh_r', 'calf_r', .085, 'leg'], ['calf_r', 'foot_r', .062, 'leg']];
function capsule(o, d, a, b, r) {
  if (a.distanceToSquared(b) < 1e-6) { const c = va.copy(a).add(vb.set(0, .085, 0)).sub(o), t = c.dot(d), q = c.lengthSq() - t * t; return q > r * r || t < 0 ? null : t - Math.sqrt(r * r - q); }
  const u = va.copy(b).sub(a), w = vb.copy(o).sub(a), A = 1, B = d.dot(u), C = u.lengthSq(), D = d.dot(w), E = u.dot(w), den = A * C - B * B; let s = den < 1e-8 ? 0 : (B * E - C * D) / den, t = Math.max(0, Math.min(1, (E + s * B) / C)); s = Math.max(0, u.x * t * d.x + u.y * t * d.y + u.z * t * d.z - D);
  const x = w.x + d.x * s - u.x * t, y = w.y + d.y * s - u.y * t, z = w.z + d.z * s - u.z * t, q = x * x + y * y + z * z; return q > r * r ? null : s - Math.sqrt(r * r - q) * .9;
}
// ---------- 래그돌 (버렛 적분)
const PT = ['pelvis', 'spine_03', 'neck_01', 'top', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_l', 'ball_r'], PR = [.12, .13, .07, .1, .07, .05, .045, .07, .05, .045, .1, .065, .055, .1, .065, .055, .035, .035];
const MASS = [3, 3, 1.4, 1.2, 1, .6, .4, 1, .6, .4, 1.6, 1, .6, 1.6, 1, .6, .4, .4];
const LINK = [[0, 1], [1, 2], [2, 3], [1, 4], [1, 7], [4, 7], [2, 4], [2, 7], [0, 10], [0, 13], [10, 13], [1, 10], [1, 13], [4, 10], [7, 13], [4, 13], [7, 10], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11], [11, 12], [13, 14], [14, 15], [12, 16], [15, 17], [11, 16], [14, 17], [1, 3]];
const MIN = [[4, 6, .5], [7, 9, .5], [10, 12, .5], [13, 15, .5], [3, 4, .8], [3, 7, .8], [11, 14, .35], [0, 11, .75], [0, 14, .75], [1, 11, .55], [1, 14, .55], [6, 9, .15], [12, 15, .2]];
class Ragdoll {
  constructor(A, vel, hit, dir, force, world) {
    this.A = A; this.w = world; const P = A.pose(), bi = LIB.bi, C = A.C, s = A.s; this.age = 0; this.still = 0; this.rest = 1;
    const at = n => n === 'top' ? P[bi.head].clone().add(new V3(0, .16 * s, 0).applyQuaternion(A.bones[bi.head].getWorldQuaternion(qa))) : P[bi[n]].clone(), rp = n => n === 'top' ? C.H[bi.head].clone().add(new V3(0, .16, 0)) : C.H[bi[n]].clone();
    this.p = PT.map(at); this.o = this.p.map(p => p.clone()); const R = PT.map(rp); this.L = LINK.map(([a, b]) => R[a].distanceTo(R[b]) * s); this.M = MIN.map(([a, b, k]) => R[a].distanceTo(R[b]) * s * k);
    const h = 1 / 120; this.p.forEach((p, i) => { const v = vel.clone(); if (hit) { const w = Math.exp(-(p.distanceToSquared(hit)) / .09); v.addScaledVector(dir, force * (w * 1.0 + .16)); v.y += w * .3; } v.x += (Math.random() - .5) * .35; v.z += (Math.random() - .5) * .35; this.o[i].addScaledVector(v, -h); }); this.acc = 0; if (force < 3.6) { const fw = va.set(0, 0, 1).applyQuaternion(A.g.quaternion); for (const k of [11, 14]) this.o[k].addScaledVector(fw, -(1.2 + Math.random()) * h); this.cl = hit && A.wounds.length && Math.random() < .75 && force < 2.9 ? .9 + Math.random() * .6 : 0; this.hs = hit ? hit.clone().sub(this.p[1]) : null; this.tw = Math.random() < .6 ? 2 + Math.random() * 2.5 : 0; }
    A.g.position.set(0, 0, 0); A.g.rotation.set(0, 0, 0); A.mesh.frustumCulled = false; if (A.vm) A.vm.frustumCulled = false; this.fw = new V3(); this.solve(); this.write();
  }
  solve() { const p = this.p; for (let k = 0; k < 7; k++) {
    for (let i = 0; i < LINK.length; i++) { const [a, b] = LINK[i], d = va.copy(p[b]).sub(p[a]), l = d.length() || 1e-6, m = MASS[a] + MASS[b], e = (l - this.L[i]) / l; p[a].addScaledVector(d, e * MASS[b] / m); p[b].addScaledVector(d, -e * MASS[a] / m); }
    for (let i = 0; i < MIN.length; i++) { const [a, b] = MIN[i], d = va.copy(p[b]).sub(p[a]), l = d.length() || 1e-6; if (l < this.M[i]) { const e = (l - this.M[i]) / l * .5; p[a].addScaledVector(d, e); p[b].addScaledVector(d, -e); } }
    // 무릎은 앞으로, 팔꿈치는 뒤로 굽음
    const r = va.copy(p[10]).sub(p[13]), up = vb.copy(p[1]).sub(p[0]), f = vc.copy(r).cross(up).normalize(); this.fw.copy(f);
    for (const [a, b, c, sg] of [[10, 11, 12, 1], [13, 14, 15, 1], [4, 5, 6, -1], [7, 8, 9, -1]]) { vd.copy(p[a]).add(p[c]).multiplyScalar(.5); const q = (vd.x - p[b].x) * f.x + (vd.y - p[b].y) * f.y + (vd.z - p[b].z) * f.z, bad = q * sg + .004; if (bad > 0) { p[b].addScaledVector(f, sg * bad * .35); p[a].addScaledVector(f, -sg * bad * .17); p[c].addScaledVector(f, -sg * bad * .17); } }
  } }
  step(dt) {
    if (this.still > 1.2) return; this.acc = Math.min(this.acc + dt, .06); const h = 1 / 120, p = this.p, o = this.o; let mv = 0;
    while (this.acc >= h) { this.acc -= h; this.age += h;
      for (let i = 0; i < p.length; i++) { const v = va.copy(p[i]).sub(o[i]).multiplyScalar(.9965); const l = v.length(); if (l > .09) v.multiplyScalar(.09 / l); o[i].copy(p[i]); p[i].add(v); p[i].y -= 9.8 * h * h; mv = Math.max(mv, l); }
      if (this.cl > this.age && this.hs) { const f = Math.min(1, this.age * 4) * .05; for (const k of [6, 9]) { vb.copy(p[1]).add(this.hs).sub(p[k]); p[k].addScaledVector(vb, f * .5); } } if (this.tw > this.age && this.age > 1 && Math.random() < .010) { const k = [6, 9, 12, 15, 11, 14][Math.floor(Math.random() * 6)]; o[k].y -= .006 + Math.random() * .010; o[k].x += (Math.random() - .5) * .01; }
      this.solve();
      for (let i = 0; i < p.length; i++) { const g = this.w.ground(p[i].x, p[i].z, p[i].y) + PR[i] * .8; if (p[i].y < g) { p[i].y = g; const f = .42; o[i].x += (p[i].x - o[i].x) * f; o[i].z += (p[i].z - o[i].z) * f; o[i].y = p[i].y + (o[i].y - p[i].y) * -.12; } this.w.push(p[i], PR[i]); } }
    if (mv < .0011 && this.age > 1.5) this.still += dt; this.write();
  }
  write() {
    const A = this.A, C = A.C, s = A.s, bi = LIB.bi, p = this.p, Q = A.wq, n = Q.length, H = C.H, basis = (x, y, out) => { const X = x.clone().normalize(), Y = y.clone().normalize(), Z = X.clone().cross(Y).normalize(); X.copy(Y).cross(Z); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
    const r0 = (a, b) => H[bi[b]].clone().sub(H[bi[a]]); const seg = (a, b) => p[b].clone().sub(p[a]);
    const qP = basis(seg(13, 10), seg(0, 1), new Q4).multiply(basis(r0('thigh_r', 'thigh_l'), r0('pelvis', 'spine_03'), new Q4).invert()), qC = basis(seg(7, 4), seg(1, 2), new Q4).multiply(basis(r0('upperarm_r', 'upperarm_l'), r0('spine_03', 'neck_01'), new Q4).invert());
    const set = {}; const aim = (b, par, a, c) => { const q = new Q4().copy(par), d = r0(b, c[1]).normalize().applyQuaternion(q); q.premultiply(new Q4().setFromUnitVectors(d, seg(a, c[0]).normalize())); set[bi[b]] = q; return q; };
    set[0] = qP; set[bi.spine_01] = qP.clone().slerp(qC, .33); set[bi.spine_02] = qP.clone().slerp(qC, .66); set[bi.spine_03] = qC;
    const qh = qC.clone().premultiply(new Q4().setFromUnitVectors(new V3(0, 1, 0).applyQuaternion(qC), seg(2, 3).normalize())); set[bi.neck_01] = qC.clone().slerp(qh, .5); set[bi.head] = qh;
    for (const [sd, a, b, c] of [['_l', 4, 5, 6], ['_r', 7, 8, 9]]) { const u = aim('upperarm' + sd, qC, a, [b, 'lowerarm' + sd]); aim('lowerarm' + sd, u, b, [c, 'hand' + sd]); }
    for (const [sd, a, b, c, d] of [['_l', 10, 11, 12, 16], ['_r', 13, 14, 15, 17]]) { const u = aim('thigh' + sd, qP, a, [b, 'calf' + sd]), k = aim('calf' + sd, u, b, [c, 'foot' + sd]); aim('foot' + sd, k, c, [d, 'ball' + sd]); }
    for (let i = 0; i < n; i++) { if (set[i]) Q[i].copy(set[i]); else Q[i].copy(Q[LIB.par[i]]).multiply(LIB.bones[i].includes('_0') && !LIB.bones[i].includes('spine') ? A.q[i] : ID); }
    A.bones[0].position.copy(p[0]).divideScalar(s); for (let i = 0; i < n; i++) { const q = LIB.par[i]; A.bones[i].quaternion.copy(Q[i]); if (q >= 0) A.bones[i].quaternion.premultiply(qa.copy(Q[q]).invert()); }
  }
}
const ID = new Q4;
