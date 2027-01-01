// 시네마틱 데모 모드 (v1.3): 공격적으로 달리는 AI 운전자 + 자동 카메라 연출
import { Driver } from './sim.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrapS = (d, L) => ((d % L) + L * 1.5) % L - L / 2;
export const DEMO = { sk: 1.0, entry: .92, hbT: .3, thrD: .75, boostV: 6, bMax: .5, riv: .97 };

// 플레이어 차를 모는 운전자: 드리프트 코너에서 핸드브레이크로 미끄러뜨리고, 직선에서 부스터를 쓴다
export class DemoDriver extends Driver {
  constructor(o = {}) { super({ sk: o.sk || DEMO.sk }); this.hb = 0; this.cd = 0; this.last = -1; this.bt = 0; }
  think(dt, car, cars) {
    const i = super.think(dt, car, cars, null), T = car.tr, p = car.pr, v = Math.max(0, car.vf), n = T.n, beta = car.beta || 0;
    const ci = T.cAt[p.i], c = ci >= 0 ? T.cor[ci] : null; this.cd = Math.max(0, this.cd - dt);
    if (c && c.t === 2 && v > 13) {
      const rel = wrapS(p.s - c.s, T.L), len = c.e - c.s;
      if (rel > -6 - v * .12 && rel < len * .35 && this.last !== ci && Math.abs(p.d) < T.w - 1.2 && !car.offr && DEMO.hbT > 0) { this.last = ci; this.hb = DEMO.hbT + Math.min(.16, v * .004); this.g = c.g; }
      if (rel < 0 && DEMO.entry < 1) { const cap = T.vt[(Math.floor(c.s / T.ds) + 8) % n] * DEMO.entry * (1 + Math.max(0, -rel - 10) * .012); if (v > cap) { i.thr = 0; i.brk = Math.max(i.brk, clamp((v - cap) * .25, 0, 1)); } }
      if (rel > 0 && rel < len - 6 && !this.hb && !car.offr) { // 미끄러지는 동안에는 가속을 유지해 연기를 낸다. 너무 돌면 가속을 줄여 벽을 피한다
        const ab = Math.abs(beta); if (ab > .12 && ab < DEMO.bMax) { i.thr = Math.max(i.thr, DEMO.thrD); i.brk = 0; } else if (ab >= DEMO.bMax) { i.thr = Math.min(i.thr, .25); }
        if (Math.abs(p.d) > T.w - 1.6 && Math.sign(p.d) === Math.sign(car.vs || 0) * 0 + Math.sign(p.d)) i.thr = Math.min(i.thr, .45);
      }
    }
    if (c && wrapS(p.s - c.e, T.L) > 4) this.last = this.last === ci ? -1 : this.last;
    if (this.hb > 0) { this.hb -= dt; i.hb = 1; i.steer = clamp(i.steer + this.g * .9, -1, 1); i.thr = Math.max(i.thr, .7); i.brk = 0; } else i.hb = 0;
    // 부스터: 앞이 트여 있고 차가 똑바로 서 있을 때
    const ahead = k => T.vt[(p.i + Math.round(k / T.ds) + n) % n]; const open = Math.min(ahead(20), ahead(50), ahead(85)) > v + DEMO.boostV;
    if (open && Math.abs(beta) < .07 && Math.abs(i.steer) < .35 && car.boost > (this.bt > 0 ? .02 : .45) && v > 18) { i.boost = 1; i.thr = 1; this.bt = .5; } else { i.boost = 0; this.bt = Math.max(0, this.bt - dt); }
    return i;
  }
}

