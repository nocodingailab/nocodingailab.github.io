// 대사: 말풍선 + 녹음된 음성
const L = { bad: ['저격수다! 창문을 쏴!', '저 건물 사 층이다!', '엄폐해! 빨리 엄폐해!', '흩어져! 흩어져!', '저격수 어디야! 어디 있어!', '아, 배고파! 햄버거 시킬걸!', '엄마한테 출장 간다고 했는데...', '아, 오늘 운세 안 좋았는데...', '엄마가 이런 거 하지 말랬는데...'], push: ['전차 앞으로! 밀어붙여!', '헬기 불러! 빨리!', '저 건물 사 층이다!'], rpg: ['로켓 준비! 발사!'], hide: ['나 없는 거다... 없는 거야...', '아, 다리 저려 죽겠네...'], hurt: ['아야! 진짜 쏘네!', '아파! 아파! 구급차!', '항복! 항복할게!'] };
const HIT = { arm: ['으악! 팔에 맞았다!', '앗! 내 팔!', '아악! 팔! 팔이!'], leg: ['으악! 다리에 맞았다!', '앗! 내 다리!', '아악! 다리! 못 걷겠어!'], die: ['으아악!', '으악!', '아아악!'], moan: ['으윽...'], me: ['윽! 맞았다!', '큭! 저쪽이다!', '으윽! 피해야 돼!'] };
export class Voices {
  constructor(box, snd) { this.box = box; this.snd = snd; this.bk = null; fetch('assets/voice.json').then(r => r.json()).then(d => this.bk = d).catch(() => { }); this.cur = []; this.cd = 0; this.last = ''; this.on = true; }
  clip(c, t, cb = this.bk?.e) { const cl = cb?.[t]; if (!cl) return; c.vi ??= Math.floor(Math.random() * 97); return cl[(c.female ? 'f' : 'm') + c.vi % 2] || cl[Object.keys(cl)[0]]; }
  bubble(c, t, T, o = {}) { const e = document.createElement('div'); e.textContent = t; if (o.hot) e.className = 'hot'; this.box.append(e); this.cur.push({ c, e, t: T, die: o.die }); while (this.cur.length > 3) this.cur.shift().e.remove(); }
  say(c, k, vol) { let t; for (let i = 0; i < 6; i++) { t = L[k][Math.floor(Math.random() * L[k].length)]; if (t !== this.last) break; } this.last = t; const T = 1.7 + t.length * .1; this.cd = T + 1; c.sayT = 11 + Math.random() * 6; this.bubble(c, t, T); const cl = this.clip(c, t + (k === 'hide' ? '~' : '')) || this.clip(c, t); if (cl && this.on && vol >= .05) { this.cs?.stop(); this.cs = this.snd.speech(cl, vol, .16, .97 + c.vi % 7 * .012); } }
  cry(c, k, vol) { const A = HIT[k]; let t = A[Math.floor(Math.random() * A.length)]; if (t === this.lh) t = A[(A.indexOf(t) + 1) % A.length]; this.lh = t; for (let i = this.cur.length - 1; i >= 0; i--) if (this.cur[i].c === c) { this.cur[i].e.remove(); this.cur.splice(i, 1); } this.bubble(c, t, k === 'die' || k === 'moan' ? 1.3 : 2.2, { hot: 1, die: 1 }); c.sayT = 4; this.cd = Math.max(this.cd, 1.4); const cl = this.clip(c, t); if (!cl || !this.on) return; this.cs?.stop(); this.hs1 = this.snd.speech(cl, vol, .3, .96 + c.vi % 7 * .014); }
  me() { const n = performance.now(); if (n - (this.mT || 0) < 5000 || !this.bk?.p || !this.on) return; this.mT = n; const A = HIT.me, b = this.bk.p[A[Math.floor(Math.random() * A.length)]]; b && this.snd.speech(b, .7, 0); }
  hush() { this.cs?.stop(); this.rs?.stop(); }
  radio(t) { if (!this.bk || !this.on) return; const b = this.bk.r[t.replace(/^본부: /, '')]; if (!b) return; this.rs?.stop(); this.rs = this.snd.speech(b, .62, 0); }
  stop() { this.hush(); this.cur.forEach(q => q.e.remove()); this.cur.length = 0; this.cd = 0; }
}
