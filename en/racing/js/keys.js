/** 조작 키 설정: 동작마다 키 두 개, 저장, 겹침 교환, 추천 배치 */
export const ACT = [['Driving', { left: 'Steer left', right: 'Steer right', gas: 'Gas', brake: 'Brake / Reverse', drift: 'Drift', boost: 'Boost' }], ['View and items', { cock: 'Driver’s seat', cam: 'Change camera', guide: 'Road arrows', can: 'Booster can' }], ['Race', { resp: 'Back to track', auto: 'Auto drive', pause: 'Pause' }]];
export const NAME = Object.assign({}, ...ACT.map(a => a[1]));
const base = { can: ['Digit1', 'Numpad1'], cam: ['KeyV', ''], guide: ['KeyG', ''], resp: ['KeyR', ''], auto: ['KeyO', ''], pause: ['KeyP', ''] };
export const PRESET = {
  def: ['Default', { left: ['ArrowLeft', ''], right: ['ArrowRight', ''], gas: ['Shift', 'ArrowUp'], brake: ['KeyZ', 'ArrowDown'], drift: ['Control', 'KeyX'], boost: ['KeyC', ''], cock: ['Space', ''], ...base }],
  arr: ['Arrow keys', { left: ['ArrowLeft', ''], right: ['ArrowRight', ''], gas: ['ArrowUp', ''], brake: ['ArrowDown', ''], drift: ['Space', ''], boost: ['Shift', ''], cock: ['KeyC', ''], ...base }],
  wasd: ['WASD', { left: ['KeyA', ''], right: ['KeyD', ''], gas: ['KeyW', ''], brake: ['KeyS', ''], drift: ['Space', ''], boost: ['Shift', ''], cock: ['KeyC', ''], ...base }]
};
const LB = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Control: 'Ctrl', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', CapsLock: 'Caps', Lang1: 'Han/Eng', Lang2: 'Hanja', PageUp: 'PgUp', PageDown: 'PgDn', NumpadAdd: 'Numpad +', NumpadSubtract: 'Numpad -', NumpadMultiply: 'Numpad *', NumpadDivide: 'Numpad /', NumpadDecimal: 'Numpad .', NumpadEnter: 'Numpad Enter' };
export const label = c => !c ? '' : LB[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Numpad ');
/** 좌우 Shift·Ctrl·Alt 는 같은 키로 봄 */
export const norm = c => c.replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1');
const wa = w => { const c = w.charCodeAt(w.length - 1); return w + ' and '; };
const DANGER = ['KeyW', 'KeyT', 'KeyN'], copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.slice()]));
export class Keys {
  constructor(store) { this.st = store; const d = copy(PRESET.def[1]), s = store.get('keys', null); if (s && typeof s === 'object') for (const k in d) if (Array.isArray(s[k]) && s[k].every(q => typeof q === 'string')) d[k] = [s[k][0] || '', s[k][1] || '']; this.m = d; }
  act(c) { for (const k in this.m) if (this.m[k].includes(c)) return k; return null; }
  on(K, a) { const [x, y] = this.m[a]; return (x && K[x]) || (y && K[y]) ? 1 : 0; }
  name(a) { const [x, y] = this.m[a]; return label(x || y) || 'None'; }
  save() { this.st.set('keys', this.m); }
  preset(k) { this.m = copy(PRESET[k][1]); this.save(); }
  cur() { return Object.keys(PRESET).find(k => JSON.stringify(PRESET[k][1], Object.keys(this.m).sort()) === JSON.stringify(this.m, Object.keys(this.m).sort())); }
  clear(a, i) { const v = this.m[a]; if (!v[1 - i]) return `${NAME[a]} needs at least one key`; v[i] = ''; if (!v[0]) v.reverse(); this.save(); return `${NAME[a]}: key removed`; }
  /** 키 지정. 다른 동작이 쓰던 키면 서로 바꿈. 반환 [성공, 안내문] */
  set(a, i, c) {
    if (/^F\d|^Meta|^Escape$|^Tab$|^ContextMenu$|^PrintScreen$|^Unidentified$|^$|^Process$/.test(c)) return [0, 'Your browser or Windows already uses that key'];
    const n = copy(this.m), old = n[a][i], o = this.act(c); if (o === a) { if (old === c) return [1, `${NAME[a]}: ${label(c)}`]; n[a].reverse(); } else { n[a][i] = c; if (o) { const j = n[o].indexOf(c); n[o][j] = old; if (!n[o][0]) n[o].reverse(); if (!n[o][0]) return [0, `${label(c)} is the only key for ${NAME[o]}. Change ${NAME[o]} first`]; } }
    const all = Object.values(n).flat(), bad = DANGER.find(q => all.includes(q)); if (bad && all.includes('Control')) return [0, `Ctrl and ${label(bad)} together can close or open a browser window. Please change one of them`];
    this.m = n; this.save(); return [1, o && o !== a ? `${NAME[a]}: ${label(c)}. Swapped with ${NAME[o]} (${NAME[o]}: ${this.name(o)})` : `${NAME[a]}: ${label(c)}`];
  }
}
