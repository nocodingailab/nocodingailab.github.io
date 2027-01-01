/** 조작 키 설정: 동작마다 키 두 개, 저장, 겹침 교환, 추천 배치 */
export const ACT = [['주행', { left: '왼쪽 조향', right: '오른쪽 조향', gas: '가속', brake: '브레이크·후진', drift: '드리프트', boost: '부스터' }], ['화면과 아이템', { cock: '운전석 시점', cam: '카메라 바꾸기', guide: '노면 화살표', can: '부스터 캔' }], ['진행', { resp: '트랙 복귀', auto: '자동 운전', pause: '일시정지' }]];
export const NAME = Object.assign({}, ...ACT.map(a => a[1]));
const base = { can: ['Digit1', 'Numpad1'], cam: ['KeyV', ''], guide: ['KeyG', ''], resp: ['KeyR', ''], auto: ['KeyO', ''], pause: ['KeyP', ''] };
export const PRESET = {
  def: ['기본', { left: ['ArrowLeft', ''], right: ['ArrowRight', ''], gas: ['Shift', 'ArrowUp'], brake: ['KeyZ', 'ArrowDown'], drift: ['Control', 'KeyX'], boost: ['KeyC', ''], cock: ['Space', ''], ...base }],
  arr: ['방향키', { left: ['ArrowLeft', ''], right: ['ArrowRight', ''], gas: ['ArrowUp', ''], brake: ['ArrowDown', ''], drift: ['Space', ''], boost: ['Shift', ''], cock: ['KeyC', ''], ...base }],
  wasd: ['WASD', { left: ['KeyA', ''], right: ['KeyD', ''], gas: ['KeyW', ''], brake: ['KeyS', ''], drift: ['Space', ''], boost: ['Shift', ''], cock: ['KeyC', ''], ...base }]
};
const LB = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Control: 'Ctrl', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', CapsLock: 'Caps', Lang1: '한/영', Lang2: '한자', PageUp: 'PgUp', PageDown: 'PgDn', NumpadAdd: '숫자판 +', NumpadSubtract: '숫자판 -', NumpadMultiply: '숫자판 *', NumpadDivide: '숫자판 /', NumpadDecimal: '숫자판 .', NumpadEnter: '숫자판 Enter' };
export const label = c => !c ? '' : LB[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, '숫자판 ');
/** 좌우 Shift·Ctrl·Alt 는 같은 키로 봄 */
export const norm = c => c.replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1');
const wa = w => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && (c - 0xAC00) % 28 ? '과' : '와'); };
const DANGER = ['KeyW', 'KeyT', 'KeyN'], copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.slice()]));
export class Keys {
  constructor(store) { this.st = store; const d = copy(PRESET.def[1]), s = store.get('keys', null); if (s && typeof s === 'object') for (const k in d) if (Array.isArray(s[k]) && s[k].every(q => typeof q === 'string')) d[k] = [s[k][0] || '', s[k][1] || '']; this.m = d; }
  act(c) { for (const k in this.m) if (this.m[k].includes(c)) return k; return null; }
  on(K, a) { const [x, y] = this.m[a]; return (x && K[x]) || (y && K[y]) ? 1 : 0; }
  name(a) { const [x, y] = this.m[a]; return label(x || y) || '없음'; }
  save() { this.st.set('keys', this.m); }
  preset(k) { this.m = copy(PRESET[k][1]); this.save(); }
  cur() { return Object.keys(PRESET).find(k => JSON.stringify(PRESET[k][1], Object.keys(this.m).sort()) === JSON.stringify(this.m, Object.keys(this.m).sort())); }
  clear(a, i) { const v = this.m[a]; if (!v[1 - i]) return `${NAME[a]}에는 키가 하나는 있어야 합니다`; v[i] = ''; if (!v[0]) v.reverse(); this.save(); return `${NAME[a]}: 키를 지웠습니다`; }
  /** 키 지정. 다른 동작이 쓰던 키면 서로 바꿈. 반환 [성공, 안내문] */
  set(a, i, c) {
    if (/^F\d|^Meta|^Escape$|^Tab$|^ContextMenu$|^PrintScreen$|^Unidentified$|^$|^Process$/.test(c)) return [0, '이 키는 브라우저나 윈도우가 쓰고 있어 정할 수 없습니다'];
    const n = copy(this.m), old = n[a][i], o = this.act(c); if (o === a) { if (old === c) return [1, `${NAME[a]}: ${label(c)}`]; n[a].reverse(); } else { n[a][i] = c; if (o) { const j = n[o].indexOf(c); n[o][j] = old; if (!n[o][0]) n[o].reverse(); if (!n[o][0]) return [0, `${label(c)} 키는 ${NAME[o]}의 하나뿐인 키입니다. ${NAME[o]}부터 다른 키로 바꿔 주세요`]; } }
    const all = Object.values(n).flat(), bad = DANGER.find(q => all.includes(q)); if (bad && all.includes('Control')) return [0, `Ctrl과 ${label(bad)} 키를 함께 누르면 브라우저 창이 닫히거나 새로 열립니다. 둘 중 하나는 다른 키로 정해 주세요`];
    this.m = n; this.save(); return [1, o && o !== a ? `${NAME[a]}: ${label(c)}. ${wa(NAME[o])} 키를 서로 바꿨습니다 (${NAME[o]}: ${this.name(o)})` : `${NAME[a]}: ${label(c)}`];
  }
}
