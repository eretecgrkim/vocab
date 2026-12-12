'use strict';
(() => {
/* ===== 기본 도구 ===== */
const N = 40;                       // 하루 새 단어 수
const LK = 'toeic-vocab-web-v1';    // 저장 키
const $ = s => document.querySelector(s);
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
const POSK = {'n.':'명사','v.':'동사','adj.':'형용사','adv.':'부사','prep.':'전치사','conj.':'접속사'};
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
const spk = (id, k) => `<button class="spk" data-act="say" data-id="${esc(id)}" data-k="${k}" aria-label="${k === 'e' ? '예문 듣기' : '발음 듣기'}">${SPK}</button>`;
function lev(a, b) { let p = Array.from({length: b.length + 1}, (_, j) => j); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }

/* ===== 단어 데이터 ===== */
let W = [], BY = {}, SETS = 0;
const setWords = i => W.slice(i * N, i * N + N);
const target = w => { const m = w.ex.match(/\[(.+?)\]/); return m ? m[1] : w.en; };

/* ===== 저장 ===== */
const DEF = {setsDone: [], days: [], today: null, auto: true, rate: 1, voice: ''};
let S = {meta: {...DEF}, rec: {}};
function sanitize() {
  const m = S.meta;
  m.setsDone = Array.isArray(m.setsDone) ? m.setsDone.filter(x => Number.isInteger(x) && x >= 0 && x < SETS) : [];
  m.days = Array.isArray(m.days) ? m.days.filter(x => typeof x === 'string') : [];
  const t = m.today;
  if (t && (typeof t !== 'object' || typeof t.date !== 'string' || !Array.isArray(t.ok) || !Array.isArray(t.rv))) m.today = null;
  if (typeof m.auto !== 'boolean') m.auto = true;
  if (![0.8, 1, 1.2].includes(+m.rate)) m.rate = 1;
  if (typeof m.voice !== 'string') m.voice = '';
  const r = {};
  for (const id in S.rec) {
    const x = S.rec[id];
    if (BY[id] && x && typeof x.d === 'string') r[id] = {ef: Math.max(1.3, +x.ef || 2.5), n: Math.max(0, +x.n || 0), iv: Math.max(0, +x.iv || 0), d: x.d, w: +x.w || 0, c: +x.c || 0, l: typeof x.l === 'string' ? x.l : ''};
  }
  S.rec = r;
}
function save() { try { localStorage.setItem(LK, JSON.stringify(S)); } catch (e) { toast('기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'); } }
function load() { try { const j = JSON.parse(localStorage.getItem(LK) || 'null'); if (j && j.meta) { S.meta = {...DEF, ...j.meta}; S.rec = j.rec || {}; } } catch (e) {} sanitize(); }

/* ===== 간격 반복 (SM-2) =====
   q: 5 = 바로 맞힘, 3 = 힌트나 재시도 후 맞힘, 1 = 틀림 */
function sm2(r, q) {
  if (q >= 3) { r.iv = r.n === 0 ? 1 : r.n === 1 ? 6 : Math.round(r.iv * r.ef); r.n++; }
  else { r.n = 0; r.iv = 1; }
  r.ef = Math.max(1.3, Math.round((r.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))) * 100) / 100);
  r.d = addD(today(), r.iv);
}
const state = id => { const r = S.rec[id]; return !r ? '' : r.iv >= 21 ? 'm' : 'l'; };
function dueLabel(id) { const r = S.rec[id]; if (!r) return ''; const n = dayNum(r.d) - dayNum(today()); return n <= 0 ? '오늘 다시' : n === 1 ? '내일 복습' : n < 30 ? n + '일 뒤 복습' : Math.round(n / 30) + '달 뒤 복습'; }

