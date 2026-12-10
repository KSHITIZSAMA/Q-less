const $ = (s) => document.querySelector(s);

const filterState = {
  query: '',
  dept: 'all',
};

let toastTimer;
function gt(message) {
  const el = $('#tg');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2600);
}

function initTheme() {
  const saved = localStorage.getItem('queueease_theme');
  if (saved === 'dark' || saved === 'light') {
    document.documentElement.setAttribute('data-theme', saved);
  }
  updateThemeButton();
}

function updateThemeButton() {
  const btn = $('#theme-btn');
  if (!btn) return;
  const current = document.documentElement.getAttribute('data-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = current ? current === 'dark' : prefersDark;
  btn.textContent = isDark ? '☀ Light theme' : '☾ Dark theme';
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = current ? current === 'dark' : prefersDark;
  const nextTheme = isDark ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', nextTheme);
  localStorage.setItem('queueease_theme', nextTheme);
  updateThemeButton();
}

function isAuthed() {
  try {
    return sessionStorage.getItem(AUTH_KEY) === '1';
  } catch {
    return false;
  }
}

function setAuthed(val) {
  try {
    if (val) sessionStorage.setItem(AUTH_KEY, '1');
    else sessionStorage.removeItem(AUTH_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function syncAuthView() {
  const authed = isAuthed();
  $('#login-view').hidden = authed;
  $('#dash-view').hidden = !authed;
  S.adm = authed;
  if (authed) renderAdmin();
}

function fillDemo() {
  $('#em').value = 'admin@citycare.in';
  $('#pw').value = 'admin123';
}

function login(e) {
  e.preventDefault();
  if ($('#em').value.trim() === 'admin@citycare.in' && $('#pw').value === 'admin123') {
    setAuthed(true);
    L('Admin signed in');
    persistState();
    syncAuthView();
  } else {
    const form = $('#lg');
    form.classList.remove('err');
    void form.offsetWidth;
    form.classList.add('err');
    $('#lm').textContent = 'Email or password is incorrect. Use admin@citycare.in / admin123.';
    $('#lm').style.color = 'var(--bd)';
  }
}

function logout() {
  setAuthed(false);
  L('Admin signed out');
  persistState();
  syncAuthView();
}

function undo() {
  const prev = S.h.pop();
  if (!prev) {
    gt('Nothing to undo');
    return;
  }
  Object.assign(S, JSON.parse(prev));
  persistState();
  renderAdmin();
  gt('Reverted last action');
}

function next() {
  snap();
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
    gt('Now serving #' + w.t);
  } else {
    L('Queue is empty');
    gt('Queue is empty');
  }
  persistState();
  renderAdmin();
}

function noShowCurrent() {
  const c = cur();
  if (!c) {
    gt('Nobody is currently being served');
    return;
  }
  snap();
  c.st = 'noshow';
  L('Marked no-show #' + c.t + ' ' + c.name);
  const w = W()[0];
  if (w) {
    w.st = 'serving';
    w.t0 = Date.now();
    L('Called #' + w.t + ' ' + w.name);
  }
  persistState();
  renderAdmin();
  gt('Marked #' + c.t + ' as no-show');
}

function rm(id, mode) {
  snap();
  const e = S.E.find((x) => x.id === id);
  if (!e) return;
  e.st = mode;
  L((mode === 'noshow' ? 'Marked no-show #' : 'Removed #') + e.t + ' ' + e.name);
  persistState();
  renderAdmin();
}

function mv(id, dir) {
  snap();
  const w = W();
  const i = w.findIndex((x) => x.id === id);
  const j = i + dir;
  if (j < 0 || j >= w.length) return;
  const a = S.E.indexOf(w[i]);
  const b = S.E.indexOf(w[j]);
  [S.E[a], S.E[b]] = [S.E[b], S.E[a]];
  L('Moved #' + w[i].t + (dir < 0 ? ' up' : ' down'));
  persistState();
  renderAdmin();
}

function pri(id) {
  snap();
  const e = S.E.find((x) => x.id === id);
  if (!e) return;
  e.pri = e.pri ? 0 : 1;
  if (e.pri) {
    S.E.splice(S.E.indexOf(e), 1);
    const firstWaiting = S.E.findIndex((x) => x.st === 'waiting');
    S.E.splice(firstWaiting < 0 ? S.E.length : firstWaiting, 0, e);
    L('Priority set for #' + e.t);
  } else {
    L('Priority cleared for #' + e.t);
  }
  persistState();
  renderAdmin();
}

function walk(e) {
  if (e) e.preventDefault();
  const input = $('#wn');
  const val = input.value.trim();
  if (!val) return;
  const dept = $('#wd').value;
  const isPriority = $('#wp').checked;
  snap();
  const entry = {
    id: S.n,
    t: S.n++,
    name: val + ' (walk-in)',
    dept,
    st: 'waiting',
    pri: isPriority ? 1 : 0,
    t0: Date.now(),
  };
  if (isPriority) {
    const firstWaiting = S.E.findIndex((x) => x.st === 'waiting');
    S.E.splice(firstWaiting < 0 ? S.E.length : firstWaiting, 0, entry);
    L('Added priority walk-in #' + entry.t + ' ' + val);
  } else {
    S.E.push(entry);
    L('Added walk-in #' + entry.t + ' ' + val);
  }
  input.value = '';
  $('#wp').checked = false;
  persistState();
  renderAdmin();
  gt('Added walk-in #' + entry.t);
}

function tog() {
  snap();
  S.open = !S.open;
  L(S.open ? 'Queue opened' : 'Queue paused');
  persistState();
  renderAdmin();
  gt(S.open ? 'Queue is now open' : 'Queue paused');
}

function cfg(key, delta) {
  S[key] = Math.max(1, S[key] + delta);
  L((key === 'avg' ? 'Average time set to ' : 'Grace timer set to ') + S[key] + ' min');
  persistState();
  renderAdmin();
}

function bcast(e) {
  if (e) e.preventDefault();
  const input = $('#bx');
  const val = input.value.trim();
  if (!val) return;
  snap();
  S.bc = val;
  L('Broadcast: ' + val);
  input.value = '';
  persistState();
  renderAdmin();
  gt('Broadcast sent to all waiting users');
}

function usePreset(text) {
  $('#bx').value = text;
  $('#bx').focus();
}

function clearBroadcast() {
  if (!S.bc) return;
  snap();
  S.bc = '';
  L('Broadcast cleared');
  persistState();
  renderAdmin();
  gt('Broadcast cleared');
}

function rep(index, customText) {
  const m = S.msgs[index];
  if (!m) return;
  const replyText = (customText || '').trim() || 'Thanks, please come to the desk.';
  m.r = replyText;
  L('Replied to #' + m.t);
  persistState();
  renderAdmin();
  gt('Reply sent to #' + m.t);
}

function sendCustomReply(e, index) {
  e.preventDefault();
  const input = e.target.querySelector('input');
  if (!input || !input.value.trim()) return;
  rep(index, input.value);
}

function clearAuditLog() {
  S.log = [];
  persistState();
  renderAdmin();
  gt('Audit log cleared');
}

function handleReset() {
  resetDemoState();
  renderAdmin();
  gt('Demo queue restored');
}

function setFilter(patch) {
  Object.assign(filterState, patch);
  document.querySelectorAll('#dept-chips .adm-chip').forEach((chip) => {
    const isAll = chip.textContent === 'All' && filterState.dept === 'all';
    const isDept = chip.textContent === filterState.dept;
    chip.classList.toggle('active', isAll || isDept);
  });
  renderWaitingList();
}

function renderWaitingList() {
  const waiting = W();
  const q = filterState.query.trim().toLowerCase();
  const filtered = waiting.filter((e) => {
    const matchesDept = filterState.dept === 'all' || (e.dept || 'General OPD') === filterState.dept;
    const matchesQuery =
      !q ||
      e.name.toLowerCase().includes(q) ||
      ('#' + e.t).includes(q) ||
      (e.dept || '').toLowerCase().includes(q);
    return matchesDept && matchesQuery;
  });

  $('#wl-summary').textContent =
    filtered.length === waiting.length
      ? `${waiting.length} ${waiting.length === 1 ? 'person' : 'people'} waiting`
      : `Showing ${filtered.length} of ${waiting.length} waiting`;

  $('#wl').innerHTML = filtered.length
    ? filtered
        .map((e) => {
          const pos = waiting.indexOf(e);
          const est = (pos + 1) * S.avg;
          return `<div class="r">
            <span class="tk">#${e.t}</span>
            <span class="nm">
              <strong>${esc(e.name)}</strong>
              <span class="adm-row-meta">
                <span class="adm-dept-pill">${esc(e.dept || 'General OPD')}</span>
                <span class="mut">~${est} min wait</span>
                ${e.pri ? '<em>★ Priority</em>' : ''}
              </span>
            </span>
            <span class="ac">
              <button type="button" aria-label="Move up" title="Move up" onclick="mv(${e.id}, -1)">▲</button>
              <button type="button" aria-label="Move down" title="Move down" onclick="mv(${e.id}, 1)">▼</button>
              <button type="button" onclick="pri(${e.id})">${e.pri ? '★ Unstar' : '★ Priority'}</button>
              <button type="button" onclick="rm(${e.id}, 'noshow')">No-show</button>
              <button type="button" class="d" onclick="rm(${e.id}, 'removed')">Remove</button>
            </span>
          </div>`;
        })
        .join('')
    : '<p class="mut" style="padding-top:10px">No matching patients in the waiting queue.</p>';
}

function renderAdmin() {
  const waiting = W();
  const c = cur();
  const priorityCount = waiting.filter((e) => e.pri).length;
  const noShowCount = 3 + S.E.filter((e) => e.st === 'noshow').length;
  const pendingMsgs = S.msgs.filter((m) => !m.r).length;

  // Sidebar & header status
  $('#status-dot').classList.toggle('paused', !S.open);
  $('#status-title').textContent = S.open ? 'Queue Open' : 'Queue Paused';
  $('#status-sub').textContent = S.open ? 'Accepting app & walk-in tokens' : 'New joins temporarily paused';
  $('#tb').textContent = S.open ? 'Pause queue' : 'Open queue';

  const badge = $('#msg-badge');
  badge.textContent = pendingMsgs;
  badge.hidden = pendingMsgs === 0;

  // KPI Cards
  $('#st').innerHTML = [
    [waiting.length, 'Waiting now', priorityCount ? `${priorityCount} priority` : 'Normal flow'],
    [37 + S.done, 'Served today', 'Across all counters'],
    ['~' + S.avg + ' min', 'Avg per token', `${S.grace} min grace window`],
    [noShowCount, 'No-shows today', 'Updated live'],
  ]
    .map(
      ([val, label, sub]) =>
        `<div class="card"><b>${val}</b><small>${label}</small><span class="adm-stat-sub">${sub}</span></div>`
    )
    .join('');

  // Now Serving console
  $('#nw-token').textContent = c ? '#' + c.t : '–';
  $('#nw-name').textContent = c ? c.name : 'Nobody in service';
  const deptEl = $('#nw-dept');
  if (c && c.dept) {
    deptEl.textContent = c.dept;
    deptEl.hidden = false;
  } else {
    deptEl.hidden = true;
  }

  $('#cf').innerHTML = `
    <span>Average per number</span>
    <button type="button" class="s" onclick="cfg('avg', -1)">−</button>
    <b>${S.avg} min</b>
    <button type="button" class="s" onclick="cfg('avg', 1)">+</button>
    <span style="margin-left:8px">Grace timer</span>
    <button type="button" class="s" onclick="cfg('grace', -1)">−</button>
    <b>${S.grace} min</b>
    <button type="button" class="s" onclick="cfg('grace', 1)">+</button>
  `;

  // Waiting queue
  renderWaitingList();

  // Active broadcast
  const bcBox = $('#bc-active');
  if (S.bc) {
    bcBox.hidden = false;
    $('#bc-text').textContent = '📢 Active: ' + S.bc;
  } else {
    bcBox.hidden = true;
  }

  // Chat inbox
  $('#ib-count').textContent = `${S.msgs.length} ${S.msgs.length === 1 ? 'message' : 'messages'}`;
  $('#ib').innerHTML = S.msgs.length
    ? S.msgs
        .map(
          (m, i) => `<div class="adm-msg">
            <div class="adm-msg-top">
              <span class="tk">#${m.t}</span>
              <span class="nm">${esc(m.text)}</span>
              ${
                m.r
                  ? `<em class="adm-replied">Replied</em>`
                  : `<button type="button" class="s" onclick="rep(${i})">Quick reply</button>`
              }
            </div>
            ${
              m.r
                ? `<p class="adm-reply-preview">Desk: ${esc(m.r)}</p>`
                : `<form class="adm-reply-form" onsubmit="sendCustomReply(event, ${i})">
                    <input class="ai" placeholder="Write a custom reply...">
                    <button type="submit" class="b2">Send</button>
                  </form>`
            }
          </div>`
        )
        .join('')
    : '<p class="mut">No messages yet. Visitors can message the desk from the live phone app.</p>';

  // Audit log
  $('#lgs').innerHTML =
    S.log
      .slice(0, 12)
      .map((entry) => `<p>${esc(entry)}</p>`)
      .join('') || '<p>No actions recorded yet.</p>';

  updateTimers();
}

function updateTimers() {
  const clockEl = $('#adm-clock');
  if (clockEl) {
    clockEl.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const c = cur();
  const tmEl = $('#tm');
  const grEl = $('#gr-adm');
  if (!c) {
    if (tmEl) tmEl.textContent = '00:00';
    if (grEl) grEl.textContent = '00:00';
    return;
  }
  const elapsed = Math.max(0, Math.floor((Date.now() - c.t0) / 1000));
  if (tmEl) tmEl.textContent = formatTime(elapsed);
  if (grEl) grEl.textContent = formatTime(Math.max(0, S.grace * 60 - elapsed));
}

// Highlight active sidebar nav item on click
document.querySelectorAll('.adm-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    document.querySelectorAll('.adm-nav a').forEach((a) => a.classList.remove('active'));
    link.classList.add('active');
  });
});

initTheme();
syncAuthView();
subscribeToSync(() => {
  if (isAuthed()) renderAdmin();
});
setInterval(updateTimers, 1000);
