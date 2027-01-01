// 정비소: 포인트로 사는 부품, 휠, 소모품과 성능 반영
export const PARTS = {
  tire: { name: 'Tires', eff: 'Corner grip', lv: [['Street', 0], ['Sport', 3000], ['Semi-slick', 9000], ['Racing slick', 20000]], note: ['Default', 'Grip +3%', 'Grip +6%', 'Grip +9%'] },
  eng: { name: 'Engine', eff: 'Acceleration, top speed', lv: [['Stock', 0], ['Intake & exhaust', 4000], ['Turbo upgrade', 11000], ['Race engine', 24000]], note: ['Default', 'Power +5%', 'Power +10%', 'Power +16%'] },
  brk: { name: 'Brake', eff: 'Stopping distance', lv: [['Stock', 0], ['Sport pads', 2500], ['Carbon discs', 7500]], note: ['Default', 'Braking +8%', 'Braking +16%'] },
  sus: { name: 'Suspension', eff: 'Steering response, stability', lv: [['Stock', 0], ['Sport dampers', 3000], ['Race dampers', 9000]], note: ['Default', 'Steering +15%, grip +1%', 'Steering +30%, grip +2%'] },
  bst: { name: 'Boost', eff: 'Duration, power', lv: [['Standard tank', 0], ['Large tank', 3500], ['Race tank', 9500]], note: ['Default', 'Duration +25%, power +10%', 'Duration +55%, power +20%'] }
};
export const RIMS = [['Stock wheels', 0], ['Silver 5-spoke', 2000], ['Gold mesh', 4000], ['Turbine 12', 4000], ['Bronze Y6', 6000], ['Aero disc', 8000]];
export const ITEMS = { can: ['Booster can', 600, 'Use while driving: refills the booster'] };
export class Garage {
  constructor(store) { this.st = store; const s = store.get('garage', {}); this.pt = s.pt || 0; this.lv = { tire: 0, eng: 0, brk: 0, sus: 0, bst: 0, ...(s.lv || {}) }; this.own = s.own || [0]; this.rim = s.rim || 0; this.it = { can: s.it?.can ?? 1 }; { const o = s.lv || {}, back = [0, 2000, 8000][o.arm | 0] + Math.max(0, (s.it?.kit ?? 1) - 1) * 800; delete this.lv.arm; if (back > 0) { this.pt += back; this.back = back; } } /* v1.1까지 팔던 차체 보강과 수리 키트는 포인트로 돌려줌 */ for (const k in PARTS) this.lv[k] = Math.max(0, Math.min(PARTS[k].lv.length - 1, this.lv[k] | 0)); if (this.back) this.save(); }
  save() { this.st.set('garage', { pt: this.pt, lv: this.lv, own: this.own, rim: this.rim, it: this.it }); }
  earn(n) { this.pt += Math.max(0, Math.round(n)); this.save(); }
  pay(n) { if (this.pt < n) return false; this.pt -= n; return true; }
  buyPart(k) { const n = PARTS[k].lv[this.lv[k] + 1]; if (!n || !this.pay(n[1])) return false; this.lv[k]++; this.save(); return true; }
  buyRim(i) { if (!this.own.includes(i)) { if (!this.pay(RIMS[i][1])) return false; this.own.push(i); } this.rim = i; this.save(); return true; }
  buyItem(k) { if (this.it[k] >= 9 || !this.pay(ITEMS[k][1])) return false; this.it[k]++; this.save(); return true; }
  use(k) { if (!this.it[k]) return false; this.it[k]--; this.save(); return true; }
  /** 기본 제원에 부품 효과를 더한 내 차 제원 */
  tune(P) { const l = this.lv; return { ...P, mu: P.mu * (1 + [0, .03, .06, .09][l.tire] + [0, .01, .02][l.sus]), tq: P.tq * (1 + [0, .05, .10, .16][l.eng]), bk: 1 + [0, .08, .16][l.brk], sr: 1 + [0, .15, .30][l.sus], bd: 1 / (1 + [0, .25, .55][l.bst]), bf: 1 + [0, .10, .20][l.bst] }; }
}