/* ===== 오늘의 진행 ===== */
function nextSet() { for (let i = 0; i < SETS; i++) if (!S.meta.setsDone.includes(i)) return i; return -1; }
function ensureToday() { const t = today(); if (!S.meta.today || S.meta.today.date !== t) { S.meta.today = {date: t, set: nextSet(), cards: false, ci: 0, ok: [], rv: []}; save(); } }
function dueList() { const t = today(), rv = S.meta.today.rv; return Object.keys(S.rec).filter(id => S.rec[id].d <= t && !rv.includes(id)).sort((a, b) => S.rec[a].d < S.rec[b].d ? -1 : 1); }
function newLeft() { const T = S.meta.today; return T.set < 0 ? [] : setWords(T.set).filter(w => !T.ok.includes(w.id)); }
function streak() { const s = new Set(S.meta.days); let d = today(), n = 0; if (!s.has(d)) d = addD(d, -1); while (s.has(d)) { n++; d = addD(d, -1); } return n; }
function wrongIds() { return Object.keys(S.rec).filter(id => S.rec[id].w > 0).sort((a, b) => (S.rec[a].iv - S.rec[b].iv) || (S.rec[b].w - S.rec[a].w)); }

/* ===== 소리 ===== */
const hasWeb = () => { try { return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'; } catch (e) { return false; } };
let voices = [], curU = null;
function loadVoices() { try { voices = hasWeb() ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : []; } catch (e) { voices = []; } renderSettings(); }
function pickVoice() {
  return voices.find(v => v.voiceURI === S.meta.voice)
    || voices.find(v => /^en[-_]US/i.test(v.lang) && v.localService)
    || voices.find(v => /^en[-_]US/i.test(v.lang)) || voices[0] || null;
}
function toast(msg) { const n = $('#toast'); n.textContent = msg; n.hidden = false; clearTimeout(n._t); n._t = setTimeout(() => { n.hidden = true; }, 5000); }
function speak(text, manual, rate) {
  if (!hasWeb()) { if (manual) toast('이 브라우저는 소리 읽기를 지원하지 않아요. 크롬에서 열어 주세요.'); return; }
  try {
    const ss = window.speechSynthesis;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(plain(text));
    const v = pickVoice();
    u.lang = v ? v.lang : 'en-US';
    if (v) u.voice = v;
    u.rate = rate || +S.meta.rate || 1;
    let started = false;
    u.onstart = () => { started = true; };
    u.onerror = e => { if (manual && e && e.error !== 'interrupted' && e.error !== 'canceled') toast('소리를 재생하지 못했어요 (' + e.error + ').'); };
    curU = u;                       // 일부 크롬에서 재생 중 객체가 사라지는 문제 방지
    ss.speak(u);
    try { if (ss.paused) ss.resume(); } catch (e) {}
    if (manual) setTimeout(() => { if (!started && !ss.speaking) toast(voices.length ? '소리가 안 들리면 무음 모드와 미디어 볼륨을 확인해 주세요.' : '영어 목소리를 찾지 못했어요. 휴대폰 설정의 텍스트 음성 변환(TTS)에서 영어 음성을 설치해 주세요.'); }, 1800);
  } catch (e) { if (manual) toast('소리를 재생하지 못했어요.'); }
}
const say = (id, k, manual) => { const w = BY[id]; if (w) speak(k === 'e' ? w.ex : k === 't' ? target(w) : w.en, manual); };

/* ===== 학습 세션 ===== */
let Q = null;
const study = $('#study'), stage = $('#stage'), sfoot = $('#sfoot');
function openStudy() { if (study.hidden) { study.hidden = false; document.body.style.overflow = 'hidden'; } }
function closeStudy() { Q = null; study.hidden = true; document.body.style.overflow = ''; try { hasWeb() && speechSynthesis.cancel(); } catch (e) {} render(); }
function bar(f, t) { $('#progI').style.width = Math.round(f * 100) + '%'; $('#cnt').textContent = t; }
function go() {
  ensureToday(); const T = S.meta.today;
  const rv = dueList();
  if (rv.length) return startQuiz('review', rv.slice(0, 60));
  if (T.set < 0) return closeStudy();
  if (!T.cards) return startCards(setWords(T.set).map(w => w.id), T.ci || 0);
  const left = newLeft();
  if (left.length) return startQuiz('new', left.map(w => w.id));
  closeStudy();
}
function nextStep() {
  ensureToday(); const T = S.meta.today, n = dueList().length;
  if (n) return T.rv.length ? `복습 계속 (${n}개)` : `복습 ${n}개 먼저 하기`;
  if (T.set < 0) return '';
  if (!T.cards) return T.ci ? '새 단어 카드 이어 보기' : `새 단어 ${setWords(T.set).length}개 시작`;
  const l = newLeft().length;
  if (l) return l === setWords(T.set).length ? '빈칸 쓰기 시작' : `빈칸 쓰기 이어 하기 (${l}개 남음)`;
  return '';
}
function startCards(ids, at) { Q = {kind: 'cards', list: ids, idx: Math.min(at, ids.length - 1), flip: false}; openStudy(); renderCard(); }
function startQuiz(kind, ids) { Q = {kind, queue: shuf(ids), total: ids.length, done: 0, first: 0, missed: new Set(), graded: new Set(), wrongList: [], cur: null}; openStudy(); nextQ(); }

function renderCard() {
  const id = Q.list[Q.idx], w = BY[id], n = Q.list.length;
  bar(Q.idx / n, `${Q.idx + 1} / ${n}`);
  stage.innerHTML = `<p class="qlabel">새 단어 카드 · Day ${w.set + 1}</p>
  <div class="card tall" data-act="flip" role="button" tabindex="0" aria-label="카드 뒤집기">
    <div class="wrow"><p class="word" lang="en">${esc(w.en)}</p>${spk(id, 'w')}</div>
    <div class="pos">${esc(w.pos)} ${esc(POSK[w.pos] || '')}</div>
    ${Q.flip ? `<div class="back"><p class="ko">${esc(w.ko)}</p><div class="exrow"><p class="ex" lang="en">${hl(w.ex)}</p>${spk(id, 'e')}</div><p class="exko">${esc(w.exko)}</p></div>` : `<p class="hint">카드를 누르면 뜻과 예문이 보여요</p>`}
  </div>
  <button class="link" data-act="skipCards">카드 건너뛰고 바로 문제 풀기</button>`;
  sfoot.innerHTML = `<button class="btn ghost" data-act="prev" ${Q.idx ? '' : 'disabled'}>이전</button><button class="btn" data-act="${Q.flip ? 'next' : 'flip'}">${Q.flip ? (Q.idx === n - 1 ? '카드 끝' : '다음') : '뜻 보기'}</button>`;
  if (!Q.flip && S.meta.auto) speak(w.en);
}
function cardMove(d) {
  if (d < 0) { if (Q.idx > 0) { Q.idx--; Q.flip = false; renderCard(); } return; }
  if (Q.idx < Q.list.length - 1) { Q.idx++; Q.flip = false; S.meta.today.ci = Q.idx; save(); renderCard(); return; }
  const T = S.meta.today; T.cards = true; T.ci = 0; save();
  bar(1, '카드 끝');
  stage.innerHTML = `<div class="card tall"><p class="qlabel">카드 ${Q.list.length}개를 다 봤어요</p><p class="word kr">이제 예문 빈칸에 직접 써 볼게요</p><p class="mute">틀린 단어는 맞힐 때까지 몇 문제 뒤에 다시 나와요.</p></div>`;
  sfoot.innerHTML = `<button class="btn" data-act="go">빈칸 쓰기 시작</button>`;
}

function shapeHtml(ans, first) {
  return ans.split(' ').map((wd, k) => '<span class="slot">' + [...wd].map((ch, i) => '<i>' + ((first && k === 0 && i === 0) || !/[a-z]/i.test(ch) ? esc(ch) : '') + '</i>').join('') + '</span>').join('')
    + '<span class="slotn">' + ans.replace(/[^a-z]/gi, '').length + '글자</span>';
}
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
  Q.cur = {id: Q.queue[0], answered: false, typed: '', msg: '', h1: 0, hm: 0, retry: 0, ok: false};
  renderQ();
}
function renderQ() {
  const c = Q.cur, w = BY[c.id];
  const lab = {review: '복습', new: `Day ${w.set + 1}`, drill: '다시 풀기'}[Q.kind];
  bar(Q.done / Q.total, `${Q.done} / ${Q.total}`);
  const ans = target(w), m = w.ex.match(/^(.*?)\[(.+?)\](.*)$/) || ['', w.ex + ' ', ans, ''];
  const base = norm(ans) !== norm(w.en), pk = POSK[w.pos] || w.pos;
  const tip = c.answered
    ? (base ? `${pk} · 기본형은 ${esc(w.en)}이고, 이 문장에서는 ${esc(ans)}로 써요.` : `${pk} · ${esc(w.ko)}`)
    : (c.hm ? `${pk} · 뜻: ${esc(w.ko)}` : `${pk} · ` + (base ? '문장에 맞게 형태를 바꿔 써야 해요.' : '기본형 그대로 써요.'));
  const chip = c.answered
    ? `<span class="fill ${c.ok ? 'ok' : 'bad'}">${esc(ans)}</span>`
    : `<span class="fill"><input id="ans" class="cin" type="text" lang="en" style="width:${Math.max(4, ans.length + 1)}ch" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" aria-label="빈칸에 들어갈 단어" value="${esc(c.typed)}"></span>`;
  const wc = Q.wrongList.length;
  let html = `<div class="card tq">
    <div class="tqtop"><span class="tag">${esc(lab)}</span>${wc ? `<span class="tag warn">오답 ${wc}</span>` : ''}${c.answered ? `<span class="tag due">${esc(dueLabel(w.id))}</span>` : ''}</div>
    <p class="kos">${hlKo(w)}</p>
    <p class="tip">${tip}</p>
    <p class="big" lang="en">${esc(m[1])}${chip}${esc(m[3])}</p>
    ${!c.answered ? `<div class="shape">${shapeHtml(ans, c.h1)}</div>` : ''}
    ${c.msg ? `<p class="msg" role="status">${esc(c.msg)}</p>` : ''}
    ${c.answered && !c.ok && c.typed.trim() ? `<p class="mute" style="margin:0">내가 쓴 답: <s lang="en">${esc(c.typed)}</s></p>` : ''}
    ${c.answered ? `<p class="fbt2 ${c.ok ? 'ok' : 'bad'}">${c.ok ? (c.h1 || c.retry ? '정답이에요. 힌트나 재시도를 써서 조금 일찍 다시 나와요.' : '정답이에요.') : '틀린 단어는 몇 문제 뒤와 내일 복습에 다시 나와요.'}</p>` : ''}
  </div>`;
  if (!c.answered) html += `<div class="hints">${c.hm ? '' : `<button class="hbtn" data-act="hintM">뜻 보기</button>`}${c.h1 ? '' : `<button class="hbtn" data-act="hint1">첫 글자 보기</button>`}</div>`;
  stage.innerHTML = html;
  sfoot.innerHTML = c.answered
    ? `<button class="btn ghost sm" data-act="slow" data-id="${esc(w.id)}">느리게 듣기</button><button class="btn ghost sm" data-act="say" data-id="${esc(w.id)}" data-k="e">다시 듣기</button><button class="btn sm" data-act="qnext">다음 문제</button>`
    : `<button class="btn ghost" data-act="idk">모르겠어요</button><button class="btn" data-act="check">확인</button>`;
  if (!c.answered) { const i = $('#ans'); if (i) { try { i.focus({preventScroll: true}); i.setSelectionRange(i.value.length, i.value.length); } catch (e) {} } }
  else { const q = sfoot.querySelector('[data-act=qnext]'); if (q) try { q.focus({preventScroll: true}); } catch (e) {} }
}
function grabTyped() { const i = $('#ans'); if (i && Q && Q.cur) Q.cur.typed = i.value; }
function submitType() {
  const c = Q && Q.cur; if (!c || c.answered) return;
  grabTyped();
  const w = BY[c.id], a = norm(c.typed), b = norm(target(w));
  if (!a) { c.msg = '단어를 써 주세요'; renderQ(); return; }
  if (a === b) return finishQ(true);
  if (!c.retry) {
    if (a === norm(w.en) && b !== norm(w.en)) { c.retry = 1; c.msg = '기본형이에요. 문장에 맞게 형태를 바꿔 써 보세요'; renderQ(); return; }
    if (b.length >= 4 && lev(a, b) <= (b.length >= 9 ? 2 : 1)) { c.retry = 1; c.msg = '철자가 조금 달라요. 한 번 더 써 보세요'; renderQ(); return; }
  }
  finishQ(false);
}
function finishQ(ok) {
  const c = Q.cur; c.answered = true; c.ok = ok; c.msg = '';
  const w = BY[c.id];
  record(w, ok, ok && (c.h1 || c.retry));
  Q.queue.shift();
  if (ok) { Q.done++; if (!Q.missed.has(w.id)) Q.first++; }
  else { Q.missed.add(w.id); if (!Q.wrongList.includes(w.id)) Q.wrongList.push(w.id); Q.queue.splice(Math.min(Q.queue.length, 4), 0, w.id); }
  renderQ();
  speak(S.meta.auto ? w.ex : target(w));
}
function record(w, ok, soft) {
  const t = today(), T = S.meta.today;
  const r = S.rec[w.id] || (S.rec[w.id] = {ef: 2.5, n: 0, iv: 0, d: t, w: 0, c: 0, l: t});
  r.l = t;
  if (ok) r.c++; else r.w++;
  if (Q.kind === 'drill') { if (!ok) sm2(r, 1); }          // 오답 다시 풀기: 틀리면 처음부터
  else if (!Q.graded.has(w.id)) { Q.graded.add(w.id); sm2(r, ok ? (soft ? 3 : 5) : 1); }  // 세션의 첫 답만 간격에 반영
  if (ok && Q.kind === 'new' && !T.ok.includes(w.id)) T.ok.push(w.id);
  if (ok && Q.kind === 'review' && !T.rv.includes(w.id)) T.rv.push(w.id);
  if (!S.meta.days.includes(t)) S.meta.days.push(t);
  if (Q.kind === 'new' && T.set >= 0 && setWords(T.set).every(x => T.ok.includes(x.id)) && !S.meta.setsDone.includes(T.set)) S.meta.setsDone.push(T.set);
  save();
}
const rowHtml = (w, extra) => `<div class="row"><i class="dot ${state(w.id)}"></i><div class="t"><div class="en" lang="en">${esc(w.en)} <span class="pos">${esc(w.pos)}</span></div><div class="ko">${esc(w.ko)}</div></div>${extra || ''}${spk(w.id, 'w')}</div>`;
function finish() {
  const T = S.meta.today, k = Q.kind;
  const setDone = k === 'new' && T.set >= 0 && S.meta.setsDone.includes(T.set) && !newLeft().length;
  bar(1, '완료');
  const title = {review: '복습을 마쳤어요', new: '빈칸 쓰기를 마쳤어요', drill: '다시 풀기를 마쳤어요'}[k];
  stage.innerHTML = `<div class="card"><p class="qlabel">${title}</p>
    <p class="word kr">${setDone ? `Day ${T.set + 1} 완료` : `첫 시도 ${Q.first} / ${Q.total}`}</p>
    <p style="margin:0">${setDone ? `모두 맞혔어요. 처음에 바로 맞힌 단어는 ${Q.first}개예요.` : '처음 보자마자 맞힌 단어 수예요.'}</p></div>
    ${Q.wrongList.length ? `<p class="qlabel">틀렸던 단어 ${Q.wrongList.length}개 · 내일 복습에 다시 나와요</p><div>${Q.wrongList.map(id => rowHtml(BY[id])).join('')}</div>` : ''}`;
  const ns = nextStep();
  sfoot.innerHTML = ns ? `<button class="btn ghost" data-act="close">홈으로</button><button class="btn" data-act="go">${esc(ns)}</button>` : `<button class="btn" data-act="close">홈으로</button>`;
}

/* ===== 화면 ===== */
let view = 'home'; const LV = {q: '', set: -1};
function render() {
  ensureToday();
  for (const v of ['home', 'wrong', 'list', 'stats']) $('#v-' + v).hidden = v !== view;
  document.querySelectorAll('nav.tabs button').forEach(b => { if (b.dataset.v === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  if (view === 'home') renderHome(); else if (view === 'wrong') renderWrong(); else if (view === 'list') renderList(); else renderStats();
}
function renderHome() {
  const T = S.meta.today, now = new Date();
  const dl = `${now.getMonth() + 1}월 ${now.getDate()}일 (${DOW[now.getDay()]})`, st = streak();
  $('#dayTitle').innerHTML = T.set >= 0 ? `Day ${T.set + 1}<small>/ ${SETS}</small>` : '복습 모드';
  const cnt = T.set >= 0 ? setWords(T.set).length : 0;
  $('#daySub').textContent = T.set >= 0 ? `${dl} · 오늘의 단어 ${cnt}개${st ? ` · ${st}일 연속` : ''}` : `${dl} · ${SETS}일 과정을 모두 마쳤어요. 복습만 남았어요${st ? ` · ${st}일 연속` : ''}`;
  const n = dueList().length, rvDone = T.rv.length;
  const steps = [{t: '복습', s: n ? `${n}개 남음` : (rvDone ? `완료 · ${rvDone}개` : '오늘은 없어요'), d: !n}];
  if (T.set >= 0) steps.push({t: '새 단어 카드', s: T.cards ? '완료' : (T.ci ? `${T.ci + 1} / ${cnt}` : `${cnt}개`), d: T.cards}, {t: '빈칸 쓰기', s: `${T.ok.length} / ${cnt}`, d: !newLeft().length});
  $('#steps').innerHTML = steps.map((x, i) => `<li class="${x.d ? 'done' : ''}"><span class="num">${x.d ? '✓' : i + 1}</span><b>${x.t}</b><span>${esc(x.s)}</span></li>`).join('');
  const ns = nextStep();
  let btns = ns ? `<button class="btn" data-act="go">${esc(ns)}</button>` : `<button class="btn" disabled>오늘 학습 완료</button>`;
  if (!ns && nextSet() >= 0) btns += `<button class="btn ghost" data-act="more">다음 Day 미리 하기</button>`;
  const wc = wrongIds().filter(id => S.rec[id].iv < 21).length;
  if (!ns && wc) btns += `<button class="btn ghost" data-act="drillWrong">오답 ${Math.min(wc, 40)}개 다시 풀기</button>`;
  $('#homeBtns').innerHTML = btns;
  $('#chips').innerHTML = T.set >= 0 ? setWords(T.set).map(w => `<span class="chip${T.ok.includes(w.id) ? ' ok' : ''}" lang="en">${esc(w.en)}</span>`).join('') : '';
  renderSettings();
}
function renderSettings() {
  $('#optAuto').checked = !!S.meta.auto;
  $('#optRate').value = String(S.meta.rate);
  const sel = $('#optVoice');
  sel.innerHTML = '<option value="">자동 (미국 영어)</option>' + voices.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  sel.value = voices.some(v => v.voiceURI === S.meta.voice) ? S.meta.voice : '';
  $('#sndStat').textContent = !hasWeb() ? '이 브라우저는 소리 읽기를 지원하지 않아요.' : voices.length ? `영어 목소리 ${voices.length}개를 찾았어요.` : '영어 목소리를 찾는 중이에요.';
}
function renderWrong() {
  const ids = wrongIds();
  if (!ids.length) { $('#wrongBtn').innerHTML = ''; $('#wrongList').innerHTML = '<p class="empty">아직 틀린 단어가 없어요.</p>'; return; }
  const weak = ids.filter(id => S.rec[id].iv < 21);
  $('#wrongBtn').innerHTML = weak.length ? `<button class="btn" data-act="drillWrong">덜 익힌 오답 ${Math.min(weak.length, 40)}개 다시 풀기</button>` : '';
  $('#wrongList').innerHTML = `<h3>${ids.length}개</h3>` + ids.map(id => rowHtml(BY[id], `<span class="badge">틀림 ${S.rec[id].w}</span>`)).join('');
}
function renderList() {
  $('#listLead').textContent = `${W.length}단어를 하루 ${N}개씩 ${SETS}일로 나눴어요.`;
  $('#setsel').innerHTML = [-1, ...Array.from({length: SETS}, (_, i) => i)].map(i => `<button data-act="lset" data-s="${i}" aria-pressed="${LV.set === i}">${i < 0 ? '전체' : 'Day ' + (i + 1)}</button>`).join('');
  renderRows();
}
function renderRows() {
  const q = LV.q.trim().toLowerCase();
  let ws = LV.set >= 0 ? setWords(LV.set) : W;
  if (q) ws = ws.filter(w => w.en.toLowerCase().includes(q) || w.ko.includes(q));
  $('#listBtn').innerHTML = LV.set >= 0 && !q ? `<button class="btn ghost" data-act="drillSet">Day ${LV.set + 1} 단어로 빈칸 쓰기</button>` : '';
  $('#listRows').innerHTML = ws.length ? ws.map(w => rowHtml(w)).join('') : '<p class="empty">찾는 단어가 없어요.</p>';
}
function renderStats() {
  const recs = Object.values(S.rec), m = recs.filter(r => r.iv >= 21).length;
  $('#statsLead').textContent = `${W.length}단어 중 ${recs.length}개를 배웠어요.`;
  $('#kpis').innerHTML = [[streak(), '일 연속', 1], [S.meta.days.length, '일 공부함'], [m, '개 외움'], [recs.length - m, '개 익히는 중']].map(([v, t, h]) => `<div class="kpi${h ? ' hot' : ''}"><b>${v}</b><span>${t}</span></div>`).join('');
  const t = today(), days = new Set(S.meta.days); let c = '';
  for (let i = 27; i >= 0; i--) { const d = addD(t, -i); c += `<i class="${days.has(d) ? 'on' : ''}${i === 0 ? ' now' : ''}" title="${d}"></i>`; }
  $('#cal').innerHTML = c;
  $('#bars').innerHTML = Array.from({length: SETS}, (_, i) => {
    const ws = setWords(i), k = ws.filter(w => S.rec[w.id] && S.rec[w.id].n >= 2).length, p = Math.round(k / ws.length * 100);
    return `<div class="bar${S.meta.setsDone.includes(i) ? ' done' : ''}"><span>Day ${i + 1}</span><span class="track"><i style="width:${p}%"></i></span><span>${p}%</span></div>`;
  }).join('');
}

/* ===== 백업 ===== */
function exportData() {
  const blob = new Blob([JSON.stringify({app: 'toeic-vocab', v: 1, saved: new Date().toISOString(), ...S}, null, 1)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `toeic-vocab-backup-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importData(file) {
  if (!file || file.size > 2e6) { toast('불러올 수 없는 파일이에요.'); return; }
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
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const a = el.dataset.act, c = Q && Q.cur;
  if (a === 'say') { e.stopPropagation(); say(el.dataset.id, el.dataset.k, true); return; }
  if (a === 'slow') { const w = BY[el.dataset.id]; if (w) speak(w.ex, true, 0.7); return; }
  if (a === 'sndTest') { speak('Welcome to the meeting.', true); return; }
  if (a === 'tab') { view = el.dataset.v; render(); window.scrollTo(0, 0); }
  else if (a === 'go') go();
  else if (a === 'close') closeStudy();
  else if (a === 'flip') { if (Q && Q.kind === 'cards') { Q.flip = !Q.flip; renderCard(); } }
  else if (a === 'next') cardMove(1);
  else if (a === 'prev') cardMove(-1);
  else if (a === 'skipCards') { const T = S.meta.today; T.cards = true; T.ci = 0; save(); go(); }
  else if (a === 'check') submitType();
  else if (a === 'idk') { if (c && !c.answered) { grabTyped(); finishQ(false); } }
  else if (a === 'hint1' || a === 'hintM') { if (c && !c.answered) { grabTyped(); c[a === 'hint1' ? 'h1' : 'hm'] = 1; c.msg = ''; renderQ(); } }
  else if (a === 'qnext') nextQ();
  else if (a === 'more') { const s = nextSet(); if (s < 0) return; const T = S.meta.today; T.set = s; T.cards = false; T.ci = 0; T.ok = []; save(); go(); }
  else if (a === 'drillWrong') { const ids = wrongIds().filter(id => S.rec[id].iv < 21).slice(0, 40); if (ids.length) startQuiz('drill', ids); }
  else if (a === 'drillSet' && LV.set >= 0) startQuiz('drill', setWords(LV.set).map(w => w.id));
  else if (a === 'lset') { LV.set = +el.dataset.s; renderList(); }
  else if (a === 'export') exportData();
  else if (a === 'import') $('#importFile').click();
});
document.addEventListener('keydown', e => {
  if (study.hidden || !Q || e.isComposing) return;
  if (e.key === 'Escape') { closeStudy(); return; }
  if (Q.kind === 'cards') {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (Q.flip) cardMove(1); else { Q.flip = true; renderCard(); } }
    else if (e.key === 'ArrowRight') cardMove(1); else if (e.key === 'ArrowLeft') cardMove(-1);
    return;
  }
  const c = Q.cur; if (!c || e.key !== 'Enter') return;
  e.preventDefault();
  if (!c.answered) submitType(); else nextQ();
});
$('#q').addEventListener('input', e => { LV.q = e.target.value; renderRows(); });
$('#optAuto').addEventListener('change', e => { S.meta.auto = e.target.checked; save(); });
$('#optRate').addEventListener('change', e => { S.meta.rate = +e.target.value; save(); });
$('#optVoice').addEventListener('change', e => { S.meta.voice = e.target.value; save(); speak('Hello, welcome to the meeting.', true); });
$('#importFile').addEventListener('change', e => { importData(e.target.files[0]); e.target.value = ''; });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && study.hidden && W.length) render(); });

/* ===== 시작 ===== */
fetch('words.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(data => {
  const seen = new Set();
  W = (Array.isArray(data) ? data : []).filter(x => x && typeof x.en === 'string' && typeof x.ex === 'string' && /\[.+?\]/.test(x.ex) && !seen.has(x.en.toLowerCase()) && seen.add(x.en.toLowerCase()))
    .map((x, i) => ({id: x.en.toLowerCase(), en: x.en, pos: String(x.pos || ''), ko: String(x.ko || ''), ex: x.ex, exko: String(x.exko || ''), set: Math.floor(i / N)}));
  if (!W.length) throw new Error('empty');
  W.forEach(w => { BY[w.id] = w; });
  SETS = Math.ceil(W.length / N);
  load();
  render();
}).catch(() => {
  $('#dayTitle').textContent = '단어를 못 불러왔어요';
  $('#daySub').textContent = 'words.json 파일이 index.html과 같은 곳에 있는지 확인해 주세요. 파일을 PC에서 바로 열면 동작하지 않고, GitHub Pages 주소로 열어야 해요.';
});
if (hasWeb()) { loadVoices(); try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) {} setTimeout(loadVoices, 1500); }
else renderSettings();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
