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
const DEF = {v: 2, goal: 40, extraStep: 10, mix: 30, auto: true, rate: 1, voice: '', sfx: true, cardsFirst: true, days: [], goalDays: [], log: {}, setsDone: [], today: null};
let S = {meta: {...DEF}, rec: {}};
const isDate = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const MIN = 60000, RE_MAX = 3;
const idList = a => Array.isArray(a) ? [...new Set(a.filter(id => typeof id === 'string' && BY[id]))] : [];
function sanitize() {
  const m = S.meta;
  if (!GOALS.includes(+m.goal)) m.goal = 40; else m.goal = +m.goal;
  if (![5, 10, 20, 30].includes(+m.extraStep)) m.extraStep = 10; else m.extraStep = +m.extraStep;
  if (![0, 20, 30, 50].includes(+m.mix)) m.mix = 30; else m.mix = +m.mix;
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
  if (t) { t.batch = idList(t.batch); t.seen = idList(t.seen); t.ok = idList(t.ok); t.rv = idList(t.rv); t.extra = Math.max(0, Math.min(500, +t.extra || 0));
    const seen = new Set(), lim = Date.now() + 30 * MIN;
    t.learn = (Array.isArray(t.learn) ? t.learn : []).filter(x => x && BY[x.id] && Number.isFinite(+x.due) && !seen.has(x.id) && seen.add(x.id))
      .map(x => ({id: x.id, due: Math.min(+x.due, lim), n: Math.max(0, Math.min(RE_MAX, Math.floor(+x.n) || 0)), k: ['new', 'review', 'drill', 'extra'].includes(x.k) ? x.k : 'review'})); }
  m.today = t;
  m.v = 2;
}
function save() { try { localStorage.setItem(LK, JSON.stringify(S)); } catch (e) { toast('기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'); } }
function load() { try { const j = JSON.parse(localStorage.getItem(LK) || 'null'); if (j && j.meta) { S.meta = {...DEF, ...j.meta}; S.rec = j.rec && typeof j.rec === 'object' ? j.rec : {}; } } catch (e) {} sanitize(); }
const logToday = () => { const t = today(); return S.meta.log[t] || (S.meta.log[t] = {n: 0, r: 0, rc: 0}); };

/* ===== 간격 반복 (SM-2를 바꿔 씀) =====
   q: 5 = 힌트 없이 바로 맞힘, 3 = 힌트나 재시도 후 맞힘, 1 = 틀림
   바로 맞힘: 최소 30일 뒤, 그다음부터는 간격 × 쉬움 정도 (최대 1년)
   힌트로 맞힘: 내일 → 3일 → 간격의 1.2배 / 틀림: 내일 */
const MASTER = 60;                  // 다음 복습이 두 달 이상 뒤면 '외움'
function sm2(r, q) {
  if (q === 5) { r.iv = Math.min(365, Math.max(30, Math.round(r.iv * r.ef))); r.n++; }
  else if (q >= 3) { r.iv = r.n === 0 ? 1 : r.n === 1 ? 3 : Math.min(365, Math.max(3, Math.round(r.iv * 1.2))); r.n++; }
  else { r.n = 0; r.iv = 1; }
  r.ef = Math.max(1.3, Math.round((r.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))) * 100) / 100);
  r.d = addD(today(), r.iv);
}
const state = id => { const r = S.rec[id]; return !r ? '' : r.iv >= MASTER ? 'm' : 'l'; };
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
  if (!S.meta.today || S.meta.today.date !== t) { S.meta.today = {date: t, batch: [], seen: [], ok: [], rv: [], extra: 0, learn: []}; }
  fillBatch();
}
function dueList() { const t = today(), rv = S.meta.today.rv; return Object.keys(S.rec).filter(id => S.rec[id].d <= t && !rv.includes(id) && !S.rec[id].k).sort((a, b) => S.rec[a].d < S.rec[b].d ? -1 : 1); }
const newLeft = () => { const T = S.meta.today; return T.batch.filter(id => !T.ok.includes(id) && !inLearn(id)); };

/* ===== 오늘 다시 보기 =====
   틀리거나 힌트를 쓴 단어는 바로 반복하지 않고 몇 분 뒤에 한 번 더 나와요.
   틀림 3분 · 힌트 2번 이상(듣기 힌트 포함) 5분 · 힌트 1번(또는 고쳐 쓰기) 8분. 한 단어는 하루 최대 3번까지 다시 나와요. */
const learnL = () => S.meta.today.learn;
const inLearn = id => learnL().some(x => x.id === id);
const dropLearn = id => { const L = learnL(), i = L.findIndex(x => x.id === id); if (i >= 0) L.splice(i, 1); };
function learnGap(c, ok) { if (!ok) return 3; if (c.heard || c.hints >= 2) return 5; if (c.hints || c.retry) return 8; return 0; }
const learnDue = () => { const t = Date.now(); return learnL().filter(x => x.due <= t).sort((a, b) => a.due - b.due); };
const learnNext = () => learnL().reduce((m, x) => !m || x.due < m.due ? x : m, null);
const minsLeft = ms => Math.max(1, Math.ceil(ms / MIN));
const cardsLeft = () => { const T = S.meta.today; return S.meta.cardsFirst ? T.batch.filter(id => !T.seen.includes(id) && !T.ok.includes(id) && !S.rec[id]) : []; };
const goalPct = () => Math.round(S.meta.today.ok.length / S.meta.goal * 100);
function streak() { const s = new Set(S.meta.days); let d = today(), n = 0; if (!s.has(d)) d = addD(d, -1); while (s.has(d)) { n++; d = addD(d, -1); } return n; }
function wrongIds() { return Object.keys(S.rec).filter(id => S.rec[id].w > 0).sort((a, b) => (S.rec[a].iv - S.rec[b].iv) || (S.rec[b].w - S.rec[a].w)); }
const weakWrong = () => wrongIds().filter(id => S.rec[id].iv < MASTER);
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
function closeStudy() { stopWait(); Q = null; study.hidden = true; document.body.style.overflow = ''; try { hasWeb() && speechSynthesis.cancel(); } catch (e) {} render(); }
function bar(f, t) { $('#progI').style.width = Math.round(Math.min(1, f) * 100) + '%'; $('#cnt').textContent = t; }
/* 새 단어를 먼저 하고, 기한이 된 복습은 새 단어 사이에 일정 비율(기본 30%)로 섞어 냄.
   비율보다 많이 밀린 복습은 다음 판이나 '남은 복습'으로 넘어감. */
