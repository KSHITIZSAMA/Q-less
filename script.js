const $ = (s) => document.querySelector(s);

let gtT;
function gt(m) {
  const t = $('#tg');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(gtT);
  gtT = setTimeout(() => (t.hidden = true), 2600);
}

let pT;
function push(m) {
  const p = $('#push');
  p.textContent = '🔔 ' + m;
  p.hidden = false;
  clearTimeout(pT);
  pT = setTimeout(() => (p.hidden = true), 4200);
}

function next(sim) {
  if (!sim) snap();
  const c = cur();
  if (c) {
    c.st = 'done';
    S.done++;
    L('Completed #' + c.t);
  }
  const w = W()[0];
  if (w) {
    w.st = 'serving';
    w.t0 = Date.now();
    L('Called #' + w.t + ' ' + w.name);
  } else {
    L('Queue is empty');
  }
  persistState();
  userView();
}

function join() {
  if (!S.open) {
    gt('Queue is paused. Please try again soon.');
    return;
  }
  const deptSelect = $('#dept-select');
  const dept = deptSelect ? deptSelect.value : 'General OPD';
  const e = {
    id: S.n,
    t: S.n++,
    name: 'You',
    dept,
    st: 'waiting',
    me: 1,
    pri: 0,
    t0: Date.now(),
  };
  S.E.push(e);
  S.al = {};
  L('#' + e.t + ' joined ' + dept + ' from app');
  persistState();
  userView();
}

function leave() {
  const e = me();
  if (!e) return;
  e.st = 'cancelled';
  L('#' + e.t + ' left the queue');
  persistState();
  userView();
}

function msg() {
  const e = me();
  if (!e) return;
  S.msgs.unshift({ t: e.t, text: 'I’m 10 minutes away' });
  L('Message from #' + e.t);
  gt('Message sent to the desk');
  persistState();
  userView();
}

let lastBroadcast = S.bc;

function userView() {
  const m = me();
  const w = W();
  const c = cur();
  if (S.bc && S.bc !== lastBroadcast) {
    push(S.bc);
  }
  lastBroadcast = S.bc;

  let h = `<div class="ph"><span>CityCare Hospital</span><span class="pill ${S.open ? '' : 'w'}">${S.open ? 'Open' : 'Paused'}</span></div>`;
  if (S.bc) h += `<div class="bn">📢 ${esc(S.bc)}</div>`;
  const now = `<div class="now"><small>Now serving</small><big>${c ? '#' + c.t : '–'}</big></div>`;

  if (!m || !['waiting', 'serving'].includes(m.st)) {
    const t =
      {
        done: 'Visit completed. Thank you!',
        cancelled: 'You left the queue.',
        noshow: 'Staff marked you as no-show.',
        removed: 'Staff removed you from the queue.',
      }[m && m.st] || '';
    h +=
      now +
      `<div class="info"><div><b>${w.length}</b><small>waiting</small></div><div><b>~${(w.length + 1) * S.avg} min</b><small>estimated wait</small></div></div>` +
      (t ? `<p class="mut">${t}</p>` : '') +
      `<select id="dept-select" aria-label="Department"><option>General OPD</option><option>Cardiology</option><option>Pediatrics</option></select><button class="pb" onclick="join()">Join queue</button>`;
  } else if (m.st === 'serving') {
    h += `<div class="turn"><b>It’s your turn</b><span>Please go to counter 2</span><span style="margin-top:10px">Arrive within <b id="gr" style="display:inline;font-size:inherit"></b></span></div>`;
  } else {
    const a = w.indexOf(m);
    if (m.p0 == null) m.p0 = Math.max(a, 1);
    const r = S.msgs.find((x) => x.t === m.t && x.r);
    h +=
      now +
      `<div class="mybig"><small class="mut">Your token · ${esc(m.dept || 'General OPD')}</small><big>#${m.t}</big></div>` +
      `<div class="info"><div><b>${a}</b><small>people ahead</small></div><div><b>~${(a + 1) * S.avg} min</b><small>estimated wait</small></div></div>` +
      `<div class="bar"><i style="width:${Math.round((1 - a / m.p0) * 100)}%"></i></div>` +
      (r ? `<p class="bn">Desk: ${esc(r.r)}</p>` : '') +
      `<button class="sb" onclick="msg()">💬 Send “I’m 10 minutes away”</button>` +
      `<button class="lk" onclick="leave()">Leave queue</button>`;

    [
      [3, '3 people ahead of you. Start heading to the location.'],
      [2, '2 people ahead of you.'],
      [1, '1 person ahead of you.'],
      [0, 'You are next.'],
    ].forEach(([k, text]) => {
      if (a === k && !S.al[k]) {
        S.al[k] = 1;
        push(text);
      }
    });
  }

  if (m && m.st === 'serving' && !S.al.t) {
    S.al.t = 1;
    push('It’s your turn. Please go to counter 2.');
  }

  $('#uv').innerHTML = h;
}

let hn = 12;
function hero() {
  const a = 17 - hn;
  const b = $('#hb');
  b.textContent = hn;
  b.classList.remove('pop');
  void b.offsetWidth;
  b.classList.add('pop');
  $('#ha').textContent = Math.max(a, 0);
  $('#he').textContent = a > 0 ? '~' + a * S.avg + ' min' : 'Your turn';
}

try {
  const savedTheme = localStorage.getItem('queueease_theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.setAttribute('data-theme', savedTheme);
  }
} catch {
  // Ignore storage errors.
}

setInterval(() => {
  hn = hn >= 17 ? 12 : hn + 1;
  hero();
}, 3200);

setInterval(() => {
  const c = cur();
  if (!c) return;
  const s = Math.floor((Date.now() - c.t0) / 1000);
  const g = $('#gr');
  if (g) g.textContent = formatTime(Math.max(0, S.grace * 60 - s));
}, 1000);

subscribeToSync(userView);
hero();
userView();
