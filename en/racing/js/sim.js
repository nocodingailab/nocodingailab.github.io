// 주행 시뮬레이션: 트랙 투영, 타이어 모델, AI, 충돌
const G = 9.81, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
/** 서킷 바닥: 벽까지 거리, 노면 종류(0 포장, 1 잔디, 2 자갈), 고저 */
export class Field {
  constructor(d, raw) {
    const [x0, z0, x1, z1] = d.ext; this.x0 = x0; this.z0 = z0; const W = this.W = x1 - x0, H = this.H = z1 - z0, N = W * H, [gh, gw] = d.gh, M = gh * gw; this.sdf = raw.slice(0, N); this.sf = raw.slice(N, 2 * N); for (const a of [this.sdf, this.sf]) for (let i = 1; i < N; i++) a[i] = a[i] + a[i - 1] & 255;
    const g = this.g = new Float32Array(M); this.gw = gw; this.gh = gh; let v = 0; for (let i = 0; i < M; i++) { const u = raw[2 * N + i] | raw[2 * N + M + i] << 8; v += (u >>> 1) ^ -(u & 1); g[i] = v / 100; } this.cell = new Map(); d.post.forEach(p => this.put({ x: p[0], z: p[1], r: p[2] }));
  }
  /** 바닥 높이 */
  h(x, z) { const u = clamp((x - this.x0) / 2, 0, this.gw - 1.001), v = clamp((z - this.z0) / 2, 0, this.gh - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.gw + i, g = this.g; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + this.gw] * (1 - a) + g[k + this.gw + 1] * a) * b; }
  surf(x, z) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 0 || j < 0 || i >= this.W || j >= this.H ? 1 : this.sf[j * this.W + i]; }
  isRoad(x, z) { return this.surf(x, z) === 0; }
  put(o) { const k = Math.floor(o.x / 12) * 4096 + Math.floor(o.z / 12); (this.cell.get(k) || this.cell.set(k, []).get(k)).push(o); return o; }
  near(x, z, f) { const a = Math.floor(x / 12), b = Math.floor(z / 12); for (let i = a - 1; i <= a + 1; i++)for (let j = b - 1; j <= b + 1; j++) { const c = this.cell.get(i * 4096 + j); if (c) for (const o of c) f(o); } }
  sd(x, z) { const u = clamp(x - this.x0 - .5, 0, this.W - 1.001), v = clamp(z - this.z0 - .5, 0, this.H - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.W + i, s = this.sdf; return ((s[k] * (1 - a) + s[k + 1] * a) * (1 - b) + (s[k + this.W] * (1 - a) + s[k + this.W + 1] * a) * b - 100) / 12; }
  grad(x, z) { const e = .8, a = this.sd(x + e, z) - this.sd(x - e, z), b = this.sd(x, z + e) - this.sd(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
}
export class Track { // 레이스 코스: 좌우 폭이 다른 닫힌 도로. d<0 왼쪽, d>0 오른쪽
  constructor(d, F) {
    this.x = d.x; this.z = d.z; this.h = d.h; this.ds = d.ds; this.limL = d.limL; this.limR = d.limR; this.w = d.w; this.cor = d.cor; this.pz = d.pz; this.bz = [d.bzL, d.bzR]; this.bo = d.bo; this.F = F; const n = this.n = d.x.length; this.L = n * d.ds; this.tx = new Float32Array(n); this.tz = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = (i + 1) % n, b = (i + n - 1) % n, x = d.x[a] - d.x[b], z = d.z[a] - d.z[b], l = Math.hypot(x, z); this.tx[i] = x / l; this.tz[i] = z / l; }
    this.line(); this.cAt = new Int8Array(n).fill(-1); d.cor.forEach((c, i) => { for (let q = c.s - (c.t === 0 ? 45 : 85); q < c.e - 4; q += d.ds) { const j = ((Math.floor(q / d.ds) % n) + n) % n; if (this.cAt[j] < 0 || q >= c.s) this.cAt[j] = i; } });
  }
  at(s, d = 0, o = {}) { const n = this.n; s = ((s % this.L) + this.L) % this.L; const f = s / this.ds, i = Math.floor(f) % n, j = (i + 1) % n, k = f - Math.floor(f); const tx = lerp(this.tx[i], this.tx[j], k), tz = lerp(this.tz[i], this.tz[j], k); o.x = lerp(this.x[i], this.x[j], k) - tz * d; o.z = lerp(this.z[i], this.z[j], k) + tx * d; o.y = lerp(this.h[i], this.h[j], k); o.tx = tx; o.tz = tz; o.i = i; return o; }
  proj(x, z, hint, o = {}) {
    const n = this.n; let bi = hint | 0, bd = 1e18; if (hint < 0) { for (let i = 0; i < n; i++) { const a = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (a < bd) { bd = a; bi = i; } } } else for (let k = -16; k <= 16; k++) { const i = (hint + k + n) % n, a = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (a < bd) { bd = a; bi = i; } }
    const dx = x - this.x[bi], dz = z - this.z[bi], tx = this.tx[bi], tz = this.tz[bi], al = dx * tx + dz * tz; o.i = bi; o.s = ((bi * this.ds + al) + this.L) % this.L; const f = al / this.ds, j = (bi + (f > 0 ? 1 : n - 1)) % n, q = Math.min(1, Math.abs(f)); o.tx = lerp(tx, this.tx[j], q); o.tz = lerp(tz, this.tz[j], q); o.d = -(x - lerp(this.x[bi], this.x[j], q)) * o.tz + (z - lerp(this.z[bi], this.z[j], q)) * o.tx; return o;
  }
  line() { // 최소 곡률 라인 + 속도 프로파일
    const n = this.n, st = 4, m = Math.floor(n / st), d = new Float64Array(m), mg = 1.15, P = i => { const q = ((i % m) + m) % m, k = q * st; return [this.x[k] - this.tz[k] * d[q], this.z[k] + this.tx[k] * d[q]]; };
    for (let it = 0; it < 1400; it++)for (let i = 0; i < m; i++) { const a = P(i - 2), b = P(i - 1), c = P(i + 1), e = P(i + 2); const X = (-a[0] + 4 * b[0] + 4 * c[0] - e[0]) / 6, Z = (-a[1] + 4 * b[1] + 4 * c[1] - e[1]) / 6, k = i * st; const w = -(X - this.x[k]) * this.tz[k] + (Z - this.z[k]) * this.tx[k]; d[i] = clamp(d[i] + (w - d[i]) * .8, -(this.w - mg), this.w - mg); }
    this.ln = new Float32Array(n); this.lk = new Float32Array(n); this.vt = new Float32Array(n); for (let i = 0; i < n; i++) { const f = i / st, a = Math.floor(f) % m, b = (a + 1) % m; this.ln[i] = lerp(d[a], d[b], f - Math.floor(f)); }
    for (let i = 0; i < n; i++) { const p = k => { const j = (i + k + n) % n; return [this.x[j] - this.tz[j] * this.ln[j], this.z[j] + this.tx[j] * this.ln[j]]; }; const a = p(-8), b = p(0), c = p(8), ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; this.lk[i] = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz) / ((Math.hypot(ux, uz) + Math.hypot(vx, vz)) / 2); }
    for (let i = 0; i < n; i++)this.vt[i] = Math.min(78, Math.sqrt(1.30 * G / Math.max(1e-4, Math.abs(this.lk[i])))); for (let r = 0; r < 2; r++) { for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n; this.vt[i] = Math.min(this.vt[i], Math.sqrt(this.vt[j] ** 2 + 2 * 10.5 * this.ds)); } }
  }
}
const GEAR = [3.10, 2.18, 1.66, 1.32, 1.08, .905, .77], FD = 3.95, IDLE = 1000, RED = 8400;
/** 고를 수 있는 차량: m 질량, tq 최대 토크, red 한계 회전, gr 기어 배수, mu 접지, dr 공기저항, down 다운포스 */
export const CARS = {
  wedge: { name: 'BEOM R', sub: 'V10, balanced', eng: 'v10', m: 1380, tq: 690, red: 8600, gr: 1, mu: 1.52, dr: .42, down: 1, top: 9 },
  rs: { name: 'SORA 6', sub: 'Rear-engine six, loves corners', eng: 'f6', m: 1290, tq: 560, red: 9000, gr: 1.07, mu: 1.62, dr: .43, down: 1.35, top: 10 },
  hy: { name: 'TAEBAEK 16', sub: 'Turbo 16, loves straights', eng: 'w16', m: 1840, tq: 1420, red: 6900, gr: .84, mu: 1.50, dr: .37, down: 1.1, top: 8 },
  super: { name: 'NOVA S', sub: 'V8, loves drifting', eng: 'v8', m: 1360, tq: 660, red: 8400, gr: 1.02, mu: 1.46, dr: .42, down: .9, top: 9 }
};
export const torque = (r, P = CARS.super) => { const x = r / P.red; return P.tq * clamp(.52 + 1.25 * x - .78 * x * x - Math.max(0, x - .96) * 6, 0, 1.03); };
export class Car {
  constructor(tr, city, o = {}) { this.tr = tr; this.city = city; this.P = CARS[o.kind] || CARS.wedge; this.kind = o.kind || 'wedge'; this.free = 0; this.kM = this.kT = 1; this.half = [1.0, 2.25]; this.ph = 0; this.m = this.P.m; this.Iz = 1950 * this.P.m / 1380; this.a = 1.28; this.b = 1.34; this.R = .35; this.ai = o.ai || null; this.pr = {}; this.reset(0, 0); }
  use(k, P) { this.kind = k; this.P = P || CARS[k]; this.m = this.P.m; this.Iz = 1950 * this.P.m / 1380; }
  place(x, z, yaw) { this.reset(0, 0); this.x = x; this.z = z; this.yaw = yaw; this.free = 1; this.dist = 0; this.pr = { i: 0, s: 0, d: 0, tx: Math.sin(yaw), tz: -Math.cos(yaw) }; }
  reset(s, d) { const p = this.tr.at(s, d); this.x = p.x; this.z = p.z; this.y = p.y; this.yaw = Math.atan2(p.tx, -p.tz); this.vx = this.vz = 0; this.r = 0; this.st = 0; this.gear = 0; this.rpm = IDLE; this.shift = 0; this.thr = this.brk = 0; this.hb = 0; this.boost = .5; this.boosting = 0; this.ax = this.ay = 0; this.slipR = this.slipF = 0; this.hit = 0; this.lap = 0; this.prog = 0; this.pr = this.tr.proj(this.x, this.z, -1, {}); this.lastS = this.pr.s; this.dist = s > this.tr.L / 2 ? s - this.tr.L : s; this.whl = 0; this.rev = 0; this.wrong = 0; this.done = 0; this.pitch = 0; this.vf = 0; this.vs = 0; this.airK = 1; this.stuck = 0; }
  // 전방 f=(sin yaw, -cos yaw), 우측 r=(cos yaw, sin yaw)
  step(dt, inp) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); let vf = this.vx * s - this.vz * c, vs = this.vx * c + this.vz * s; const v = Math.hypot(vf, vs), av = Math.abs(vf);
    let thr = inp.thr, brk = inp.brk; if (this.done) { thr = Math.min(thr, .35); }
    this.rev = vf < 1.2 && brk > .1 && thr < .1 ? 1 : 0; if (this.rev && vf > -9) { thr = 0; }
    this.thr += (thr - this.thr) * Math.min(1, dt * 14); this.brk += ((this.rev ? 0 : brk) - this.brk) * Math.min(1, dt * 18); this.hb = inp.hb;
    // 조향: 속도별 최대각, 카운터스티어 보조
    const L = this.a + this.b, mu = this.P.mu * this.airK * this.kM * (this.offr ? 1 - (.26 * (this.offr - this.grv) + .34 * this.grv) / 4 : 1), RED = this.P.red, GR = this.P.gr, amax = Math.atan(L * mu * G * 1.0 / Math.max(vf * vf, 36)) + .085, beta = av > 5 ? Math.atan2(vs, av) : 0; let tgt = clamp(inp.steer, -1, 1) * Math.min(amax, .62); const assist = av > 7 ? clamp(beta * .80 + this.r * -.0, -.45, .45) : 0; tgt = clamp(tgt + assist, -.66, .66);
    { const q = dt * 3.4 * (this.P.sr || 1); this.st += clamp(tgt - this.st, -q, q); }
    // 하중
    const down = 1 + .00016 * this.P.down * v * v, W = this.m * G * down, tl = this.m * this.ax * .46 / L; const Fzf = Math.max(1500, W * this.b / L - tl), Fzr = Math.max(1500, W * this.a / L + tl);
    // 엔진
    this.shift = Math.max(0, this.shift - dt); const wr = Math.abs(vf) / this.R, spin = this.gear === 0 && this.thr > .8 && av < 12 ? 1.0 + .55 * (1 - av / 12) : 1; let rpm = wr * GEAR[this.gear] * GR * FD * 9.549 * spin; rpm = Math.max(rpm, IDLE + this.thr * .40 * RED * (1 - clamp(av / 7, 0, 1)));
    if (!this.shift) { if (rpm > RED * (inp.eco ? .38 : .965) && this.gear < 6) { this.gear++; this.shift = .11; this.shifted = 1; } else if (this.gear > 0 && rpm < (inp.eco ? .19 : this.brk > .2 ? .62 : .50) * RED && wr * GEAR[this.gear - 1] * GR * FD * 9.549 < RED * .9) { this.gear--; this.shift = .07; this.shifted = -1; } }
    this.rpm += (clamp(rpm, IDLE, RED * 1.01) - this.rpm) * Math.min(1, dt * 20);
    this.boosting = inp.boost && this.boost > .01 && this.thr > .3 ? 1 : 0; if (this.boosting) this.boost = Math.max(0, this.boost - dt * .26 * (this.P.bd || 1));
    let Fx = 0; if (!this.shift) Fx = torque(rpm, this.P) * this.kT * GEAR[this.gear] * GR * FD * .90 / this.R * this.thr; if (this.boosting) Fx += 5200 * (this.P.bf || 1); if (this.thr < .05 && av > 2) Fx -= Math.sign(vf) * 700 * GEAR[this.gear] / 1.5; if (this.rev) Fx = vf > -9 ? -4200 * brk : 0;
    const Fb = this.brk * this.m * G * 1.28 * (this.P.bk || 1) * down; const hb = this.hb ? 1 : 0; const lim = mu * Fzr * (hb ? .78 : 1); const Frx = clamp(Fx * (hb ? .42 : 1) - Math.sign(vf) * Fb * .40 - hb * Math.sign(vf) * lim * .10, -lim * .97, lim * .97), Ffx = clamp(-Math.sign(vf) * Fb * .60, -mu * Fzf * .92, mu * Fzf * .92);
    // 횡력 (Pacejka 간이형)
    const pj = (a, B, C) => Math.sin(C * Math.atan(B * a)), dn = Math.max(av, 3); const af = Math.atan2(vs + this.a * this.r, dn) * 1 - this.st * Math.sign(vf || 1), ar = Math.atan2(vs - this.b * this.r, dn);
    const gf = Math.sqrt(Math.max(.05, 1 - (Ffx / (mu * Fzf)) ** 2)), gr = Math.sqrt(Math.max(hb ? .10 : .22, 1 - (Frx / (mu * Fzr)) ** 2)); const ab_ = Math.abs(beta), Ffy = -mu * Fzf * pj(af, 9.5, 1.38) * gf, Fry = -mu * 1.05 * Fzr * pj(ar, 11.5, 1.32) * gr * (hb && av > 6 ? clamp(.52 + av * .0042 + Math.max(0, ab_ - .52) * 1.6, .5, 1.1) : 1);
    const cs = Math.cos(this.st), sn = Math.sin(this.st), drag = this.P.dr * v * v + 190; const ox = this.offr ? 260 * (this.offr - this.grv) + 1300 * this.grv : 0; let Ff = Frx + Ffx * cs - Ffy * sn - Math.sign(vf) * Math.min((drag + ox), Math.abs(vf) * this.m * 4), Fs = Fry + Ffy * cs + Ffx * sn; const Mz = this.a * (Ffy * cs + Ffx * sn) - this.b * Fry;
    const gx = this.grade || 0; Ff -= this.m * G * gx * (Math.abs(vf) > .5 || this.thr > .1 ? 1 : 0);
    const af_ = Ff / this.m, as_ = Fs / this.m; this.ax += (af_ - this.ax) * Math.min(1, dt * 16); this.ay += (as_ - this.ay) * Math.min(1, dt * 16);
    this.vx += (s * af_ + c * as_) * dt; this.vz += (-c * af_ + s * as_) * dt; this.r += Mz / this.Iz * dt; this.r *= Math.exp(-dt * (hb ? .5 + Math.max(0, ab_ - .55) * 9 : 1.7 + Math.max(0, ab_ - .35) * 5));
    if (inp.stb && av > 4) { const w = clamp(vf / L * Math.tan(this.st) / (1 + vf * vf * .0011), -mu * G / av * .95, mu * G / av * .95), k = 1 - Math.exp(-dt * 7); this.r += (w - this.r) * k; const q = this.vx * c + this.vz * s, h = q * (1 - Math.exp(-dt * 2.2)); this.vx -= c * h; this.vz -= s * h; }
    if (av < 4) { const k = 1 - av / 4, tr = vf / L * Math.tan(this.st); this.r = lerp(this.r, tr, Math.min(1, k * dt * 25)); vf = this.vx * s - this.vz * c; vs = this.vx * c + this.vz * s; vs *= 1 - Math.min(1, k * dt * 25); this.vx = s * vf + c * vs; this.vz = -c * vf + s * vs; if (this.thr < .05 && !this.rev && av < .4) { this.vx *= .8; this.vz *= .8; } }
    this.yaw += this.r * dt; this.x += this.vx * dt; this.z += this.vz * dt; this.slipR = Math.abs(ar) * Math.min(1, av / 6) + (spin > 1.02 ? (spin - 1) * .7 : 0); this.slipF = Math.abs(af) * Math.min(1, av / 6); this.whl += vf / this.R * dt * (hb ? .1 : 1); this.vf = vf; this.vs = vs; this.beta = beta; this.after(dt);
  }
  after(dt) { // 벽, 높이, 진행도
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), C = this.city; let off = 0, gv = 0; const hh = []; for (const [a, b] of WP) { const x = this.x + c * a + s * b, z = this.z + s * a - c * b, q = C.surf(x, z); off += q ? 1 : 0; gv += q === 2 ? 1 : 0; hh.push(C.h(x, z)); } this.offr = off; this.grv = gv; const pd = this.pr.d || 0, kb = Math.abs(Math.abs(pd) + .85 - this.tr.w - .6) < .8 && this.tr.cAt[this.pr.i] >= 0 ? 1 : 0; this.kerb = kb; this.yo = (this.yo || 0) + ((off ? -.02 * off / 4 : kb * .025) - (this.yo || 0)) * Math.min(1, dt * 14); const py = this.y; this.y = (hh[0] + hh[1] + hh[2] + hh[3]) / 4 + this.yo; this.bump = (off ? Math.sin(this.dist * 2.3) * .5 + Math.sin(this.dist * 5.1) * .35 : kb ? Math.sin(this.dist * 3.93) * .5 : 0) * Math.min(1, Math.abs(this.vf) / 14); const gd = (hh[0] + hh[1] - hh[2] - hh[3]) / 5.4, rl = (hh[1] + hh[3] - hh[0] - hh[2]) / 3.4; this.grade = (this.grade || 0) + (gd - (this.grade || 0)) * Math.min(1, dt * 18); this.bank = (this.bank || 0) + (rl - (this.bank || 0)) * Math.min(1, dt * 18);
    if (this.free) {
      this.dist += this.vf * dt; this.pr.tx = s; this.pr.tz = -c; let worst = 0, hx = 0, hz = 0; if (C.sd(this.x, this.z) < 3.2) for (const [a, b] of HP) { const x = this.x + c * a * this.half[0] + s * b * this.half[1], z = this.z + s * a * this.half[0] - c * b * this.half[1], e = .12 - C.sd(x, z); if (e > worst) { worst = e; hx = x; hz = z; } }
      if (worst > 0) { const [nx, nz] = C.grad(hx, hz); this.x += nx * worst; this.z += nz * worst; this.bounce(nx, nz, hx, hz, .30); }
      this.posts(s, c);
      return;
    }
    const T = this.tr, p = T.proj(this.x, this.z, this.pr.i, this.pr); let worst = 0, wa = 0; for (const [a, b] of HP) { const lx = a * this.half[0], lf = b * this.half[1], ox = c * lx + s * lf, oz = s * lx - c * lf, d = p.d + (-ox * p.tz + oz * p.tx), e = d > 0 ? d - T.limR[p.i] : -d - T.limL[p.i]; if (e > worst) { worst = e; wa = Math.sign(d); this.hx = this.x + ox; this.hz = this.z + oz; } }
    if (worst > 0) {
      const nx = p.tz * wa, nz = -p.tx * wa; this.x += nx * worst; this.z += nz * worst; const vn = this.vx * nx + this.vz * nz; if (vn < 0) { const im = -vn; this.vx += nx * im * 1.28; this.vz += nz * im * 1.28; const vt = this.vx * p.tx + this.vz * p.tz, loss = Math.min(.5, .008 * im + .10 * dt * 6); this.vx -= p.tx * vt * loss; this.vz -= p.tz * vt * loss; const al = Math.atan2(Math.sin(Math.atan2(p.tx, -p.tz) - this.yaw), Math.cos(Math.atan2(p.tx, -p.tz) - this.yaw)); if (Math.abs(al) < 1.4) this.r = lerp(this.r, clamp(al * 3.0, -2, 2), .35); if (im > .4) { this.hit = Math.max(this.hit, im); this.wallHit = im; } }
    }
    this.posts(s, c); const dir = s * p.tx - c * p.tz; let ds = p.s - this.lastS; if (ds > T.L / 2) ds -= T.L; if (ds < -T.L / 2) ds += T.L; this.dist += ds; this.lastS = p.s; this.wrong = dir < -.3 && Math.abs(this.vf) > 4 ? this.wrong + dt : 0;
  }
  posts(s, c) { const C = this.city;
      C.near(this.x, this.z, o => { if (o.yaw !== undefined) return; const dx = o.x - this.x, dz = o.z - this.z; if (dx * dx + dz * dz > 12) return; const f = dx * s - dz * c, r = dx * c + dz * s, qf = clamp(f, -this.half[1], this.half[1]), qr = clamp(r, -this.half[0] + .1, this.half[0] - .1), ef = f - qf, er = r - qr, l = Math.hypot(ef, er), e = o.r + .06 - l; if (e <= 0) return; let nf, nr; if (l < 1e-3) { nf = 0; nr = -Math.sign(r) || 1; } else { nf = -ef / l; nr = -er / l; } const nx = s * nf + c * nr, nz = -c * nf + s * nr; this.x += nx * e; this.z += nz * e; this.bounce(nx, nz, o.x, o.z, .22); });
  }
  bounce(nx, nz, hx, hz, e) { const vn = this.vx * nx + this.vz * nz; if (vn >= 0) return; const im = -vn; this.vx += nx * im * (1 + e); this.vz += nz * im * (1 + e); const l = Math.min(.4, .008 * im + .004); this.vx *= 1 - l; this.vz *= 1 - l; const rx = hx - this.x, rz = hz - this.z, tq = rx * nz - rz * nx; this.r += clamp(tq * im * .055, -.9, .9); if (im > .4) { this.hit = Math.max(this.hit, im); this.wallHit = Math.max(this.wallHit || 0, im); this.hx = hx; this.hz = hz; } }
}
const WP = [[.85, 1.35], [-.85, 1.35], [.85, -1.35], [-.85, -1.35]];
const HP = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]];
/** 자동 운전(경쟁차, 시연용): 라인 추종 + 앞차 회피 */
export class Driver {
  constructor(o = {}) { this.sk = o.sk || 1; this.off = 0; this.bias = o.bias || 0; this.t = Math.random() * 9; this.inp = { thr: 0, brk: 0, steer: 0, hb: 0, boost: 0 }; }
  think(dt, car, cars, player) {
    const T = car.tr, v = Math.max(4, car.vf), p = car.pr, n = T.n; this.t += dt; const la = 5 + v * .36, i0 = p.i, id = k => (i0 + Math.round(k / T.ds) + n) % n;
    let av = 0, sp = 1e9; for (const o of cars) { if (o === car) continue; let ds = o.dist - car.dist; ds = ((ds % T.L) + T.L * 1.5) % T.L - T.L / 2; const dd = o.pr.d - p.d; if (ds > -4.5 && ds < 10 + Math.max(0, v - o.vf) * 1.6 && Math.abs(dd) < 2.7) { const sg = Math.abs(o.pr.d) > 4.5 ? -Math.sign(o.pr.d) : (dd > 0 ? -1 : 1); av += sg * (ds < 5 ? 1.1 : 2.6) * (1 - clamp(ds / 40, 0, .7)); if (ds > 3.5 && ds < 10 && Math.abs(dd) < 1.7) sp = Math.min(sp, o.vf + (ds - 6) * .7); } }
    this.off += clamp(av - this.off, -dt * 5, dt * 5); const tg = T.at(p.s + la, 0), li = id(la); const D = clamp(T.ln[li] + this.bias * .5 + this.off + Math.sin(this.t * .4) * .25, -T.w + .9, T.w - .9); const tx = tg.x - tg.tz * D, tz = tg.z + tg.tx * D; const s = Math.sin(car.yaw), c = Math.cos(car.yaw), dx = tx - car.x, dz = tz - car.z, f = dx * s - dz * c, r = dx * c + dz * s, k = 2 * r / (f * f + r * r); const L = car.a + car.b, need = Math.atan(L * k) + k * v * v * .0011; const amax = Math.min(.62, Math.atan(L * car.P.mu * G / Math.max(v * v, 36)) + .085); this.inp.steer = clamp(need / amax, -1, 1);
    let rb = 1; if (player && player !== car) { const g = car.dist - player.dist; rb = clamp(1 - Math.sign(g) * Math.max(0, Math.abs(g) - 40) * .0006, .955, 1.03); } const vt = Math.min(T.vt[id(v * .12)] * (this.sk + .022 * Math.sin(this.t * .31 + this.bias * 2.1)) * rb, sp); const e = vt - v; this.inp.thr = clamp(e * .6 + .35, 0, 1); this.inp.brk = e < -1 ? clamp(-e * .22, 0, 1) : 0; if (Math.abs(car.beta || 0) > .16) this.inp.thr *= .4; this.inp.boost = 0;
    if (Math.abs(car.vf) < 1.5 && this.t > 9) car.stuck += dt; else car.stuck = 0; if (car.stuck > 3) { const q = T.at(p.s, 0); car.x = q.x; car.z = q.z; car.yaw = Math.atan2(q.tx, -q.tz); car.stuck = 0; } return this.inp;
  }
}
export function collide(cars, cb) {
  for (let i = 0; i < cars.length; i++)for (let j = i + 1; j < cars.length; j++) {
    const A = cars[i], B = cars[j]; if ((A.x - B.x) ** 2 + (A.z - B.z) ** 2 > 30) continue; let best = 0, bx = 0, bz = 0, pa = 0, pb = 0; for (const a of [1.25, -1.25, 0]) for (const b of [1.25, -1.25, 0]) { const ax = A.x + Math.sin(A.yaw) * a, az = A.z - Math.cos(A.yaw) * a, cx = B.x + Math.sin(B.yaw) * b, cz = B.z - Math.cos(B.yaw) * b, dx = cx - ax, dz = cz - az, d = Math.hypot(dx, dz), e = 1.98 - d; if (e > best && d > .01) { best = e; bx = dx / d; bz = dz / d; pa = a; pb = b; } } if (best <= 0) continue; const h = best / 2 * .8; A.x -= bx * h; A.z -= bz * h; B.x += bx * h; B.z += bz * h; const vn = (B.vx - A.vx) * bx + (B.vz - A.vz) * bz; if (vn < 0) { const J = -vn * .62; A.vx -= bx * J; A.vz -= bz * J; B.vx += bx * J; B.vz += bz * J; const ta = (Math.sin(A.yaw) * bz + Math.cos(A.yaw) * bx) * pa * J * .10, tb = (Math.sin(B.yaw) * bz + Math.cos(B.yaw) * bx) * pb * J * .10; A.r -= clamp(ta, -.5, .5); B.r += clamp(tb, -.5, .5); cb && cb(A, B, -vn, (A.x + B.x) / 2, (A.z + B.z) / 2); }
  }
}
export function park(car, city, cb) { // 주차된 차와의 충돌 (고정 물체)
  city.near(car.x, car.z, p => { if (p.yaw === undefined || p.hide) return; const dx0 = p.x - car.x, dz0 = p.z - car.z; if (dx0 * dx0 + dz0 * dz0 > 26) return; for (const a of [1.25, 0, -1.25]) for (const b of [1.45, .5, -.5, -1.45]) { const ax = car.x + Math.sin(car.yaw) * a, az = car.z - Math.cos(car.yaw) * a, bx = p.x + Math.sin(p.yaw) * b, bz = p.z - Math.cos(p.yaw) * b, dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz), e = 1.93 - d; if (e > 0 && d > .01) { const nx = dx / d, nz = dz / d; car.x += nx * e; car.z += nz * e; const vn = car.vx * nx + car.vz * nz; if (vn < 0) { car.vx -= nx * vn * 1.3; car.vz -= nz * vn * 1.3; car.vx *= .985; car.vz *= .985; car.hit = Math.max(car.hit, -vn); cb && cb(-vn, (ax + bx) / 2, (az + bz) / 2); } } } });
}
