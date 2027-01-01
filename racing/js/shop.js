// 정비소: 포인트로 사는 부품, 휠, 소모품과 성능 반영
export const PARTS = {
  tire: { name: '타이어', eff: '코너 접지력', lv: [['스트리트', 0], ['스포츠', 3000], ['세미 슬릭', 9000], ['레이싱 슬릭', 20000]], note: ['기본', '접지 +3%', '접지 +6%', '접지 +9%'] },
  eng: { name: '엔진', eff: '가속, 최고 속도', lv: [['순정', 0], ['흡배기 튜닝', 4000], ['터보 보강', 11000], ['레이스 엔진', 24000]], note: ['기본', '출력 +5%', '출력 +10%', '출력 +16%'] },
  brk: { name: '브레이크', eff: '제동 거리', lv: [['순정', 0], ['스포츠 패드', 2500], ['카본 디스크', 7500]], note: ['기본', '제동력 +8%', '제동력 +16%'] },
  sus: { name: '서스펜션', eff: '핸들 반응, 안정감', lv: [['순정', 0], ['스포츠 댐퍼', 3000], ['레이스 댐퍼', 9000]], note: ['기본', '조향 반응 +15%, 접지 +1%', '조향 반응 +30%, 접지 +2%'] },
  bst: { name: '부스터', eff: '지속 시간, 힘', lv: [['기본 탱크', 0], ['확장 탱크', 3500], ['레이스 탱크', 9500]], note: ['기본', '지속 +25%, 힘 +10%', '지속 +55%, 힘 +20%'] }
};
export const RIMS = [['순정 휠', 0], ['실버 5 스포크', 2000], ['골드 메시', 4000], ['터빈 12', 4000], ['브론즈 Y6', 6000], ['에어로 디스크', 8000]];
export const ITEMS = { can: ['부스터 충전 캔', 600, '주행 중 사용: 부스터를 가득 채움'] };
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
