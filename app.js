'use strict';
(() => {
/* ===== 기본 도구 ===== */
const N = 40;                       // 단어장 묶음 크기
const LK = 'toeic-vocab-web-v1';    // 저장 키 (1차 버전과 같은 키를 써서 기록을 이어 씀)
const GOALS = [10, 20, 30, 40, 50, 60, 80, 100];
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ds = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ds(new Date());
const addD = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ds(new Date(y, m - 1, d + n)); };
const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plain = s => String(s).replace(/[\[\]]/g, '');
const hl = s => esc(s).replace(/\[(.+?)\]/, '<mark>$1</mark>');
const parts = k => k.split(/[,;]/).map(x => x.replace(/\(.*?\)/g, '').trim()).filter(Boolean);
const norm = s => String(s).toLowerCase().replace(/[‘’`]/g, "'").replace(/[.,!?;:"]/g, '').replace(/\s+/g, ' ').trim();
const DOW = '일월화수목금토';
const POSK = {'n.':'명사','v.':'동사','adj.':'형용사','adv.':'부사','prep.':'전치사','conj.':'접속사','pron.':'대명사','int.':'감탄사'};
const IC = {
  spk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  slow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16c0-4 3.6-7 8-7s8 3 8 7z"/><path d="M20 14h1.5a1.5 1.5 0 0 0 0-3H20"/><path d="M7 16v2M17 16v2"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
};
const spk = (id, k) => `<button class="spk" data-act="say" data-id="${esc(id)}" data-k="${k}" aria-label="${k === 'e' ? '예문 듣기' : '발음 듣기'}">${IC.spk}</button>`;
function lev(a, b) { let p = Array.from({length: b.length + 1}, (_, j) => j); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }

/* ===== 단어 데이터 ===== */
let W = [], BY = {}, GROUPS = 0;
const groupWords = i => W.slice(i * N, i * N + N);
const target = w => { const m = w.ex.match(/\[(.+?)\]/); return m ? m[1] : w.en; };
const chunksOf = w => target(w).split(/\s+/).filter(Boolean);

/* ===== 저장 ===== */
const DEF = {v: 2, goal: 40, extraStep: 10, auto: true, rate: 1, voice: '', sfx: true, cardsFirst: true, days: [], goalDays: [], log: {}, setsDone: [], today: null};
let S = {meta: {...DEF}, rec: {}};
const isDate = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const idList = a => Array.isArray(a) ? [...new Set(a.filter(id => typeof id === 'string' && BY[id]))] : [];
function sanitize() {
  const m = S.meta;
  if (!GOALS.includes(+m.goal)) m.goal = 40; else m.goal = +m.goal;
  if (![5, 10, 20, 30].includes(+m.extraStep)) m.extraStep = 10; else m.extraStep = +m.extraStep;
  for (const k of ['auto', 'sfx', 'cardsFirst']) if (typeof m[k] !== 'boolean') m[k] = DEF[k];
  if (![0.8, 1, 1.2].includes(+m.rate)) m.rate = 1; else m.rate = +m.rate;
  if (typeof m.voice !== 'string') m.voice = '';
  m.days = Array.isArray(m.days) ? m.days.filter(isDate) : [];
  m.goalDays = Array.isArray(m.goalDays) ? m.goalDays.filter(isDate) : [];
  m.setsDone = Array.isArray(m.setsDone) ? m.setsDone.filter(Number.isInteger) : [];
  const lg = {}, cut = addD(today(), -120);
  if (m.log && typeof m.log === 'object') for (const d in m.log) { const x = m.log[d]; if (isDate(d) && d >= cut && x && typeof x === 'object') lg[d] = {n: +x.n || 0, r: +x.r || 0, rc: +x.rc || 0}; }
  m.log = lg;
  // 기록: 단어 id(영단어 소문자)별 간격 반복 정보
  const r = {};
  for (const id in S.rec) {
    const x = S.rec[id];
    if (BY[id] && x && isDate(x.d)) r[id] = {ef: Math.max(1.3, +x.ef || 2.5), n: Math.max(0, +x.n || 0), iv: Math.max(0, +x.iv || 0), d: x.d, w: +x.w || 0, c: +x.c || 0, l: isDate(x.l) ? x.l : x.d, ...(x.k ? {k: 1} : {})};
  }
  S.rec = r;
  // 오늘의 진행: 1차 버전(Day 묶음) 기록을 새 형식으로 옮김
  let t = m.today;
  if (t && (typeof t !== 'object' || !isDate(t.date))) t = null;
  if (t && !Array.isArray(t.batch)) {
    const b = Number.isInteger(t.set) && t.set >= 0 ? W.slice(t.set * N, t.set * N + N).map(w => w.id) : [];
    t = {date: t.date, batch: b, seen: t.cards ? b.slice() : b.slice(0, +t.ci || 0), ok: t.ok, rv: t.rv, extra: 0};
  }
  if (t) { t.batch = idList(t.batch); t.seen = idList(t.seen); t.ok = idList(t.ok); t.rv = idList(t.rv); t.extra = Math.max(0, Math.min(500, +t.extra || 0)); }
  m.today = t;
  m.v = 2;
}
function save() { try { localStorage.setItem(LK, JSON.stringify(S)); } catch (e) { toast('기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'); } }
function load() { try { const j = JSON.parse(localStorage.getItem(LK) || 'null'); if (j && j.meta) { S.meta = {...DEF, ...j.meta}; S.rec = j.rec && typeof j.rec === 'object' ? j.rec : {}; } } catch (e) {} sanitize(); }
const logToday = () => { const t = today(); return S.meta.log[t] || (S.meta.log[t] = {n: 0, r: 0, rc: 0}); };

/* ===== 간격 반복 (SM-2) =====
   q: 5 = 바로 맞힘, 3 = 힌트나 재시도 후 맞힘, 1 = 틀림 */
function sm2(r, q) {
  if (q >= 3) { r.iv = r.n === 0 ? 1 : r.n === 1 ? (q === 5 ? 6 : 3) : Math.round(r.iv * r.ef); r.n++; }
  else { r.n = 0; r.iv = 1; }
  r.ef = Math.max(1.3, Math.round((r.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))) * 100) / 100);
  r.d = addD(today(), r.iv);
}
const state = id => { const r = S.rec[id]; return !r ? '' : r.iv >= 21 ? 'm' : 'l'; };
function dueLabel(id) { const r = S.rec[id]; if (!r) return ''; const n = dayNum(r.d) - dayNum(today()); return n <= 0 ? '오늘 다시' : n === 1 ? '내일 복습' : n < 30 ? n + '일 뒤 복습' : Math.round(n / 30) + '달 뒤 복습'; }

/* ===== 오늘의 진행 =====
   하루 목표 = 새로 맞힐 단어 수. 목표를 채우면 추가 어휘로 더 배울 수 있음. */
const unseen = () => { const T = S.meta.today, inB = new Set(T ? T.batch : []); return W.filter(w => !S.rec[w.id] && !inB.has(w.id)); };
function fillBatch() {
  const T = S.meta.today, want = S.meta.goal + T.extra;
  if (T.batch.length < want) { const add = unseen().slice(0, want - T.batch.length).map(w => w.id); T.batch.push(...add); }
  for (let i = T.batch.length - 1; i >= 0 && T.batch.length > want; i--) {
    const id = T.batch[i];
    if (!T.ok.includes(id) && !T.seen.includes(id) && !S.rec[id]) T.batch.splice(i, 1);
  }
}
function ensureToday() {
  const t = today();
  if (!S.meta.today || S.meta.today.date !== t) { S.meta.today = {date: t, batch: [], seen: [], ok: [], rv: [], extra: 0}; }
  fillBatch();
}
function dueList() { const t = today(), rv = S.meta.today.rv; return Object.keys(S.rec).filter(id => S.rec[id].d <= t && !rv.includes(id) && !S.rec[id].k).sort((a, b) => S.rec[a].d < S.rec[b].d ? -1 : 1); }
const newLeft = () => { const T = S.meta.today; return T.batch.filter(id => !T.ok.includes(id)); };
const cardsLeft = () => { const T = S.meta.today; return S.meta.cardsFirst ? T.batch.filter(id => !T.seen.includes(id) && !T.ok.includes(id) && !S.rec[id]) : []; };
const goalPct = () => Math.round(S.meta.today.ok.length / S.meta.goal * 100);
function streak() { const s = new Set(S.meta.days); let d = today(), n = 0; if (!s.has(d)) d = addD(d, -1); while (s.has(d)) { n++; d = addD(d, -1); } return n; }
function wrongIds() { return Object.keys(S.rec).filter(id => S.rec[id].w > 0).sort((a, b) => (S.rec[a].iv - S.rec[b].iv) || (S.rec[b].w - S.rec[a].w)); }
const weakWrong = () => wrongIds().filter(id => S.rec[id].iv < 21);
function accuracy(days) { let r = 0, c = 0; for (let i = 0; i < days; i++) { const x = S.meta.log[addD(today(), -i)]; if (x) { r += x.r; c += x.rc; } } return r ? Math.round(c / r * 100) : null; }

/* ===== 효과음 (기기에서 바로 만든 짧은 소리) ===== */
let AC = null;
function ac() {
  try { if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); } if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; }
}
function tone(f, t0, dur, type, vol) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function sfx(kind) {
  if (!S.meta.sfx) return;
  if (kind === 'key') tone(1500 + Math.random() * 300, 0, 0.035, 'sine', 0.05);
  else if (kind === 'chunk') tone(1046, 0, 0.09, 'triangle', 0.08);
  else if (kind === 'ok') { tone(784, 0, 0.13, 'triangle', 0.13); tone(1175, 0.09, 0.2, 'triangle', 0.13); }
  else if (kind === 'bad') { tone(240, 0, 0.16, 'square', 0.05); tone(180, 0.12, 0.22, 'square', 0.05); }
  else if (kind === 'hint') tone(660, 0, 0.08, 'sine', 0.07);
  else if (kind === 'goal') [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, 0.25, 'triangle', 0.12));
}

/* ===== 발음 ===== */
const hasWeb = () => { try { return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'; } catch (e) { return false; } };
let voices = [], curU = null;
function loadVoices() { try { voices = hasWeb() ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : []; } catch (e) { voices = []; } if (W.length) renderSettings(); }
function pickVoice() {
  return voices.find(v => v.voiceURI === S.meta.voice)
    || voices.find(v => /^en[-_]US/i.test(v.lang) && v.localService)
    || voices.find(v => /^en[-_]US/i.test(v.lang)) || voices[0] || null;
}
function toast(msg) { const n = $('#toast'); n.textContent = msg; n.hidden = false; clearTimeout(n._t); n._t = setTimeout(() => { n.hidden = true; }, 4500); }
function speak(text, manual, rate) {
  if (!hasWeb()) { if (manual) toast('이 브라우저는 소리 읽기를 지원하지 않아요. 크롬에서 열어 주세요.'); return; }
  try {
    const ss = window.speechSynthesis;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(plain(text));
    const v = pickVoice();
    u.lang = v ? v.lang : 'en-US';
    if (v) u.voice = v;
    u.rate = rate || S.meta.rate || 1;
    let started = false;
    u.onstart = () => { started = true; };
    u.onerror = e => { if (manual && e && e.error !== 'interrupted' && e.error !== 'canceled') toast('소리를 재생하지 못했어요 (' + e.error + ').'); };
    curU = u;
    ss.speak(u);
    try { if (ss.paused) ss.resume(); } catch (e) {}
    if (manual) setTimeout(() => { if (!started && !ss.speaking) toast(voices.length ? '소리가 안 들리면 무음 모드와 미디어 볼륨을 확인해 주세요.' : '영어 목소리를 찾지 못했어요. 휴대폰 설정의 텍스트 음성 변환(TTS)에서 영어 음성을 설치해 주세요.'); }, 1800);
  } catch (e) { if (manual) toast('소리를 재생하지 못했어요.'); }
}
const say = (id, k, manual, rate) => { const w = BY[id]; if (w) speak(k === 'e' ? w.ex : k === 't' ? target(w) : w.en, manual, rate); };

/* ===== 학습 세션 ===== */
let Q = null;
const study = $('#study'), stage = $('#stage'), sfoot = $('#sfoot');
function openStudy() { if (study.hidden) { study.hidden = false; document.body.style.overflow = 'hidden'; } }
function closeStudy() { Q = null; study.hidden = true; document.body.style.overflow = ''; try { hasWeb() && speechSynthesis.cancel(); } catch (e) {} render(); }
function bar(f, t) { $('#progI').style.width = Math.round(Math.min(1, f) * 100) + '%'; $('#cnt').textContent = t; }
function go() {
  ensureToday(); save();
  const rv = dueList();
  if (rv.length) return startQuiz('review', rv.slice(0, 50));
  const cl = cardsLeft();
  if (cl.length) return startCards(cl);
  const left = newLeft();
  if (left.length) return startQuiz('new', left);
  closeStudy();
}
function nextStep() {
  ensureToday(); const T = S.meta.today, n = dueList().length;
  if (n) return T.rv.length ? `복습 이어 하기 (${n}개)` : `복습 ${n}개 먼저 하기`;
  if (cardsLeft().length) return T.seen.length ? '새 단어 카드 이어 보기' : `새 단어 ${newLeft().length}개 시작`;
  const l = newLeft().length;
  if (l) return T.ok.length || T.seen.length ? `빈칸 쓰기 이어 하기 (${l}개 남음)` : `새 단어 ${l}개 시작`;
  return '';
}
function startCards(ids) { Q = {kind: 'cards', list: ids, idx: 0, flip: false}; openStudy(); renderCard(); }
function startQuiz(kind, ids) { Q = {kind, queue: shuf(ids), total: ids.length, done: 0, first: 0, missed: new Set(), graded: new Set(), wrongList: [], cur: null}; openStudy(); nextQ(); }

/* --- 새 단어 카드 --- */
function renderCard() {
  const id = Q.list[Q.idx], w = BY[id], n = Q.list.length;
  bar(Q.idx / n, `${Q.idx + 1} / ${n}`);
  stage.innerHTML = `<p class="qlabel">새 단어 카드</p>
  <div class="card tall" data-act="flip" role="button" tabindex="0" aria-label="카드 뒤집기">
    <div class="wrow"><p class="word" lang="en">${esc(w.en)}</p>${spk(id, 'w')}</div>
    <div class="pos">${esc(w.pos)} ${esc(POSK[w.pos] || '')}</div>
    ${Q.flip ? `<div class="back"><p class="ko">${esc(w.ko)}</p><div class="exrow"><p class="ex" lang="en">${hl(w.ex)}</p>${spk(id, 'e')}</div><p class="exko">${esc(w.exko)}</p></div>` : `<p class="hint">카드를 누르면 뜻과 예문이 보여요</p>`}
  </div>
  <div class="links"><button class="link" data-act="known">이미 아는 단어예요</button><button class="link" data-act="skipCards">카드 건너뛰고 바로 문제 풀기</button></div>`;
  sfoot.innerHTML = `<button class="btn ghost" data-act="prev" ${Q.idx ? '' : 'disabled'}>이전</button><button class="btn" data-act="${Q.flip ? 'next' : 'flip'}">${Q.flip ? (Q.idx === n - 1 ? '카드 끝' : '다음') : '뜻 보기'}</button>`;
  if (!Q.flip && S.meta.auto) speak(w.en);
}
function markSeen(id) { const T = S.meta.today; if (!T.seen.includes(id)) T.seen.push(id); }
function cardMove(d) {
  if (d < 0) { if (Q.idx > 0) { Q.idx--; Q.flip = false; renderCard(); } return; }
  markSeen(Q.list[Q.idx]); save();
  if (Q.idx < Q.list.length - 1) { Q.idx++; Q.flip = false; renderCard(); return; }
  cardsEnd();
}
function cardsEnd() {
  bar(1, '카드 끝');
  stage.innerHTML = `<div class="card tall"><p class="qlabel">카드를 다 봤어요</p><p class="word kr">이제 예문 빈칸에 직접 써 볼게요</p><p class="mute">틀린 단어는 몇 문제 뒤에 다시 나오고, 내일 복습에도 나와요.</p></div>`;
  sfoot.innerHTML = `<button class="btn" data-act="go">빈칸 쓰기 시작</button>`;
}
function markKnown(id) {
  const t = today();
  S.rec[id] = {ef: 2.5, n: 3, iv: 60, d: addD(t, 60), w: 0, c: 0, l: t, k: 1};
  const T = S.meta.today; T.batch = T.batch.filter(x => x !== id); fillBatch(); save();
}

/* --- 빈칸 쓰기 (덩어리별 입력칸) --- */
function hlKo(w) {
  const s = w.exko;
  for (const p of parts(w.ko)) {
    const k = p.replace(/(하다|되다|시키다|다)$/, '').replace(/\s+/g, '');
    for (const L of [k.length, 3, 2]) {
      if (L < 2 || L > k.length) continue;
      const i = s.indexOf(k.slice(0, L));
      if (i >= 0) return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + L)) + '</mark>' + esc(s.slice(i + L));
    }
  }
  return esc(s);
}
function nextQ() {
  if (!Q.queue.length) return finish();
  const w = BY[Q.queue[0]], ch = chunksOf(w);
  Q.cur = {id: w.id, ch, vals: ch.map(() => ''), rev: ch.map(() => 0), answered: false, msg: '', hm: 0, hints: 0, heard: 0, retry: 0, ok: false, info: false, focus: 0};
  renderQ();
}
function qLabel(w) { return {review: '복습', new: '새 단어', drill: '다시 풀기', extra: '추가 어휘'}[Q.kind] || ''; }
function quizBar() {
  if (Q.kind === 'new') { const T = S.meta.today, g = S.meta.goal + T.extra; bar(T.ok.length / g, `${T.ok.length} / ${g}`); }
  else bar(Q.done / Q.total, `${Q.done} / ${Q.total}`);
}
function shapeHtml(c) {
  return c.ch.map((wd, k) => '<span class="slot">' + [...wd].map((ch, i) => '<i>' + (i < c.rev[k] || !/[a-z]/i.test(ch) ? esc(ch) : '') + '</i>').join('') + '</span>').join('')
    + `<span class="slotn">${c.ch.join('').replace(/[^a-z]/gi, '').length}글자${c.ch.length > 1 ? ` · ${c.ch.length}덩어리` : ''}</span>`;
}
function renderQ() {
  const c = Q.cur, w = BY[c.id];
  quizBar();
  const ans = target(w), m = w.ex.match(/^(.*?)\[(.+?)\](.*)$/) || ['', w.ex + ' ', ans, ''];
  const base = norm(ans) !== norm(w.en), pk = POSK[w.pos] || w.pos;
  const tip = c.answered
    ? (base ? `${pk} · ${esc(w.ko)} · 기본형은 <b lang="en">${esc(w.en)}</b>이고, 이 문장에서는 <b lang="en">${esc(ans)}</b>로 써요.` : `${pk} · ${esc(w.ko)}`)
    : `${pk} · ` + (c.hm ? `뜻: ${esc(w.ko)}` : (base ? '문장에 맞게 형태를 바꿔 써야 해요.' : '기본형 그대로 써요.'));
  let chips;
  if (!c.answered) {
    chips = c.ch.map((wd, k) => {
      const good = norm(c.vals[k]) === norm(wd);
      return `<span class="fill${good ? ' ok' : ''}"><input class="cin" data-k="${k}" type="text" lang="en" style="width:${Math.max(3, wd.length + 1)}ch" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="${k === c.ch.length - 1 ? 'done' : 'next'}" aria-label="빈칸 ${k + 1}${c.ch.length > 1 ? ' / ' + c.ch.length : ''}" value="${esc(c.vals[k])}"${good ? ' data-good="1"' : ''}></span>`;
    }).join(' ');
  } else chips = c.ch.map(wd => `<span class="fill ${c.ok ? 'ok' : 'bad'}">${esc(wd)}</span>`).join(' ');
  const wc = weakWrong().length, r = S.rec[w.id];
  let html = `<div class="card tq${c.answered ? (c.ok ? ' isok' : ' isbad') : ''}">
    <div class="tqtop"><span class="tag">${esc(qLabel(w))}</span>${r && r.w ? `<span class="tag warn">틀린 적 ${r.w}번</span>` : ''}${c.answered ? `<span class="tag due">${esc(dueLabel(w.id))}</span>` : ''}</div>
    <p class="kos">${hlKo(w)}</p>
    <p class="big" lang="en">${esc(m[1])}${chips}${esc(m[3])}</p>
    ${!c.answered ? `<div class="shape" aria-hidden="true">${shapeHtml(c)}</div>` : ''}
    <p class="tip">${tip}</p>
    ${c.msg ? `<p class="msg" role="status">${esc(c.msg)}</p>` : ''}
    ${c.answered && !c.ok && c.vals.join('').trim() ? `<p class="mute" style="margin:0">내가 쓴 답: <s lang="en">${esc(c.vals.join(' ').trim())}</s></p>` : ''}
    ${c.answered ? `<p class="fbt2 ${c.ok ? 'ok' : 'bad'}" role="status">${c.ok ? (c.hints || c.heard || c.retry ? '정답이에요. 힌트나 재시도를 써서 조금 일찍 다시 나와요.' : '정답이에요.') : '틀린 단어는 몇 문제 뒤와 내일 복습에 다시 나와요.'}</p>` : ''}
  </div>`;
  if (c.info) html += infoHtml(w);
  if (!c.answered) {
    const canLetter = c.ch.some((wd, k) => c.rev[k] < wd.length - 1);
    html += `<div class="hints"><button class="hbtn" data-act="hint" ${c.hm && !canLetter ? 'disabled' : ''}>힌트${c.hints ? ` (${c.hints})` : ''}</button><button class="hbtn" data-act="heard">듣고 쓰기</button><button class="hbtn" data-act="info">단어 정보</button></div>`;
  } else {
    html += `<div class="tools"><button class="tool" data-act="info" aria-pressed="${c.info}">단어 정보</button><button class="tool" data-act="wrongTab">오답 노트${wc ? ` <em>${wc}</em>` : ''}</button>${Q.kind === 'new' || Q.kind === 'extra' ? `<button class="tool" data-act="knownQ">이미 아는 단어</button>` : ''}</div>`;
  }
  stage.innerHTML = html;
  sfoot.innerHTML = c.answered
    ? `<button class="bigbtn slow" data-act="slow" data-id="${esc(w.id)}">${IC.slow}<span>느리게 듣기</span></button><button class="bigbtn again" data-act="say" data-id="${esc(w.id)}" data-k="e">${IC.spk}<span>다시 듣기</span></button><button class="bigbtn nextq" data-act="qnext">${IC.next}<span>다음 문제</span></button>`
    : `<button class="btn ghost" data-act="idk">모르겠어요</button><button class="btn" data-act="check">확인</button>`;
  if (!c.answered) focusInput(c.focus);
  else { const q = sfoot.querySelector('[data-act=qnext]'); if (q) try { q.focus({preventScroll: true}); } catch (e) {} }
}
function infoHtml(w) {
  const r = S.rec[w.id];
  return `<div class="card info"><div class="wrow"><p class="word sm" lang="en">${esc(w.en)}</p>${spk(w.id, 'w')}</div>
    <div class="pos">${esc(w.pos)} ${esc(POSK[w.pos] || '')}</div><p class="ko">${esc(w.ko)}</p>
    <div class="exrow"><p class="ex" lang="en">${hl(w.ex)}</p>${spk(w.id, 'e')}</div><p class="exko">${esc(w.exko)}</p>
    ${r ? `<p class="mute sm">맞힘 ${r.c}번 · 틀림 ${r.w}번 · ${esc(dueLabel(w.id))}</p>` : '<p class="mute sm">처음 보는 단어예요.</p>'}</div>`;
}
function focusInput(k) {
  const ins = $$('#stage .cin'); if (!ins.length) return;
  const i = ins[Math.min(k, ins.length - 1)];
  try { i.focus({preventScroll: true}); i.setSelectionRange(i.value.length, i.value.length); } catch (e) {}
}
function grabTyped() { if (!Q || !Q.cur || Q.cur.answered) return; $$('#stage .cin').forEach(i => { Q.cur.vals[+i.dataset.k] = i.value; }); }
function onType(inp) {
  const c = Q && Q.cur; if (!c || c.answered) return;
  const k = +inp.dataset.k;
  // 띄어쓰기를 치면 다음 덩어리 칸으로 넘김
  if (/\s/.test(inp.value) && k < c.ch.length - 1) {
    const [a, ...rest] = inp.value.split(/\s+/); inp.value = a;
    const nx = $$('#stage .cin')[k + 1]; if (nx && rest.join('')) nx.value = rest.join(' ');
    grabTyped(); c.focus = k + 1; focusInput(k + 1); checkLive(); return;
  }
  sfx('key');
  c.vals[k] = inp.value;
  checkLive();
}
function checkLive() {
  const c = Q.cur, ins = $$('#stage .cin');
  let allGood = true;
  ins.forEach(i => {
    const k = +i.dataset.k, good = norm(i.value) === norm(c.ch[k]);
    if (good && !i.dataset.good) { i.dataset.good = '1'; i.parentNode.classList.add('ok'); if (c.ch.length > 1) sfx('chunk'); if (document.activeElement === i) { const nx = ins.find(x => !x.dataset.good); if (nx) { c.focus = +nx.dataset.k; focusInput(c.focus); } } }
    else if (!good && i.dataset.good) { delete i.dataset.good; i.parentNode.classList.remove('ok'); }
    if (!good) allGood = false;
  });
  if (allGood) { grabTyped(); setTimeout(() => { if (Q && Q.cur === c && !c.answered) finishQ(true); }, 160); }
}
function submitType() {
  const c = Q && Q.cur; if (!c || c.answered) return;
  grabTyped();
  const w = BY[c.id], a = norm(c.vals.join(' ')), b = norm(target(w));
  if (!a) { c.msg = '단어를 써 주세요'; renderQ(); return; }
  if (a === b) return finishQ(true);
  if (!c.retry) {
    if (a === norm(w.en) && b !== norm(w.en)) { c.retry = 1; c.msg = '기본형이에요. 문장에 맞게 형태를 바꿔 써 보세요'; sfx('hint'); renderQ(); return; }
    if (b.length >= 4 && lev(a, b) <= (b.length >= 9 ? 2 : 1)) { c.retry = 1; c.msg = '철자가 조금 달라요. 한 번 더 써 보세요'; sfx('hint'); renderQ(); return; }
  }
  finishQ(false);
}
function useHint() {
  const c = Q.cur; grabTyped(); sfx('hint');
  if (!c.hm) { c.hm = 1; c.hints++; c.msg = ''; renderQ(); return; }
  // 아직 덜 맞힌 덩어리에서 글자 하나씩 공개
  let k = c.ch.findIndex((wd, i) => norm(c.vals[i]) !== norm(wd) && c.rev[i] < wd.length - 1);
  if (k < 0) k = c.ch.findIndex((wd, i) => c.rev[i] < wd.length - 1);
  if (k < 0) return;
  c.rev[k]++; const pre = c.ch[k].slice(0, c.rev[k]);
  if (!c.vals[k].toLowerCase().startsWith(pre.toLowerCase())) c.vals[k] = pre;
  c.hints++; c.focus = k; c.msg = ''; renderQ();
}
function finishQ(ok) {
  const c = Q.cur; c.answered = true; c.ok = ok; c.msg = ''; c.info = false;
  const w = BY[c.id];
  record(w, ok, ok && (c.hints || c.heard || c.retry));
  Q.queue.shift();
  if (ok) { Q.done++; if (!Q.missed.has(w.id)) Q.first++; }
  else { Q.missed.add(w.id); if (!Q.wrongList.includes(w.id)) Q.wrongList.push(w.id); Q.queue.splice(Math.min(Q.queue.length, 4), 0, w.id); }
  const T = S.meta.today, goalNow = Q.kind === 'new' && ok && T.ok.length === S.meta.goal;
  sfx(goalNow ? 'goal' : ok ? 'ok' : 'bad');
  if (goalNow) toast('오늘 목표를 채웠어요.');
  renderQ();
  setTimeout(() => { if (Q && Q.cur === c) speak(S.meta.auto ? w.ex : target(w)); }, S.meta.sfx ? 380 : 0);
}
function record(w, ok, soft) {
  const t = today(), T = S.meta.today, L = logToday();
  const r = S.rec[w.id] || (S.rec[w.id] = {ef: 2.5, n: 0, iv: 0, d: t, w: 0, c: 0, l: t});
  delete r.k;
  r.l = t;
  if (ok) r.c++; else r.w++;
  if (Q.kind === 'drill') { if (!ok) sm2(r, 1); }
  else if (!Q.graded.has(w.id)) {
    Q.graded.add(w.id);
    sm2(r, ok ? (soft ? 3 : 5) : 1);
    if (Q.kind === 'review') { L.r++; if (ok && !soft) L.rc++; }
  }
  if (ok && Q.kind === 'new' && T.batch.includes(w.id) && !T.ok.includes(w.id)) { T.ok.push(w.id); L.n++; }
  if (ok && Q.kind === 'review' && !T.rv.includes(w.id)) T.rv.push(w.id);
  if (!S.meta.days.includes(t)) S.meta.days.push(t);
  if (T.ok.length >= S.meta.goal && !S.meta.goalDays.includes(t)) S.meta.goalDays.push(t);
  save();
}
const rowHtml = (w, extra) => `<div class="row"><i class="dot ${state(w.id)}"></i><div class="t"><div class="en" lang="en">${esc(w.en)} <span class="pos">${esc(w.pos)}</span></div><div class="ko">${esc(w.ko)}</div></div>${extra || ''}${spk(w.id, 'w')}</div>`;
function finish() {
  const T = S.meta.today, k = Q.kind, met = T.ok.length >= S.meta.goal, left = newLeft().length;
  bar(1, '완료');
  const title = {review: '복습을 마쳤어요', new: met ? '오늘 목표를 채웠어요' : '빈칸 쓰기를 마쳤어요', drill: '다시 풀기를 마쳤어요'}[k];
  const big = k === 'new' ? `${goalPct()}%` : `${Q.first} / ${Q.total}`;
  const sub = k === 'new' ? `오늘 새 단어 ${T.ok.length}개 · 목표 ${S.meta.goal}개` : '처음 보자마자 맞힌 단어 수예요.';
  stage.innerHTML = `<div class="card"><p class="qlabel">${title}</p><p class="word kr">${big}</p><p style="margin:0">${sub}</p>${k === 'new' ? `<p class="mute sm" style="margin:0">처음 보자마자 맞힌 단어 ${Q.first} / ${Q.total}</p>` : ''}</div>
    ${Q.wrongList.length ? `<p class="qlabel">틀렸던 단어 ${Q.wrongList.length}개 · 내일 복습에 다시 나와요</p><div>${Q.wrongList.map(id => rowHtml(BY[id])).join('')}</div>` : ''}`;
  const ns = nextStep();
  let btn;
  if (ns) btn = `<button class="btn" data-act="go">${esc(ns)}</button>`;
  else if (!left && unseen().length) btn = `<button class="btn" data-act="extra">추가 어휘 ${S.meta.extraStep}개</button>`;
  sfoot.innerHTML = `<button class="btn ghost" data-act="close">홈으로</button>${btn || ''}`;
}

/* ===== 화면 ===== */
let view = 'home'; const LV = {q: '', set: -1, st: 'all'};
function render() {
  if (!W.length) return;
  ensureToday();
  for (const v of ['home', 'wrong', 'list', 'stats']) $('#v-' + v).hidden = v !== view;
  $$('nav.tabs button').forEach(b => { if (b.dataset.v === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const wc = weakWrong().length; $('#wrongCount').textContent = wc ? String(wc) : ''; $('#wrongCount').hidden = !wc;
  if (view === 'home') renderHome(); else if (view === 'wrong') renderWrong(); else if (view === 'list') renderList(); else renderStats();
}
function ring(pct) {
  const C = 2 * Math.PI * 42, f = Math.min(100, pct) / 100;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" class="rbg"/><circle cx="50" cy="50" r="42" class="rfg${pct >= 100 ? ' full' : ''}" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg><b>${pct}<small>%</small></b>`;
}
function renderHome() {
  const T = S.meta.today, now = new Date(), st = streak();
  $('#dateLine').textContent = `${now.getMonth() + 1}월 ${now.getDate()}일 (${DOW[now.getDay()]})`;
  // 연속 학습: 최근 7일
  const days = new Set(S.meta.days), gd = new Set(S.meta.goalDays);
  let row = '';
  for (let i = 6; i >= 0; i--) {
    const d = addD(today(), -i), dw = DOW[new Date(...d.split('-').map((x, j) => j === 1 ? x - 1 : +x)).getDay()];
    const cls = gd.has(d) ? 'goal' : days.has(d) ? 'did' : '';
    row += `<li class="${cls}${i === 0 ? ' now' : ''}"><span class="dd">${cls ? IC.check : ''}</span><small>${i === 0 ? '오늘' : dw}</small></li>`;
  }
  $('#streakN').textContent = st ? `${st}일` : '시작 전';
  $('#week').innerHTML = row;
  // 목표 카드
  const pct = goalPct(), acc = accuracy(7);
  $('#acc').textContent = acc === null ? '복습 정답률 · 아직 없어요' : `복습 정답률 ${acc}% · 최근 7일`;
  $('#goalN').textContent = S.meta.goal;
  $('#ring').innerHTML = ring(pct);
  $('#ring').setAttribute('aria-label', `오늘 목표 달성률 ${pct}%`);
  const n = dueList().length, cnt = S.meta.goal + T.extra;
  const steps = [
    {t: '복습', s: n ? `${n}개 남음` : (T.rv.length ? `완료 · ${T.rv.length}개` : '오늘은 없어요'), d: !n},
    {t: '새 단어', s: `${T.ok.length} / ${cnt}${T.extra ? ` (추가 ${T.extra})` : ''}`, d: !newLeft().length && T.batch.length > 0}
  ];
  $('#steps').innerHTML = steps.map((x, i) => `<li class="${x.d ? 'done' : ''}"><span class="num">${x.d ? IC.check : i + 1}</span><b>${x.t}</b><span>${esc(x.s)}</span></li>`).join('');
  const ns = nextStep(), more = unseen().length;
  let btns = '';
  if (ns) btns = `<button class="btn" data-act="go">${esc(ns)}</button>`;
  else if (more) btns = `<button class="btn star" data-act="extra">★ 추가 어휘 ${S.meta.extraStep}개</button>`;
  else btns = `<button class="btn" disabled>모든 단어를 배웠어요</button>`;
  const wc = weakWrong().length;
  if (!ns && wc) btns += `<button class="btn ghost" data-act="drillWrong">오답 ${Math.min(wc, 40)}개 다시 풀기</button>`;
  $('#homeBtns').innerHTML = btns;
  $('#chips').innerHTML = T.batch.map(id => `<span class="chip${T.ok.includes(id) ? ' ok' : ''}" lang="en">${esc(BY[id].en)}</span>`).join('');
  // 내 어휘력
  const recs = Object.values(S.rec), learned = recs.length, mast = recs.filter(r => r.iv >= 21).length, rest = W.length - learned;
  $('#vLearned').textContent = learned; $('#vMast').textContent = mast; $('#vTotal').textContent = W.length;
  $('#vBar').innerHTML = `<i class="m" style="width:${(mast / W.length * 100).toFixed(1)}%"></i><i class="l" style="width:${((learned - mast) / W.length * 100).toFixed(1)}%"></i>`;
  if (rest > 0) { const met = T.ok.length >= S.meta.goal, end = addD(today(), Math.ceil(rest / S.meta.goal) - (met ? 0 : 1)), [, m, d] = end.split('-'); $('#vEta').textContent = `하루 ${S.meta.goal}개씩이면 ${+m}월 ${+d}일쯤 모든 단어를 한 번씩 배워요.`; }
  else $('#vEta').textContent = '모든 단어를 한 번씩 배웠어요. 이제 복습으로 오래 기억하게 만들어요.';
  renderSettings();
}
function renderGoalPick() {
  $('#goalPick').innerHTML = GOALS.map(g => `<button data-act="setGoal" data-g="${g}" aria-pressed="${g === S.meta.goal}">${g}</button>`).join('');
}
function renderSettings() {
  $('#optAuto').checked = !!S.meta.auto;
  $('#optSfx').checked = !!S.meta.sfx;
  $('#optCards').checked = !!S.meta.cardsFirst;
  $('#optRate').value = String(S.meta.rate);
  $('#optExtra').value = String(S.meta.extraStep);
  const sel = $('#optVoice');
  sel.innerHTML = '<option value="">자동 (미국 영어)</option>' + voices.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  sel.value = voices.some(v => v.voiceURI === S.meta.voice) ? S.meta.voice : '';
  $('#sndStat').textContent = !hasWeb() ? '이 브라우저는 소리 읽기를 지원하지 않아요.' : voices.length ? `영어 목소리 ${voices.length}개를 찾았어요.` : '영어 목소리를 찾는 중이에요.';
}
function renderWrong() {
  const ids = wrongIds();
  if (!ids.length) { $('#wrongBtn').innerHTML = ''; $('#wrongList').innerHTML = '<p class="empty">아직 틀린 단어가 없어요.</p>'; return; }
  const weak = weakWrong();
  $('#wrongBtn').innerHTML = weak.length ? `<button class="btn" data-act="drillWrong">덜 익힌 오답 ${Math.min(weak.length, 40)}개 다시 풀기</button>` : '';
  $('#wrongList').innerHTML = `<h3>${ids.length}개 · 덜 익힘 ${weak.length}개</h3>` + ids.map(id => rowHtml(BY[id], `<span class="badge">틀림 ${S.rec[id].w}</span>`)).join('');
}
function renderList() {
  const recs = Object.keys(S.rec).length;
  $('#listLead').textContent = `${W.length}단어 중 ${recs}개를 배웠어요. 아래 순서대로 새 단어가 나와요.`;
  $('#setsel').innerHTML = [-1, ...Array.from({length: GROUPS}, (_, i) => i)].map(i => `<button data-act="lset" data-s="${i}" aria-pressed="${LV.set === i}">${i < 0 ? '전체' : `${i * N + 1}–${Math.min(W.length, i * N + N)}`}</button>`).join('');
  $('#stsel').innerHTML = [['all', '전체'], ['', '안 배움'], ['l', '익히는 중'], ['m', '외움']].map(([k, t]) => `<button data-act="lst" data-k="${k}" aria-pressed="${LV.st === k}">${t}</button>`).join('');
  renderRows();
}
function renderRows() {
  const q = LV.q.trim().toLowerCase();
  let ws = LV.set >= 0 ? groupWords(LV.set) : W;
  if (LV.st !== 'all') ws = ws.filter(w => state(w.id) === LV.st);
  if (q) ws = ws.filter(w => w.en.toLowerCase().includes(q) || w.ko.includes(q));
  $('#listBtn').innerHTML = LV.set >= 0 && !q ? `<button class="btn ghost" data-act="drillSet">이 묶음 단어로 빈칸 쓰기</button>` : '';
  const shown = ws.slice(0, 300);
  $('#listRows').innerHTML = ws.length ? shown.map(w => rowHtml(w)).join('') + (ws.length > shown.length ? `<p class="empty">${ws.length - shown.length}개가 더 있어요. 묶음을 고르거나 검색해 주세요.</p>` : '') : '<p class="empty">찾는 단어가 없어요.</p>';
}
function renderStats() {
  const recs = Object.values(S.rec), m = recs.filter(r => r.iv >= 21).length, acc = accuracy(30);
  $('#statsLead').textContent = `${W.length}단어 중 ${recs.length}개를 배웠어요.`;
  $('#kpis').innerHTML = [[streak(), '일 연속', 1], [S.meta.goalDays.length, '일 목표 달성'], [m, '개 외움'], [acc === null ? '—' : acc + '%', '복습 정답률 (30일)']].map(([v, t, h]) => `<div class="kpi${h ? ' hot' : ''}"><b>${v}</b><span>${t}</span></div>`).join('');
  // 최근 7일 학습량
  let mx = 1; const past = [];
  for (let i = 6; i >= 0; i--) { const d = addD(today(), -i), x = S.meta.log[d] || {n: 0, r: 0}; past.push([d, x.n, x.r]); mx = Math.max(mx, x.n + x.r); }
  $('#week7').innerHTML = past.map(([d, n, r]) => `<div class="vb"><span class="vbv">${n + r || ''}</span><span class="vbc"><i class="r" style="height:${r / mx * 100}%"></i><i class="n" style="height:${n / mx * 100}%"></i></span><small>${d === today() ? '오늘' : +d.slice(8) + '일'}</small></div>`).join('');
  // 앞으로 7일 복습 예정
  const fut = []; let fx = 1; const t = today();
  for (let i = 0; i < 7; i++) { const d = addD(t, i); const c = recs.filter(r => !r.k && (i === 0 ? r.d <= d : r.d === d)).length; fut.push([d, c]); fx = Math.max(fx, c); }
  $('#due7').innerHTML = fut.map(([d, c], i) => `<div class="vb"><span class="vbv">${c || ''}</span><span class="vbc"><i class="f" style="height:${c / fx * 100}%"></i></span><small>${i === 0 ? '오늘' : i === 1 ? '내일' : +d.slice(8) + '일'}</small></div>`).join('');
  const days = new Set(S.meta.days), gd = new Set(S.meta.goalDays); let c = '';
  for (let i = 27; i >= 0; i--) { const d = addD(t, -i); c += `<i class="${gd.has(d) ? 'goal' : days.has(d) ? 'on' : ''}${i === 0 ? ' now' : ''}" title="${d}"></i>`; }
  $('#cal').innerHTML = c;
  $('#bars').innerHTML = Array.from({length: GROUPS}, (_, i) => {
    const ws = groupWords(i), k = ws.filter(w => S.rec[w.id] && S.rec[w.id].n >= 2).length, p = Math.round(k / ws.length * 100), seen = ws.filter(w => S.rec[w.id]).length;
    return `<div class="bar${p === 100 ? ' done' : ''}"><span>${i * N + 1}–</span><span class="track"><i style="width:${p}%"></i></span><span>${seen ? p + '%' : '—'}</span></div>`;
  }).join('');
}

/* ===== 백업 ===== */
function exportData() {
  const blob = new Blob([JSON.stringify({app: 'toeic-vocab', v: 2, saved: new Date().toISOString(), ...S}, null, 1)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `toeic-vocab-backup-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importData(file) {
  if (!file || file.size > 3e6) { toast('불러올 수 없는 파일이에요.'); return; }
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const j = JSON.parse(fr.result);
      if (!j || j.app !== 'toeic-vocab' || !j.meta || typeof j.rec !== 'object') throw 0;
      if (!confirm('지금 기록을 이 파일의 기록으로 바꿀까요?')) return;
      S = {meta: {...DEF, ...j.meta}, rec: j.rec}; sanitize(); save(); render(); toast('기록을 불러왔어요.');
    } catch (e) { toast('이 앱에서 내보낸 기록 파일이 아니에요.'); }
  };
  fr.readAsText(file);
}

/* ===== 이벤트 ===== */
document.addEventListener('click', e => {
  ac();                              // 첫 터치 때 효과음 준비 (휴대폰 정책)
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const a = el.dataset.act, c = Q && Q.cur;
  if (a === 'say') { e.stopPropagation(); say(el.dataset.id, el.dataset.k, true); return; }
  if (a === 'slow') { say(el.dataset.id, 'e', true, 0.65); return; }
  if (a === 'sndTest') { sfx('ok'); setTimeout(() => speak('Welcome to the meeting.', true), 350); return; }
  if (a === 'tab') { view = el.dataset.v; render(); window.scrollTo(0, 0); }
  else if (a === 'go') go();
  else if (a === 'close') closeStudy();
  else if (a === 'flip') { if (Q && Q.kind === 'cards') { Q.flip = !Q.flip; renderCard(); } }
  else if (a === 'next') cardMove(1);
  else if (a === 'prev') cardMove(-1);
  else if (a === 'known') {
    if (!Q || Q.kind !== 'cards') return;
    const id = Q.list[Q.idx]; markKnown(id); Q.list.splice(Q.idx, 1);
    toast(`${BY[id].en}: 아는 단어로 빼고 다음 단어를 넣었어요.`);
    const add = cardsLeft().filter(x => !Q.list.includes(x)); Q.list.push(...add);
    if (!Q.list.length || Q.idx >= Q.list.length) { Q.idx = Math.max(0, Q.list.length - 1); if (!Q.list.length) return go(); cardsEnd(); return; }
    Q.flip = false; renderCard();
  }
  else if (a === 'skipCards') { const T = S.meta.today; T.batch.forEach(markSeen); save(); go(); }
  else if (a === 'check') submitType();
  else if (a === 'idk') { if (c && !c.answered) { grabTyped(); finishQ(false); } }
  else if (a === 'hint') { if (c && !c.answered) useHint(); }
  else if (a === 'heard') { if (c && !c.answered) { grabTyped(); if (!c.heard) { c.heard = 1; c.msg = '듣기 힌트를 썼어요. 들리는 대로 써 보세요.'; renderQ(); } say(c.id, 'e', true, 0.8); } }
  else if (a === 'info') { if (c) { grabTyped(); c.info = !c.info; renderQ(); } }
  else if (a === 'wrongTab') { closeStudy(); view = 'wrong'; render(); window.scrollTo(0, 0); }
  else if (a === 'knownQ') {
    if (!c || !c.answered) return;
    const r = S.rec[c.id]; if (r) { r.iv = 60; r.n = Math.max(r.n, 3); r.d = addD(today(), 60); r.k = 1; }
    Q.queue = Q.queue.filter(x => x !== c.id); save();
    toast('아는 단어로 표시했어요. 두 달 뒤에 한 번만 확인해요.'); nextQ();
  }
  else if (a === 'qnext') nextQ();
  else if (a === 'extra') { ensureToday(); S.meta.today.extra += S.meta.extraStep; fillBatch(); save(); go(); }
  else if (a === 'editGoal') { const p = $('#goalPick'); p.hidden = !p.hidden; if (!p.hidden) renderGoalPick(); }
  else if (a === 'setGoal') { S.meta.goal = +el.dataset.g; fillBatch(); save(); $('#goalPick').hidden = true; render(); toast(`하루 목표를 ${S.meta.goal}개로 바꿨어요.`); }
  else if (a === 'drillWrong') { const ids = weakWrong().slice(0, 40); if (ids.length) startQuiz('drill', ids); }
  else if (a === 'drillSet' && LV.set >= 0) startQuiz('drill', groupWords(LV.set).map(w => w.id));
  else if (a === 'lset') { LV.set = +el.dataset.s; renderList(); }
  else if (a === 'lst') { LV.st = el.dataset.k; renderList(); }
  else if (a === 'export') exportData();
  else if (a === 'import') $('#importFile').click();
});
stage.addEventListener('input', e => { if (e.target.classList.contains('cin')) onType(e.target); });
stage.addEventListener('focusin', e => { if (e.target.classList.contains('cin') && Q && Q.cur) Q.cur.focus = +e.target.dataset.k; });
document.addEventListener('keydown', e => {
  if (study.hidden || !Q || e.isComposing) return;
  if (e.key === 'Escape') { closeStudy(); return; }
  if (Q.kind === 'cards') {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (Q.flip) cardMove(1); else { Q.flip = true; renderCard(); } }
    else if (e.key === 'ArrowRight') cardMove(1); else if (e.key === 'ArrowLeft') cardMove(-1);
    return;
  }
  const c = Q.cur; if (!c) return;
  if (!c.answered && e.key === 'Backspace' && e.target.classList && e.target.classList.contains('cin') && !e.target.value && +e.target.dataset.k > 0) { e.preventDefault(); c.focus = +e.target.dataset.k - 1; focusInput(c.focus); return; }
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (c.answered) { nextQ(); return; }
  const k = e.target.dataset ? +e.target.dataset.k : NaN, ins = $$('#stage .cin');
  if (Number.isInteger(k) && k < ins.length - 1 && !ins[k + 1].value) { c.focus = k + 1; focusInput(k + 1); return; }
  submitType();
});
$('#q').addEventListener('input', e => { LV.q = e.target.value; renderRows(); });
$('#optAuto').addEventListener('change', e => { S.meta.auto = e.target.checked; save(); });
$('#optSfx').addEventListener('change', e => { S.meta.sfx = e.target.checked; save(); if (S.meta.sfx) sfx('ok'); });
$('#optCards').addEventListener('change', e => { S.meta.cardsFirst = e.target.checked; save(); render(); });
$('#optRate').addEventListener('change', e => { S.meta.rate = +e.target.value; save(); });
$('#optExtra').addEventListener('change', e => { S.meta.extraStep = +e.target.value; save(); render(); });
$('#optVoice').addEventListener('change', e => { S.meta.voice = e.target.value; save(); speak('Hello, welcome to the meeting.', true); });
$('#importFile').addEventListener('change', e => { importData(e.target.files[0]); e.target.value = ''; });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && study.hidden && W.length) render(); });

/* ===== 시작 ===== */
// 화면(index.html)과 코드(app.js)의 버전이 다르면 예전 파일이 섞여 있는 것이므로 한 번 새로 받음
const APPV = '4';
function repairBox(msg) {
  const box = $('#homeBtns'); if (!box) return;
  box.innerHTML = `<p class="err">${esc(msg)}</p><button class="btn" id="repairBtn">새 버전으로 다시 불러오기</button>`;
  $('#repairBtn').addEventListener('click', repair);
}
function repair() {
  const done = () => location.reload();
  try {
    Promise.all([
      'caches' in window ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : null,
      'serviceWorker' in navigator ? navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))) : null
    ]).then(done, done);
  } catch (e) { done(); }
}
if (document.documentElement.dataset.v !== APPV) {
  let tried = false; try { tried = sessionStorage.getItem('vocab-fix') === APPV; sessionStorage.setItem('vocab-fix', APPV); } catch (e) {}
  if (!tried) { repair(); return; }
  repairBox('예전 파일과 새 파일이 섞여 있어요. 아래 버튼을 눌러 주세요. 학습 기록은 지워지지 않아요.');
  return;
}
window.addEventListener('error', () => { if (!W.length) repairBox('화면을 여는 중에 문제가 생겼어요. 아래 버튼을 눌러 주세요. 학습 기록은 지워지지 않아요.'); });
fetch('words.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(data => {
  const seen = new Set();
  W = (Array.isArray(data) ? data : []).filter(x => x && typeof x.en === 'string' && typeof x.ex === 'string' && /\[.+?\]/.test(x.ex) && !seen.has(x.en.toLowerCase()) && seen.add(x.en.toLowerCase()))
    .map((x, i) => ({id: x.en.toLowerCase(), en: x.en, pos: String(x.pos || ''), ko: String(x.ko || ''), ex: x.ex, exko: String(x.exko || ''), set: Math.floor(i / N)}));
  if (!W.length) throw new Error('empty');
  W.forEach(w => { BY[w.id] = w; });
  GROUPS = Math.ceil(W.length / N);
  load();
  ensureToday(); save();
  render();
}).catch(err => {
  if (W.length) { repairBox('화면을 그리는 중에 문제가 생겼어요 (' + (err && err.message || err) + '). 아래 버튼을 눌러 주세요. 학습 기록은 지워지지 않아요.'); return; }
  $('#streakN').textContent = '';
  $('#homeBtns').innerHTML = '<p class="err">단어를 못 불러왔어요. words.json 파일이 index.html과 같은 곳에 있는지 확인해 주세요. PC에서 파일을 바로 열면 동작하지 않고, GitHub Pages 주소로 열어야 해요.</p>';
});
if (hasWeb()) { loadVoices(); try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) {} setTimeout(loadVoices, 1500); }
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !reloaded && study.hidden) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => r.update()).catch(() => {});
}
})();