// 카메라 감독: 추격, 근접, 운전석, 중계 카메라, 측면 추적, 정면, 드론 컷을 번갈아 쓴다
const ORDER = ['chase', 'tv', 'front', 'close', 'tv', 'side', 'cock', 'drone', 'tv', 'low'];
const DUR = { chase: 6.5, close: 5, cock: 6, tv: 9, side: 4.5, front: 4.5, drone: 5.5, low: 4.5, grid: 99 };
export class Director {
  constructor(api) { this.a = api; this.reset(); }
  reset() { this.k = -1; this.shot = 'grid'; this.t = 0; this.dr = 0; this.s = {}; this.seed = 0; }
  cut(name) { const a = this.a; this.shot = name; this.t = 0; this.s = {}; this.seed++; a.post.first = true; a.camS.init = false; if (name === 'cock') { if (a.G.ckReady) a.cockpit(true); else { this.shot = 'chase'; } } else if (a.G.cock) a.cockpit(false); if (this.shot === 'chase') a.G.cam = 0; if (this.shot === 'close') a.G.cam = 1; }
  next() { this.k = (this.k + 1) % ORDER.length; this.cut(ORDER[this.k]); }
  free(x, z, m = .8) { return this.a.city.sd(x, z) > m; }
  // true를 돌려주면 감독이 카메라를 직접 잡은 것, false면 게임의 기본 카메라(추격·근접·운전석)를 쓴다
  update(dt) {
    const a = this.a, G = a.G, p = a.player, cam = a.cam, T = a.track(), v = Math.abs(p.vf), s = Math.sin(p.yaw), c = -Math.cos(p.yaw), S = this.s; this.t += dt;
    if (G.state === 'count') { if (this.shot !== 'grid') this.cut('grid'); }
    else if (this.shot === 'grid') { this.k = -1; this.next(); }
    else {
      this.dr = Math.abs(p.beta || 0) > .2 && v > 12 ? this.dr + dt : Math.max(0, this.dr - dt * 2);
      const d = this.shot; let end = this.t > DUR[d];
      if (d === 'tv' && S.ok) { const ds = wrapS(p.dist - S.s0, T.L); end = ds > 38 + v * .5 || this.t > 11; }
      if ((d === 'side' || d === 'front' || d === 'low') && this.dr > .15 && this.t < 8) end = false; // 드리프트 중에는 컷을 끊지 않는다
      if (this.dr > .22 && this.t > 2.2 && (d === 'chase' || d === 'close' || d === 'cock' || d === 'drone')) this.cut(this.seed % 2 ? 'side' : 'low');
      else if (end) this.next();
    }
    const d = this.shot; if (d === 'chase' || d === 'close' || d === 'cock') return false;
    const gy = (x, z) => a.city.h(x, z); let px, py, pz, lx = p.x, ly = p.y + .55, lz = p.z, fov = 40, roll = 0;
    if (d === 'grid') { // 출발 전: 그리드를 천천히 훑는다
      const an = p.yaw + 2.5 - this.t * .16, r = 8.5 - this.t * .35; px = p.x + Math.sin(an) * Math.max(5.2, r); pz = p.z - Math.cos(an) * Math.max(5.2, r); py = p.y + 1.0 + this.t * .08; lx = p.x + s * 5; lz = p.z + c * 5; ly = p.y + .6; fov = 44;
    } else if (d === 'tv') { // 트랙 옆 고정 중계 카메라: 다가오는 차를 망원으로 따라간다
      if (!S.set) { S.set = 1; const ah = 34 + v * 1.15; for (const sd of (this.seed % 2 ? [1, -1] : [-1, 1])) for (const off of [3.4, 2.2, 5]) { if (S.ok) break; const q = T.at(p.pr.s + ah, sd * (T.w + off)); if (this.free(q.x, q.z, 1.2)) { S.ok = 1; S.x = q.x; S.z = q.z; S.y = Math.max(q.y, gy(q.x, q.z)) + 1.5 + (this.seed % 3) * .9; S.s0 = p.dist + ah; } } if (!S.ok) { this.next(); return this.update(0); } S.lx = p.x; S.ly = p.y; S.lz = p.z; }
      px = S.x; py = S.y; pz = S.z; S.lx = damp(S.lx, p.x + s * 1.2, 14, dt); S.ly = damp(S.ly, p.y + .5, 14, dt); S.lz = damp(S.lz, p.z + c * 1.2, 14, dt); lx = S.lx; ly = S.ly; lz = S.lz; const dist = Math.hypot(px - p.x, pz - p.z); fov = clamp(Math.atan(5.2 / Math.max(4, dist)) * 2 * 57.3, 11, 52); S.f = S.f ? damp(S.f, fov, 5, dt) : fov; fov = S.f;
    } else { // 차를 따라다니는 자유 카메라들
      let ox, oy, oz, la = 0; const sideSign = () => { if (S.sg) return S.sg; const tr = p.r || 0, pref = Math.abs(p.beta) > .1 ? -Math.sign(p.beta) : (this.seed % 2 ? 1 : -1); S.sg = pref || 1; for (const g of [S.sg, -S.sg]) { if (this.free(p.x + c * -g * 6 + s * 2, p.z + s * g * 6 + c * 2, .9)) { S.sg = g; break; } } return S.sg; };
      if (d === 'side') { const g = sideSign(); ox = 5.6; oy = .62; oz = 1.4 + Math.sin(this.t * .5) * .8; S.R = g; fov = 46; la = .6; }
      else if (d === 'low') { const g = sideSign(); ox = 2.6; oy = .34; oz = -5.4; S.R = g; fov = 50; la = 2.5; }
      else if (d === 'front') { const g = sideSign(); ox = 2.3 + this.t * .25; oy = .7 + this.t * .05; oz = 7.2 - this.t * .3; S.R = g; fov = 42; la = -1; }
      else { ox = 0; oy = 15 + this.t * .9; oz = -13; S.R = 1; fov = 50; la = 14; }
      // 차 진행 방향(속도 방향)을 기준으로 잡아 드리프트 때 차가 옆으로 도는 모습이 보이게 한다
      const vy = v > 6 ? Math.atan2(p.vx, -p.vz) : p.yaw; S.yaw = S.yaw === undefined ? vy : S.yaw + Math.atan2(Math.sin(vy - S.yaw), Math.cos(vy - S.yaw)) * (1 - Math.exp(-dt * 3.2)); const fs = Math.sin(S.yaw), fc = -Math.cos(S.yaw), rx = -fc, rz = fs;
      let tx = p.x + fs * oz + rx * ox * S.R, tz = p.z + fc * oz + rz * ox * S.R; if (!this.free(tx, tz, .7) && d !== 'drone') { tx = p.x + fs * oz * .5 + rx * ox * .45 * S.R; tz = p.z + fc * oz * .5 + rz * ox * .45 * S.R; }
      // 다른 차가 카메라와 내 차 사이를 가리면 반대편으로 넘기고, 양쪽 다 가리면 추격 시점으로 컷
      if (d !== 'drone') { const blk = (cx, cz) => { for (const o of a.cars()) { if (o === p) continue; const ex = p.x - cx, ez = p.z - cz, l2 = ex * ex + ez * ez || 1, u = clamp(((o.x - cx) * ex + (o.z - cz) * ez) / l2, 0, .86), qx = cx + ex * u - o.x, qz = cz + ez * u - o.z; if (qx * qx + qz * qz < 7.3) return 1; } return 0; };
        const b0 = blk(tx, tz); S.bl = b0 ? (S.bl || 0) + dt : 0; if (b0 && (S.px === undefined || S.bl > .1)) { const ax = p.x + fs * oz - rx * ox * S.R, az = p.z + fc * oz - rz * ox * S.R; if (!blk(ax, az) && this.free(ax, az, .7) && !(S.fl > 0)) { S.R = -S.R; S.sg = S.R; S.fl = 1.5; S.bl = 0; S.px = undefined; a.post.first = true; tx = ax; tz = az; } else { this.cut('chase'); return false; } } S.fl = Math.max(0, (S.fl || 0) - dt); }
      const ty = Math.max(p.y + oy, gy(tx, tz) + .28); if (S.px === undefined) { S.px = tx; S.py = ty; S.pz = tz; } S.px = damp(S.px, tx, 9, dt); S.py = damp(S.py, ty, 7, dt); S.pz = damp(S.pz, tz, 9, dt); px = S.px; py = S.py; pz = S.pz; lx = p.x + fs * la; lz = p.z + fc * la; ly = p.y + (d === 'drone' ? 0 : .5); roll = d === 'drone' ? 0 : clamp(-(p.ay || 0) * .0012, -.03, .03);
    }
    const am = (v / 70) ** 2 * .006 + (G.sh || 0) * .05, t = G.now; if (d !== 'tv' && d !== 'grid') { px += (Math.sin(t * 37) + Math.sin(t * 53.7 + 1)) * am * .5; py += (Math.sin(t * 41.3 + 2) + Math.sin(t * 61.1)) * am * .5; }
    cam.position.set(px, py, pz); cam.up.set(0, 1, 0); cam.lookAt(lx, ly, lz); if (roll) cam.rotateZ(roll); cam.fov = fov + (p.boosting && d !== 'tv' ? 4 : 0); cam.updateProjectionMatrix(); G.kick = damp(G.kick || 0, 0, 9, dt); G.sh = damp(G.sh || 0, 0, 4.5, dt); return true;
  }
}