const mixCount = left => Math.min(dueList().length, Math.ceil(left * S.meta.mix / 100));
function mixIn(newIds, rvIds) {
  const a = shuf(newIds), b = rvIds.slice(), n = a.length + b.length, at = new Set();
  for (let j = 0; j < b.length; j++) at.add(Math.min(n - 1, Math.floor((j + 0.5) * n / b.length)));
  const out = [];
  for (let i = 0; i < n; i++) out.push((at.has(i) && b.length) || !a.length ? b.shift() : a.shift());
  return out;
}
function go() {
  ensureToday(); save();
  const cl = cardsLeft();
  if (cl.length) return startCards(cl);
  const left = newLeft(), rv = dueList();
  if (left.length) return startQuiz('new', left, rv.slice(0, mixCount(left.length)));
  if (rv.length) return startQuiz('review', rv.slice(0, 50));
  if (learnL().length) return startQuiz('learn', []);
  closeStudy();
}
function nextStep() {
  ensureToday(); const T = S.meta.today, n = dueList().length;
  const l = newLeft().length, m = l ? mixCount(l) : 0, mx = m ? ` · 복습 ${m}개 섞임` : '';
  if (cardsLeft().length) return (T.seen.length ? '새 단어 카드 이어 보기' : `새 단어 ${l}개 시작`) + mx;
  if (l) { return (T.ok.length || T.seen.length ? `빈칸 쓰기 이어 하기 (${l}개 남음)` : `새 단어 ${l}개 시작`) + mx; }
  if (n) return `남은 복습 ${n}개 하기`;
  const L = learnL().length;
  if (L) { const d = learnDue().length; return d ? `다시 볼 단어 ${d}개 풀기` : `다시 볼 단어 ${L}개 · ${minsLeft(learnNext().due - Date.now())}분 뒤`; }
  return '';
}
function startCards(ids) { Q = {kind: 'cards', list: ids, idx: 0, flip: false}; openStudy(); renderCard(); }
function startQuiz(kind, ids, rv) { rv = rv || []; Q = {kind, queue: rv.length ? mixIn(ids, rv) : shuf(ids), rvSet: new Set(rv), rvDone: 0, total: ids.length + rv.length, done: 0, first: 0, missed: new Set(), graded: new Set(), wrongList: [], cur: null, reDone: 0}; openStudy(); nextQ(); }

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
  <div class="links"><button class="link" data-act="known">이미 아는 단어예요</button><button class="link" data-act="skipCards">바로 문제 풀기</button></div>`;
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
  sfoot.innerHTML = `<button class="btn" data-act="go">문제 풀기</button>`;
}
function markKnown(id) {
  const t = today();
  S.rec[id] = {ef: 2.5, n: 3, iv: 60, d: addD(t, 60), w: 0, c: 0, l: t, k: 1};
  const T = S.meta.today; T.batch = T.batch.filter(x => x !== id); fillBatch(); save();
}

/* --- 빈칸 쓰기 (덩어리별 입력칸) --- */
/* 한글 문장에서 영어 단어에 해당하는 말 찾기 (초록 표시)
   단어장 뜻과 문장 속 표현이 다른 단어는 HK에 직접 적어 둠 */
const HK = {"department": "영업부", "authorize": "승인할", "access": "출입증", "respond": "답해", "convey": "전해", "reschedule": "변경할", "outline": "개괄한다", "recommend": "권해", "opinion": "제 생각에는", "resign": "사직했다", "allocate": "배정했다", "tax": "판매세", "financial": "재무", "publicity": "관심", "endorse": "광고한다", "boost": "늘었다", "apologize": "죄송합니다", "prompt": "빠른", "membership": "연회비", "patience": "기다려 주셔서", "eligible": "대상", "legal": "법무팀", "settle": "계산을 마쳤다", "confidential": "극비", "negotiable": "협의 가능", "expiration": "유효 기한", "maintenance": "보수 작업", "batch": "생산분", "stock": "품절", "supply": "재고", "expedite": "앞당겨", "destination": "여행지", "venue": "행사장", "host": "개최한다", "catering": "음식 제공", "currency": "환전", "challenge": "과제", "accept": "받습니다", "bargain": "싸게 산 물건", "affordable": "저렴한", "cooperation": "협조해", "verify": "인증해", "safety": "보안경", "first aid": "구급상자", "medical": "병가", "break": "쉽시다", "regarding": "관련하여", "provided that": "끝냈다면", "subsequent": "이후", "fitness": "피트니스", "hungry": "배가 고파서", "worldwide": "전 세계적으로", "completion": "완공", "equip": "갖춰져", "excursion": "당일 여행", "misplace": "어디 뒀는지 잃어버려서", "kit": "구급상자 세트", "introductory": "가입 기념", "enjoyable": "즐겁게", "paraphrase": "바꾸어 표현해", "unless": "하지 않으시면"};
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hg = ch => { const c = ch ? ch.charCodeAt(0) - 0xAC00 : -1; return c >= 0 && c < 11172 ? c : -1; };
// 꾸미는 꼴(흐린, 넓은, 잠든)을 줄기로: 흐리, 넓, 잠드
function adnStem(p) {
  if (/[은는]$/.test(p) && p.length > 1) return p.slice(0, -1);
  const c = hg(p[p.length - 1]);
  return c >= 0 && c % 28 === 4 ? p.slice(0, -1) + String.fromCharCode(0xAC00 + c - 4) : p;
}
function hlFind(s, w) {
  const o = HK[w.id];
  if (o) { const i = s.indexOf(o); if (i >= 0) return [i, o.length]; }
  const raw = parts(w.ko).map(p => p.replace(/[~∼…]/g, '').trim()).filter(Boolean);
  const s1 = raw.map(p => p.replace(/(하다|되다|시키다|받다|당하다|다)$/, '').trim()).filter(Boolean);
  // 1) 뜻 그대로 (뜻에 띄어쓰기가 있는 곳은 붙여 써도 됨)
  for (const p of s1) {
    const k = p.replace(/\s+/g, '');
    if (k.length < 2 && !(hg(k) >= 0 && hg(k) % 28)) continue;
    const m = s.match(new RegExp(p.split(/\s+/).map(escRe).join('\\s*')));
    if (m) return [m.index, m[0].length];
  }
  // 2) 동사·형용사가 활용된 말: 알리다 → 알려, 다루다 → 다뤄, 돕다 → 도와, 흐린 → 흐렸
  if (/^(v|adj)/.test(w.pos)) for (const p0 of raw) {
    const k = (/다$/.test(p0) ? p0.replace(/(하다|되다|시키다|받다|당하다|다)$/, '') : adnStem(p0)).replace(/\s+/g, '');
    if (!k.length || hg(k[k.length - 1]) < 0) continue;
    const last = hg(k[k.length - 1]), pre = k.slice(0, -1);
    for (let i = s.indexOf(pre); i >= 0 && i < s.length; i = s.indexOf(pre, i + 1)) {
      const c = hg(s[i + pre.length]);
      if (c >= 0 && (pre.length ? Math.floor(c / 588) === Math.floor(last / 588) : Math.floor(c / 28) === Math.floor(last / 28))) return [i, pre.length ? pre.length + 1 : (hg(s[i + 1]) >= 0 ? 2 : 1)];
    }
  }
  // 3) 앞 두세 글자만 같은 경우
  for (const p of s1) { const k = p.replace(/\s+/g, ''); for (const L of [3, 2]) {
    if (L > k.length) continue;
    const i = s.indexOf(k.slice(0, L));
    if (i >= 0) return [i, L];
  } }
  return null;
}
function hlKo(w) {
  const s = w.exko, f = hlFind(s, w);
  return f ? esc(s.slice(0, f[0])) + '<mark>' + esc(s.slice(f[0], f[0] + f[1])) + '</mark>' + esc(s.slice(f[0] + f[1])) : esc(s);
}
/* ===== 틀린 답 비교 =====
   단어장에 없는 자주 쓰는 말의 뜻과, 그 말 대신 비즈니스 문장에서 쓰는 격식 있는 말(f) */
const COMMON = {
  buy: ['v.', '사다', ['purchase']], get: ['v.', '얻다, 받다', ['obtain', 'acquire', 'receive']], ask: ['v.', '묻다, 부탁하다', ['inquire', 'request']],
  help: ['v.', '돕다', ['assist', 'assistance']], tell: ['v.', '말하다, 알려 주다', ['inform', 'notify']], check: ['v.', '확인하다', ['verify', 'confirm']],
  fix: ['v.', '고치다', ['repair', 'resolve']], solve: ['v.', '풀다, 해결하다', ['resolve']], enough: ['adj.', '충분한', ['sufficient']],
  about: ['prep.', '~에 대해; 약', ['regarding', 'approximately']], around: ['adv.', '약, 주위에', ['approximately']], allow: ['v.', '허락하다', ['permit']],
  let: ['v.', '~하게 하다', ['permit']], give: ['v.', '주다', ['provide', 'submit']], send: ['v.', '보내다', ['submit', 'forward', 'ship']],
  hand: ['v.', '건네다', ['submit']], delay: ['v.', '늦추다', ['postpone']], rise: ['v.', '오르다', ['increase']], raise: ['v.', '올리다', ['increase']],
  sorry: ['adj.', '미안한', ['apologize']], more: ['adj.', '더 많은', ['additional']], extra: ['adj.', '추가의', ['additional']], now: ['adv.', '지금', ['currently']],
  later: ['adv.', '나중에', ['subsequent']], next: ['adj.', '다음의', ['subsequent']], leave: ['v.', '떠나다', ['depart']], go: ['v.', '가다', ['depart']],
  end: ['v.', '끝내다', ['terminate']], stop: ['v.', '멈추다, 그만두다', ['terminate']], refuse: ['v.', '거절하다', ['decline']], reject: ['v.', '거부하다', ['decline']],
  hurry: ['v.', '서두르다', ['expedite']], speed: ['v.', '속도를 내다', ['expedite']], start: ['v.', '시작하다', ['initiate', 'commence', 'launch']], begin: ['v.', '시작하다', ['initiate', 'commence']],
  reply: ['v.', '답장하다', ['respond']], answer: ['v.', '대답하다', ['respond']], meet: ['v.', '만나다', ['attend']], join: ['v.', '함께하다, 가입하다', ['attend']],
  use: ['v.', '쓰다', ['utilize', 'employ']], need: ['v.', '필요하다', ['require']], want: ['v.', '원하다', ['request']], show: ['v.', '보여 주다', ['demonstrate', 'indicate']],
  keep: ['v.', '유지하다, 가지고 있다', ['retain', 'maintain']], find: ['v.', '찾다', ['locate', 'determine']], think: ['v.', '생각하다', ['consider']], try: ['v.', '해 보다', ['attempt']],
  finish: ['v.', '끝내다', ['complete']], live: ['v.', '살다', ['reside']], many: ['adj.', '많은', ['numerous']], job: ['n.', '일, 직업', ['position', 'task']],
  work: ['n.', '일', ['task', 'assignment']], boss: ['n.', '상사', ['supervisor']], pay: ['v.', '지불하다', []], cost: ['n.', '비용', []], price: ['n.', '가격', []],
  make: ['v.', '만들다', []], do: ['v.', '하다', []], take: ['v.', '가져가다, 받다', []], come: ['v.', '오다', []], see: ['v.', '보다', []], look: ['v.', '보다', []],
  say: ['v.', '말하다', []], call: ['v.', '전화하다, 부르다', ['contact']], put: ['v.', '두다', []], set: ['v.', '정하다, 두다', []], move: ['v.', '옮기다', ['relocate']],
  open: ['v.', '열다', []], close: ['v.', '닫다', []], change: ['v.', '바꾸다', ['modify', 'revise']], plan: ['n.', '계획', []], meeting: ['n.', '회의', []],
  good: ['adj.', '좋은', []], bad: ['adj.', '나쁜', []], big: ['adj.', '큰', ['substantial']], small: ['adj.', '작은', []], fast: ['adj.', '빠른', ['prompt']], quick: ['adj.', '빠른', ['prompt']],
  late: ['adj.', '늦은', ['overdue']], early: ['adj.', '이른', []], new: ['adj.', '새로운', []], old: ['adj.', '오래된', []], important: ['adj.', '중요한', ['crucial', 'essential']]
};
const IRR = {bought: 'buy', got: 'get', gotten: 'get', sent: 'send', told: 'tell', gave: 'give', given: 'give', made: 'make', took: 'take', taken: 'take', came: 'come', saw: 'see', seen: 'see', said: 'say', kept: 'keep', found: 'find', thought: 'think', paid: 'pay', left: 'leave', went: 'go', gone: 'go', began: 'begin', begun: 'begin', met: 'meet', rose: 'rise', risen: 'rise', did: 'do', done: 'do', tried: 'try'};
// 뜻이 비슷해서 헷갈리는 단어들의 쓰임 차이
const NUANCE = [
  [['inform', 'notify', 'announce'], 'inform은 사람에게 내용을 알려 줄 때, notify는 공식적으로 통지할 때, announce는 여러 사람에게 공개적으로 발표할 때 써요.'],
  [['revise', 'amend', 'modify'], 'revise는 내용을 검토해서 고칠 때, amend는 계약서·규정 같은 공식 문서를 수정할 때, modify는 일부를 조금 바꿀 때 써요.'],
  [['client', 'customer', 'patron'], 'client는 법률·컨설팅 같은 전문 서비스를 받는 고객, customer는 물건이나 서비스를 사는 고객, patron은 식당·도서관 같은 곳을 꾸준히 이용하는 손님이에요.'],
  [['colleague', 'coworker'], 'colleague는 같은 분야나 회사의 동료를 조금 격식 있게 부를 때, coworker는 같은 직장에서 함께 일하는 사람을 편하게 부를 때 써요.'],
  [['confirm', 'verify'], 'confirm은 예약·일정·사실이 맞다고 확정할 때, verify는 정확한지 자료로 검증할 때 써요.'],
  [['employee', 'personnel', 'clerk'], 'employee는 직원 한 명, personnel은 회사 직원 전체(인력), clerk는 접수·서류를 맡는 사무원이에요.'],
  [['fare', 'fee', 'rate'], 'fare는 버스·비행기 같은 교통 요금, fee는 수수료나 서비스 이용료, rate는 시간당·단위당 정해진 요금이에요.'],
  [['reservation', 'appointment', 'book'], 'reservation은 호텔방·식당 자리 예약, appointment는 사람을 만나는 약속이나 진료 예약이에요. book은 "예약하다"라는 동사로 써요.'],
  [['decline', 'reject'], 'decline은 제안이나 초대를 정중하게 거절할 때, reject는 지원서·제안을 받아들이지 않고 거부할 때 써요.'],
  [['decline', 'decrease'], 'decrease는 수나 양이 줄어드는 것을 두루 말하고, decline은 매출·실적이 점점 떨어지는 것을 말할 때 많이 써요.'],
  [['hire', 'employ', 'recruit'], 'hire는 사람을 새로 뽑을 때, employ는 고용하고 있는 상태를 말할 때, recruit는 지원자를 모집할 때 써요.'],
  [['salary', 'paycheck', 'wage'], 'salary는 정해진 연봉·월급, wage는 시간이나 일한 양에 따른 임금, paycheck은 실제로 받는 급여 한 번분이에요.'],
  [['leave', 'vacation'], 'leave는 병가·출산휴가처럼 회사 제도로 쓰는 휴가, vacation은 쉬거나 여행하려고 가는 휴가예요.'],
  [['objective', 'goal'], 'goal은 넓은 뜻의 목표, objective는 구체적이고 잴 수 있는 목표를 격식 있게 말할 때 써요.'],
  [['resign', 'quit'], 'resign은 공식적으로 사직할 때, quit은 그만둔다는 일상적인 말이에요.'],
  [['evaluate', 'assess'], '둘 다 평가한다는 뜻이에요. evaluate는 성과·품질을 판단할 때, assess는 금액이나 피해 규모를 따져 볼 때도 써요.'],
  [['task', 'assignment'], 'task는 해야 할 일 하나하나, assignment는 누군가에게 맡겨진 업무나 과제예요.'],
  [['memo', 'memorandum'], 'memo는 memorandum을 줄인 말이에요. 공식 문서 제목에는 memorandum을 쓰기도 해요.'],
  [['supervisor', 'superior', 'manager'], 'supervisor는 직원의 일을 감독하는 사람, superior는 나보다 직급이 높은 사람, manager는 부서나 팀을 책임지는 관리자예요.'],
  [['transfer', 'relocate'], 'transfer는 다른 부서·지점으로 옮기거나 돈을 이체할 때, relocate는 사무실이나 사는 곳을 이전할 때 써요.'],
  [['handle', 'address'], 'handle은 일을 처리한다는 일상적인 말이고, address는 문제나 우려를 다룬다는 격식 있는 말이에요.'],
  [['available', 'accessible'], 'available은 쓸 수 있거나 살 수 있다는 뜻, accessible은 장소나 정보에 접근하기 쉽다는 뜻이에요.'],
  [['propose', 'suggest', 'offer'], 'propose는 계획을 공식적으로 제안할 때, suggest는 가볍게 의견을 낼 때, offer는 무언가를 주겠다고 제의할 때 써요.'],
  [['update', 'renew'], 'update는 정보를 최신으로 고칠 때, renew는 계약·회원권·면허 기간을 연장할 때 써요.'],
  [['risk', 'hazard'], 'risk는 나쁜 일이 생길 가능성, hazard는 사고를 일으킬 수 있는 위험 요소 자체예요.'],
  [['argument', 'dispute'], 'argument는 말다툼이나 논거, dispute는 계약·임금처럼 공식적으로 다투는 분쟁이에요.'],
  [['accurate', 'precise'], 'accurate는 사실과 맞아 정확하다는 뜻, precise는 아주 세밀하고 정밀하다는 뜻이에요.']
];
const nuanceOf = (x, y) => { const r = NUANCE.find(([g]) => g.includes(x) && g.includes(y)); return r ? r[1] : ''; };
const prefixLen = (x, y) => { let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; return i; };
const FORM = {};   // 정답 형태·표제어 → 단어 id
function buildForms() { for (const w of W) { const a = norm(w.en), b = norm(target(w)); if (!FORM[a]) FORM[a] = w.id; if (!FORM[b]) FORM[b] = w.id; } }
const stem = x => x.replace(/ies$/, 'y').replace(/(ss)es$/, '$1').replace(/(sh|ch|x|z)es$/, '$1').replace(/ied$/, 'y').replace(/([^aeiou])\1(ed|ing)$/, '$1').replace(/(ed|ing)$/, '').replace(/([^s])s$/, '$1').replace(/e$/, '');
function formName(x, base) {
  if (x === base) return '기본형';
  if (/ing$/.test(x)) return '-ing형';
  if (/ed$/.test(x)) return '-ed형(과거·완료)';
  if (/s$/.test(x)) return '-s형(3인칭 단수·복수)';
  return '바뀐 형태';
}
function lookup(a) {
  if (FORM[a]) { const w = BY[FORM[a]]; return {en: w.en, pos: w.pos, ko: w.ko, id: w.id}; }
  if (COMMON[a]) return {en: a, pos: COMMON[a][0], ko: COMMON[a][1], f: COMMON[a][2]};
  if (IRR[a] && COMMON[IRR[a]]) { const k = IRR[a]; return {en: k, pos: COMMON[k][0], ko: COMMON[k][1], f: COMMON[k][2], inflected: 1}; }
  const s0 = stem(a);
  for (const k in FORM) if (k.indexOf(' ') < 0 && stem(k) === s0 && s0.length >= 3) { const w = BY[FORM[k]]; return {en: w.en, pos: w.pos, ko: w.ko, id: w.id, inflected: 1}; }
  for (const k in COMMON) if (stem(k) === s0 && s0.length >= 3) return {en: k, pos: COMMON[k][0], ko: COMMON[k][1], f: COMMON[k][2], inflected: 1};
  return null;
}
// 글자 단위 비교: 같은 글자는 그대로, 쓴 답에만 있는 글자는 빨강, 정답에만 있는 글자는 초록 밑줄
function diffHtml(a, b) {
  const n = a.length, m = b.length, L = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, ha = '', hb = '';
  while (i < n && j < m) {
    if (a[i] === b[j]) { ha += esc(a[i]); hb += esc(b[j]); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) { ha += `<del>${esc(a[i])}</del>`; i++; }
    else { hb += `<ins>${esc(b[j])}</ins>`; j++; }
  }
  while (i < n) ha += `<del>${esc(a[i++])}</del>`;
  while (j < m) hb += `<ins>${esc(b[j++])}</ins>`;
  return [ha, hb];
}
// 받침 있는 말 뒤에는 a(은/이/을), 없는 말 뒤에는 b. 영어는 발음 끝소리를 대략 따짐
const josa = (word, a, b) => { word = String(word).trim(); const c = word.charCodeAt(word.length - 1); if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 ? a : b; return /(l|m|n|ng|ck|[aeiou][kpt]|[aeiou]b)$/i.test(word) && !/me$/i.test(word) ? a : b; };
const kws = ko => String(ko).split(/[,;]/).map(x => x.replace(/\(.*?\)|~/g, '').replace(/(하다|되다|한|의|적인|하게|히)$/, '').trim()).filter(x => x.length >= 1);
function whyWrong(c, w) {
  const typedRaw = c.vals.join(' ').trim(); if (!typedRaw) return '';
  const a = norm(typedRaw), b = norm(target(w)), base = norm(w.en), pk = x => POSK[x] || x;
  const info = lookup(a), [da, db] = diffHtml(a, b), d = lev(a, b);
  const close = d <= Math.max(1, Math.round(b.length * 0.34));
  const why = [];
  if (stem(a) === stem(b) || (info && info.id === w.id)) {
    why.push(`같은 단어지만 형태가 달라요. 이 문장에는 ${formName(b, base)}인 <b lang="en">${esc(b)}</b>가 들어가고, 쓴 답은 ${formName(a, base)}이에요.`);
  } else if (info) {
    const ie = norm(info.en), same = kws(info.ko).some(x => kws(w.ko).some(y => x && y && (x.includes(y) || y.includes(x))));
    const formal = info.f && info.f.some(f => f === base || f === b), nu = nuanceOf(ie, base);
    const family = info.pos !== w.pos && prefixLen(ie, base) >= Math.min(5, Math.max(3, Math.min(ie.length, base.length) - 2));
    if (family) why.push(`같은 뿌리의 단어지만 품사가 달라요. <b lang="en">${esc(info.en)}</b>${josa(info.en, '은', '는')} ${esc(pk(info.pos))}이고, 이 자리에는 ${esc(pk(w.pos))}인 <b lang="en">${esc(b)}</b>${josa(b, '이', '가')} 와야 해요.`);
    else if (formal) why.push(`뜻은 비슷하지만 <b lang="en">${esc(info.en)}</b>${josa(info.en, '은', '는')} 일상적인 말이에요. 회사 문서나 공지처럼 격식 있는 문장에서는 <b lang="en">${esc(w.en)}</b>${josa(w.en, '을', '를')} 써요.`);
    else if (nu) why.push(`뜻이 비슷하지만 쓰임이 달라요. ${esc(nu)}`);
    else if (same) why.push(`뜻이 비슷한 단어예요. 두 단어의 뜻을 비교해 보세요. 이 문장에는 "${esc(w.ko)}"라는 뜻의 <b lang="en">${esc(w.en)}</b>${josa(w.en, '이', '가')} 맞아요.`);
    else why.push(`쓴 단어는 "${esc(info.ko)}"라는 뜻이라, "${esc(w.ko)}"라는 뜻이 필요한 이 자리에는 맞지 않아요.`);
    if (!family && info.pos && w.pos && info.pos !== w.pos && !formal) why.push(`품사도 달라요. 쓴 단어는 ${esc(pk(info.pos))}이고, 이 자리에는 ${esc(pk(w.pos))}${josa(pk(w.pos), '이', '가')} 와야 해요.`);
    if (close && !same && !family) why.push('철자도 비슷해서 헷갈리기 쉬운 단어예요.');
  } else if (close) {
    why.push(`철자가 틀렸어요. 빨간 글자는 잘못 쓴 글자, 초록 밑줄은 빠진 글자예요.`);
  } else {
    why.push('단어장에 없는 단어라 뜻은 보여 드리지 못해요. 정답 단어의 뜻과 철자를 확인해 보세요.');
  }
  if (c.ch.length > 1) {
    const good = c.ch.filter((wd, k) => norm(c.vals[k]) === norm(wd));
    if (good.length) why.push(`덩어리 중 <b lang="en">${esc(good.join(', '))}</b>${josa(good[good.length - 1], '은', '는')} 맞았어요.`);
  }
  const showDiff = close || (stem(a) === stem(b));
  return `<div class="cmp" role="note">
    <div class="cmprow bad"><span class="lab">내가 쓴 답</span><span class="w" lang="en">${showDiff ? da : esc(a)}</span>${info ? `<span class="m">${info.inflected && norm(info.en) !== a ? `<span lang="en">${esc(info.en)}</span>의 변화형 · ` : ''}${esc(info.pos)} ${esc(info.ko)}</span>` : ''}</div>
    <div class="cmprow ok"><span class="lab">정답</span><span class="w" lang="en">${showDiff ? db : esc(b)}</span><span class="m">${esc(w.pos)} ${esc(w.ko)}</span></div>
    <p class="why">${why.join(' ')}</p>
  </div>`;
}
function nextQ() {
  stopWait(); ensureToday();
  const d = learnDue()[0];
  let id;
  if (d) id = d.id;
  else if (Q.queue.length) id = Q.queue[0];
  else if (learnL().length) return waitScreen();
  else return finish();
  const w = BY[id], ch = chunksOf(w);
  Q.cur = {id: w.id, ch, vals: ch.map(() => ''), rev: ch.map(() => 0), answered: false, msg: '', hm: 0, hints: 0, heard: 0, retry: 0, ok: false, info: false, focus: 0,
    re: d ? d.n + 1 : 0, k: d ? d.k : Q.rvSet && Q.rvSet.has(id) ? 'review' : Q.kind, gap: 0, capped: false};
  renderQ();
}
/* 새 문제를 다 풀고 다시 볼 단어만 시간을 기다릴 때 */
let WT = null;
function stopWait() { if (WT) { clearInterval(WT); WT = null; } }
function waitScreen() {
  stopWait(); Q.cur = null; quizBar();
  const L = learnL().slice().sort((a, b) => a.due - b.due);
  stage.innerHTML = `<div class="card"><p class="qlabel">새 문제는 다 풀었어요</p><p class="word kr" id="waitT">-</p>
    <p style="margin:0">다시 볼 단어 ${L.length}개가 시간이 되기를 기다리고 있어요. 이 화면을 두면 시간이 될 때 바로 이어서 나와요.</p>
    <p class="mute sm" style="margin:0">기다리기 싫으면 지금 바로 풀거나, 오늘은 여기까지 해도 돼요. 이 단어들은 내일 복습에도 다시 나와요.</p></div>
    <p class="qlabel">다시 볼 단어</p><div>${L.map(x => rowHtml(BY[x.id], `<span class="badge wt" data-due="${x.due}"></span>`)).join('')}</div>`;
  sfoot.innerHTML = `<button class="btn ghost" data-act="close">그만하기</button><button class="btn" data-act="reNow">지금 풀기</button>`;
  const tick = () => {
    if (!Q || study.hidden || !$('#waitT')) return stopWait();
    const nx = learnNext(); if (!nx) return nextQ();
    const ms = nx.due - Date.now();
    if (ms <= 0) { sfx('chunk'); return nextQ(); }
    const sec = Math.ceil(ms / 1000);
    $('#waitT').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    $$('#stage .badge.wt').forEach(b => { b.textContent = `${minsLeft(+b.dataset.due - Date.now())}분 뒤`; });
  };
  tick(); if ($('#waitT')) WT = setInterval(tick, 1000);
}
function qLabel(k) { return {review: '복습', new: '새 단어', drill: '다시 풀기', extra: '추가 어휘', learn: '다시 보기'}[k] || ''; }
function quizBar() {
  const p = learnL().length, wait = p ? ` · 다시 ${p}` : '';
  if (Q.kind === 'new') { const T = S.meta.today, g = S.meta.goal + T.extra, rv = Q.rvSet.size ? ` · 복습 ${Q.rvDone}/${Q.rvSet.size}` : ''; bar(T.ok.length / g, `${T.ok.length}/${g}${rv}${wait}`); }
  else if (Q.kind === 'learn') bar(Q.reDone / (Q.reDone + p || 1), `다시 보기 ${p}개 남음`);
  else bar(Q.done / Q.total, `${Q.done} / ${Q.total}${wait}`);
}
function resultMsg(c) {
  if (c.ok && !c.gap && !c.capped) return c.re ? '정답이에요. 오늘 다시 보기는 끝났어요.' : '정답이에요.';
  if (c.capped) return c.ok ? '정답이에요. 오늘 다시 보기는 여기까지고, 내일 복습에 다시 나와요.' : `오늘 다시 보기를 ${RE_MAX}번 다 했어요. 내일 복습에 다시 나와요.`;
  const why = !c.ok ? '틀린 단어라' : c.heard ? '듣기 힌트를 써서' : c.hints ? `힌트를 ${c.hints}번 써서` : '한 번 고쳐 써서';
  return `${c.ok ? '정답이에요. ' : ''}${why} ${c.gap}분 뒤에 한 번 더 나와요.${c.ok ? '' : ' 내일 복습에도 나와요.'}`;
}
/* 입력란 안에 남은 글자 수만큼 _ 를 보여 주고, 치는 대로 채워짐 */
function ghostHtml(wd, v) {
  v = String(v || '');
  const rest = [...wd].slice(v.length).map(ch => /[a-z]/i.test(ch) ? '_' : ch).join('');
  return `<i>${esc(v)}</i>${esc(rest)}`;
}
function syncGhosts() { const c = Q && Q.cur; if (!c) return; $$('#stage .cin').forEach(i => { const g = i.previousElementSibling; if (g && g.classList.contains('gh')) g.innerHTML = ghostHtml(c.ch[+i.dataset.k], i.value); }); }
function renderQ() {
  const c = Q.cur, w = BY[c.id];
  quizBar();
  const ans = target(w), m = w.ex.match(/^(.*?)\[(.+?)\](.*)$/) || ['', w.ex + ' ', ans, ''];
  const base = norm(ans) !== norm(w.en), pk = POSK[w.pos] || w.pos;
  const tip = c.answered
    ? (base ? `${pk} · ${esc(w.ko)} · 기본형은 <b lang="en">${esc(w.en)}</b>이고, 이 문장에서는 <b lang="en">${esc(ans)}</b>로 써요.` : `${pk} · ${esc(w.ko)}`)
    : `${pk} · ` + (base ? '문장에 맞게 형태를 바꿔 써야 해요.' : '기본형 그대로 써요.');
  let chips;
  if (!c.answered) {
    chips = c.ch.map((wd, k) => {
      const good = norm(c.vals[k]) === norm(wd);
      return `<span class="fill gfill${good ? ' ok' : ''}" data-n="${wd.replace(/[^a-z]/gi, '').length}글자" style="--n:${wd.length}"><span class="gh" aria-hidden="true">${ghostHtml(wd, c.vals[k])}</span><input class="cin" data-k="${k}" type="text" lang="en" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="${k === c.ch.length - 1 ? 'done' : 'next'}" aria-label="빈칸 ${k + 1}${c.ch.length > 1 ? ' / ' + c.ch.length : ''}" value="${esc(c.vals[k])}"${good ? ' data-good="1"' : ''}></span>`;
    }).join(' ');
  } else chips = c.ch.map(wd => `<span class="fill ${c.ok ? 'ok' : 'bad'}">${esc(wd)}</span>`).join(' ');
  const wc = weakWrong().length, r = S.rec[w.id];
  let html = `<div class="card tq${c.answered ? (c.ok ? ' isok' : ' isbad') : ''}">
    <div class="tqtop"><span class="tag">${esc(c.re ? `다시 보기 ${c.re}번째` : qLabel(c.k))}</span>${r && r.w ? `<span class="tag warn">틀린 적 ${r.w}번</span>` : ''}${c.answered ? `<span class="tag due">${esc(dueLabel(w.id))}</span>` : ''}</div>
    <p class="kos">${hlKo(w)}</p>
    <p class="big${c.answered ? '' : ' q'}" lang="en">${esc(m[1])}${chips}${esc(m[3])}</p>
    <p class="tip">${tip}</p>
    ${c.msg ? `<p class="msg" role="status">${esc(c.msg)}</p>` : ''}
    ${c.answered && !c.ok ? whyWrong(c, w) : ''}
    ${c.answered ? `<p class="fbt2 ${c.ok ? 'ok' : 'bad'}" role="status">${esc(resultMsg(c))}</p>` : ''}
  </div>`;
  if (c.info) html += infoHtml(w);
  if (!c.answered) {
    const canLetter = c.ch.some((wd, k) => c.rev[k] < wd.length - 1);
    html += `<div class="hints"><button class="hbtn" data-act="hint" ${canLetter ? '' : 'disabled'}>힌트${c.hints ? ` (${c.hints})` : ''}</button><button class="hbtn" data-act="heard">듣고 쓰기</button><button class="hbtn" data-act="info">단어 정보</button></div>`;
  } else {
    html += `<div class="tools"><button class="tool" data-act="info" aria-pressed="${c.info}">단어 정보</button><button class="tool" data-act="wrongTab">오답 노트${wc ? ` <em>${wc}</em>` : ''}</button>${c.k === 'new' || c.k === 'extra' ? `<button class="tool" data-act="knownQ">이미 아는 단어</button>` : ''}</div>`;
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
    grabTyped(); syncGhosts(); c.focus = k + 1; focusInput(k + 1); checkLive(); return;
  }
  sfx('key');
  c.vals[k] = inp.value;
  syncGhosts();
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
  // 누를 때마다 아직 덜 맞힌 덩어리의 글자를 앞에서부터 하나씩 공개 (첫 번째는 첫 글자)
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
  const T = S.meta.today, okBefore = T.ok.length;
  if (c.re) { dropLearn(w.id); Q.reDone++; }
  else { if (Q.queue[0] === w.id) Q.queue.shift(); else Q.queue = Q.queue.filter(x => x !== w.id); Q.done++; if (c.k === 'review' && Q.rvSet.has(w.id)) Q.rvDone++; if (ok && !Q.missed.has(w.id)) Q.first++; }
  if (!ok) { Q.missed.add(w.id); if (!Q.wrongList.includes(w.id)) Q.wrongList.push(w.id); }
  // 몇 분 뒤 다시 보기
  const gap = learnGap(c, ok);
  dropLearn(w.id);
  if (gap && c.re < RE_MAX) { c.gap = gap; learnL().push({id: w.id, due: Date.now() + gap * MIN, n: c.re, k: c.k}); }
  else if (gap) c.capped = true;
  record(w, ok, ok && (c.hints || c.heard || c.retry), c);
  const goalNow = okBefore < S.meta.goal && T.ok.length >= S.meta.goal;
  sfx(goalNow ? 'goal' : ok ? 'ok' : 'bad');
  if (goalNow) toast('오늘 목표를 채웠어요.');
  renderQ();
  setTimeout(() => { if (Q && Q.cur === c) speak(S.meta.auto ? w.ex : target(w)); }, S.meta.sfx ? 380 : 0);
}
function record(w, ok, soft, c) {
  const k = c.k;
  const t = today(), T = S.meta.today, L = logToday();
  const r = S.rec[w.id] || (S.rec[w.id] = {ef: 2.5, n: 0, iv: 0, d: t, w: 0, c: 0, l: t});
  delete r.k;
  r.l = t;
  if (ok) r.c++; else r.w++;
  if (c.re && !ok) { r.n = 0; r.iv = 1; r.d = addD(today(), 1); }   // 다시 보기에서 또 틀리면 내일 복습으로
  else if (k === 'drill') { if (!ok && !c.re) sm2(r, 1); }
  else if (!c.re && !Q.graded.has(w.id)) {
    Q.graded.add(w.id);
    sm2(r, ok ? (soft ? 3 : 5) : 1);
    if (k === 'review') { L.r++; if (ok && !soft) L.rc++; }
  }
  // 새 단어는 맞히거나, 다시 보기를 다 써서 내일 복습으로 넘기면 오늘 한 것으로 셈
  if ((ok || c.capped) && (k === 'new' || k === 'extra') && T.batch.includes(w.id) && !T.ok.includes(w.id)) { T.ok.push(w.id); L.n++; }
  if (ok && k === 'review' && !T.rv.includes(w.id)) T.rv.push(w.id);
  if (!S.meta.days.includes(t)) S.meta.days.push(t);
  if (T.ok.length >= S.meta.goal && !S.meta.goalDays.includes(t)) S.meta.goalDays.push(t);
  save();
}
const rowHtml = (w, extra) => `<div class="row"><i class="dot ${state(w.id)}"></i><div class="t"><div class="en" lang="en">${esc(w.en)} <span class="pos">${esc(w.pos)}</span></div><div class="ko">${esc(w.ko)}</div></div>${extra || ''}${spk(w.id, 'w')}</div>`;
function finish() {
  const T = S.meta.today, k = Q.kind, met = T.ok.length >= S.meta.goal, left = newLeft().length;
  bar(1, '완료');
  stopWait();
  const title = {review: '복습을 마쳤어요', new: met ? '오늘 목표를 채웠어요' : '빈칸 쓰기를 마쳤어요', drill: '다시 풀기를 마쳤어요', learn: '다시 볼 단어를 다 풀었어요'}[k];
  const big = k === 'new' ? `${goalPct()}%` : k === 'learn' ? `${Q.reDone}개` : `${Q.first} / ${Q.total}`;
  const sub = k === 'new' ? `오늘 새 단어 ${T.ok.length}개 · 목표 ${S.meta.goal}개${Q.rvDone ? ` · 복습 ${Q.rvDone}개` : ''}` : k === 'learn' ? `오늘 새 단어 ${T.ok.length}개 · 목표 ${S.meta.goal}개` : '처음 보자마자 맞힌 단어 수예요.';
  stage.innerHTML = `<div class="card"><p class="qlabel">${title}</p><p class="word kr">${big}</p><p style="margin:0">${sub}</p>${k === 'new' ? `<p class="mute sm" style="margin:0">처음 보자마자 맞힌 단어 ${Q.first} / ${Q.total}</p>` : ''}</div>
    ${Q.wrongList.length ? `<p class="qlabel">틀렸던 단어 ${Q.wrongList.length}개 · 내일 복습에 다시 나와요</p><div>${Q.wrongList.map(id => rowHtml(BY[id])).join('')}</div>` : ''}`;
  const ns = nextStep();
  let btn;
  if (ns) btn = `<button class="btn" data-act="go">계속 학습하기</button>`;
  else if (!left && unseen().length) btn = `<button class="btn" data-act="extra">추가 학습하기</button>`;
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
  const doneToday = days.has(today());
  $('#streakN').textContent = st ? `${st}일째` : '0일';
  $('#streakNote').textContent = doneToday ? `오늘까지 ${st}일 연속 학습했어요. 하루라도 쉬면 1일부터 다시 세요.`
    : st ? `오늘 학습하면 ${st + 1}일 연속이에요. 오늘을 건너뛰면 1일부터 다시 세요.` : '오늘 학습하면 1일째가 돼요. 매일 이어서 해 보세요.';
  $('#week').innerHTML = row;
  // 목표 카드
  const pct = goalPct(), acc = accuracy(7);
  $('#acc').textContent = acc === null ? '복습 정답률 · 아직 없어요' : `복습 정답률 ${acc}% · 최근 7일`;
  $('#goalN').textContent = S.meta.goal;
  $('#ring').innerHTML = ring(pct);
  $('#ring').setAttribute('aria-label', `오늘 목표 달성률 ${pct}%`);
  const n = dueList().length, cnt = S.meta.goal + T.extra;
  const nl = newLeft().length;
  const steps = [
    {t: '새 단어', s: `${T.ok.length} / ${cnt}${T.extra ? ` (추가 ${T.extra})` : ''}${T.learn.length ? ` · 다시 볼 단어 ${T.learn.length}개` : ''}`, d: !nl && !T.learn.length && T.batch.length > 0},
    {t: '복습', s: n ? `${n}개 남음` : (T.rv.length ? `완료 · ${T.rv.length}개` : '오늘은 없어요'), d: !n}
  ];
  $('#steps').innerHTML = steps.map((x, i) => `<li class="${x.d ? 'done' : ''}"><span class="num">${x.d ? IC.check : i + 1}</span><b>${x.t}</b><span>${esc(x.s)}</span></li>`).join('');
  const ns = nextStep(), more = unseen().length;
  let btns = '';
  if (ns) btns = `<button class="btn" data-act="go">단어 학습 시작하기</button>`;
  else if (more) btns = `<button class="btn star" data-act="extra">추가 학습하기</button>`;
  else btns = `<button class="btn" disabled>모든 단어를 배웠어요</button>`;
  const wc = weakWrong().length;
  if (!ns && wc) btns += `<button class="btn ghost" data-act="drillWrong">다시 학습하기</button>`;
  $('#homeBtns').innerHTML = btns;
  renderSettings();
}
/* 내 어휘력 (기록 탭) */
function renderVocab() {
  const T = S.meta.today;
  const recs = Object.values(S.rec), learned = recs.length, mast = recs.filter(r => r.iv >= MASTER).length, rest = W.length - learned;
  $('#vLearned').textContent = learned; $('#vMast').textContent = mast; $('#vTotal').textContent = W.length;
  $('#vBar').innerHTML = `<i class="m" style="width:${(mast / W.length * 100).toFixed(1)}%"></i><i class="l" style="width:${((learned - mast) / W.length * 100).toFixed(1)}%"></i>`;
  if (rest > 0) { const met = T.ok.length >= S.meta.goal, end = addD(today(), Math.ceil(rest / S.meta.goal) - (met ? 0 : 1)), [, m, d] = end.split('-'); $('#vEta').textContent = `하루 ${S.meta.goal}개씩이면 ${+m}월 ${+d}일쯤 모든 단어를 한 번씩 배워요.`; }
  else $('#vEta').textContent = '모든 단어를 한 번씩 배웠어요. 이제 복습으로 오래 기억하게 만들어요.';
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
  $('#optMix').value = String(S.meta.mix);
  const sel = $('#optVoice');
  sel.innerHTML = '<option value="">자동 (미국 영어)</option>' + voices.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  sel.value = voices.some(v => v.voiceURI === S.meta.voice) ? S.meta.voice : '';
  $('#sndStat').textContent = !hasWeb() ? '이 브라우저는 소리 읽기를 지원하지 않아요.' : voices.length ? `영어 목소리 ${voices.length}개를 찾았어요.` : '영어 목소리를 찾는 중이에요.';
}
function renderWrong() {
  const ids = wrongIds();
  if (!ids.length) { $('#wrongBtn').innerHTML = ''; $('#wrongList').innerHTML = '<p class="empty">아직 틀린 단어가 없어요.</p>'; return; }
  const weak = weakWrong();
  $('#wrongBtn').innerHTML = weak.length ? `<button class="btn" data-act="drillWrong">다시 학습하기</button>` : '';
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
  $('#listBtn').innerHTML = LV.set >= 0 && !q ? `<button class="btn ghost" data-act="drillSet">이 묶음 학습하기</button>` : '';
  const shown = ws.slice(0, 300);
  $('#listRows').innerHTML = ws.length ? shown.map(w => rowHtml(w)).join('') + (ws.length > shown.length ? `<p class="empty">${ws.length - shown.length}개가 더 있어요. 묶음을 고르거나 검색해 주세요.</p>` : '') : '<p class="empty">찾는 단어가 없어요.</p>';
}
function renderStats() {
  const recs = Object.values(S.rec), m = recs.filter(r => r.iv >= MASTER).length, acc = accuracy(30);
  $('#statsLead').textContent = `${W.length}단어 중 ${recs.length}개를 배웠어요.`;
  renderVocab();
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

/* ===== 설정 팝업 ===== */
const setDlg = $('#setDlg');
function openSet() { renderSettings(); setDlg.hidden = false; document.body.style.overflow = 'hidden'; const x = setDlg.querySelector('.x'); try { x && x.focus({preventScroll: true}); } catch (e) {} }
function closeSet() { if (setDlg.hidden) return; setDlg.hidden = true; if (study.hidden) document.body.style.overflow = ''; const g = $('.gear'); try { g && g.focus({preventScroll: true}); } catch (e) {} }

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
    Q.queue = Q.queue.filter(x => x !== c.id); dropLearn(c.id);
    const T = S.meta.today; if (T.batch.includes(c.id) && !T.ok.includes(c.id)) T.ok.push(c.id);
    save();
    toast('아는 단어로 표시했어요. 두 달 뒤에 한 번만 확인해요.'); nextQ();
  }
  else if (a === 'qnext') nextQ();
  else if (a === 'reNow') { if (Q) { const t = Date.now(); learnL().forEach(x => { x.due = Math.min(x.due, t); }); save(); nextQ(); } }
  else if (a === 'extra') { ensureToday(); S.meta.today.extra += S.meta.extraStep; fillBatch(); save(); go(); }
  else if (a === 'editGoal') { const p = $('#goalPick'); p.hidden = !p.hidden; if (!p.hidden) renderGoalPick(); }
  else if (a === 'setGoal') { S.meta.goal = +el.dataset.g; fillBatch(); save(); $('#goalPick').hidden = true; render(); toast(`하루 목표를 ${S.meta.goal}개로 바꿨어요.`); }
  else if (a === 'drillWrong') { const ids = weakWrong().slice(0, 40); if (ids.length) startQuiz('drill', ids); }
  else if (a === 'drillSet' && LV.set >= 0) startQuiz('drill', groupWords(LV.set).map(w => w.id));
  else if (a === 'lset') { LV.set = +el.dataset.s; renderList(); }
  else if (a === 'lst') { LV.st = el.dataset.k; renderList(); }
  else if (a === 'openSet') openSet();
  else if (a === 'closeSet') closeSet();
  else if (a === 'export') exportData();
  else if (a === 'import') $('#importFile').click();
});
stage.addEventListener('input', e => { if (e.target.classList.contains('cin')) onType(e.target); });
stage.addEventListener('focusin', e => { if (e.target.classList.contains('cin') && Q && Q.cur) Q.cur.focus = +e.target.dataset.k; });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !setDlg.hidden) { closeSet(); return; }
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
$('#optMix').addEventListener('change', e => { S.meta.mix = +e.target.value; save(); render(); });
$('#optVoice').addEventListener('change', e => { S.meta.voice = e.target.value; save(); speak('Hello, welcome to the meeting.', true); });
$('#importFile').addEventListener('change', e => { importData(e.target.files[0]); e.target.value = ''; });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && study.hidden && W.length) render(); });

/* ===== 시작 ===== */
// 화면(index.html)과 코드(app.js)의 버전이 다르면 예전 파일이 섞여 있는 것이므로 한 번 새로 받음
const APPV = '9';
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
  buildForms();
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
