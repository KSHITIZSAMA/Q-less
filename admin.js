const filterState = {
  query: '',
  dept: 'all',
};

let activeConsoleDept = 'all';
const replyDrafts = {};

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
  qs('#login-view').hidden = authed;
  qs('#dash-view').hidden = !authed;
  S.adm = authed;
  if (authed) renderAdmin();
}

function fillDemo() {
  qs('#em').value = 'admin@citycare.in';
  qs('#pw').value = 'admin123';
}

function handleLogin(e) {
  e.preventDefault();
  if (qs('#em').value.trim() === 'admin@citycare.in' && qs('#pw').value === 'admin123') {
    setAuthed(true);
    L('Admin signed in');
    persistState();
    syncAuthView();
  } else {
    const form = qs('#lg');
    form.classList.remove('err');
    void form.offsetWidth;
    form.classList.add('err');
    qs('#lm').textContent = 'Email or password is incorrect. Use admin@citycare.in / admin123.';
    qs('#lm').style.color = 'var(--bd)';
  }
}

function handleLogout() {
  setAuthed(false);
  L('Admin signed out');
  persistState();
  syncAuthView();
}

function handleUndo() {
  if (!safeUndo()) {
    showToast('Nothing to undo');
    return;
  }
  renderAdmin();
  showToast('Reverted last action');
}

function handleCallNext() {
  const res = advanceQueue(activeConsoleDept);
  renderAdmin();
  if (res.called) {
    showToast('Now serving #' + res.called.t + ' (' + (res.called.dept || 'General OPD') + ')');
  } else {
    showToast(activeConsoleDept === 'all' ? 'Queue is empty' : activeConsoleDept + ' queue is empty');
  }
}

function handleNoShowCurrent() {
  const c = cur(activeConsoleDept);
  if (!c) {
    showToast('Nobody is currently being served in this view');
    return;
  }
  snap();
  const dept = c.dept || 'General OPD';
  c.st = 'noshow';
  L('Marked no-show #' + c.t + ' ' + c.name + ' (' + dept + ')');
  const nextInDept = W(dept)[0];
  if (nextInDept) {
    nextInDept.st = 'serving';
    nextInDept.t0 = Date.now();
    L('Called #' + nextInDept.t + ' ' + nextInDept.name + ' (' + dept + ')');
  }
  persistState();
  renderAdmin();
  showToast('Marked #' + c.t + ' as no-show');
}

function removeEntry(id, mode) {
  snap();
  const e = S.E.find((x) => x.id === id);
  if (!e) return;
  e.st = mode;
  L((mode === 'noshow' ? 'Marked no-show #' : 'Removed #') + e.t + ' ' + e.name);
  persistState();
  renderAdmin();
}

function handleWalkIn(e) {
  e.preventDefault();
  const input = qs('#wn');
  const val = input.value.trim();
  if (!val) return;
  const dept = qs('#wd').value;
  const isPriority = qs('#wp').checked;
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
    S.E.splice(findPriorityInsertIndex(), 0, entry);
    L('Added priority walk-in #' + entry.t + ' ' + val);
  } else {
    S.E.push(entry);
    L('Added walk-in #' + entry.t + ' ' + val);
  }
  input.value = '';
  qs('#wp').checked = false;
  persistState();
  renderAdmin();
  showToast('Added walk-in #' + entry.t);
}

function toggleQueueOpen() {
  snap();
  S.open = !S.open;
  L(S.open ? 'Queue opened' : 'Queue paused');
  persistState();
  renderAdmin();
  showToast(S.open ? 'Queue is now open' : 'Queue paused');
}

function updateConfig(key, delta) {
  S[key] = Math.max(1, S[key] + delta);
  L((key === 'avg' ? 'Average time set to ' : 'Grace timer set to ') + S[key] + ' min');
  persistState();
  renderAdmin();
}

function handleBroadcast(e) {
  e.preventDefault();
  const input = qs('#bx');
  const val = input.value.trim();
  if (!val) return;
  snap();
  S.bc = val;
  L('Broadcast: ' + val);
  input.value = '';
  persistState();
  renderAdmin();
  showToast('Broadcast sent to all waiting users');
}

function clearBroadcast() {
  if (!S.bc) return;
  snap();
  S.bc = '';
  L('Broadcast cleared');
  persistState();
  renderAdmin();
  showToast('Broadcast cleared');
}

function replyToMessage(index, customText) {
  const m = S.msgs[index];
  if (!m) return;
  const replyText = (customText || '').trim() || 'Thanks, please come to the desk.';
  m.r = replyText;
  delete replyDrafts[m.id || index];
  L('Replied to #' + m.t);
  persistState();
  renderAdmin();
  showToast('Reply sent to #' + m.t);
}

function setConsoleDept(dept) {
  activeConsoleDept = dept;
  qsa('#console-dept-tabs .adm-dept-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.getAttribute('data-dept') === dept);
  });
  renderAdmin();
}

function setFilter(patch) {
  Object.assign(filterState, patch);
  qsa('#dept-chips .adm-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.getAttribute('data-dept') === filterState.dept);
  });
  renderWaitingList();
}

function renderWaitingList() {
  const allWaiting = W();
  const pace = getLivePaceMinutes();
  const q = filterState.query.trim().toLowerCase();
  const filtered = allWaiting.filter((e) => {
    const dept = e.dept || 'General OPD';
    const matchesDept = filterState.dept === 'all' || dept === filterState.dept;
    const matchesQuery =
      !q ||
      e.name.toLowerCase().includes(q) ||
      ('#' + e.t).includes(q) ||
      dept.toLowerCase().includes(q);
    return matchesDept && matchesQuery;
  });

  qs('#wl-summary').textContent =
    filtered.length === allWaiting.length
      ? `${allWaiting.length} ${allWaiting.length === 1 ? 'person' : 'people'} waiting`
      : `Showing ${filtered.length} of ${allWaiting.length} waiting`;

  qs('#wl').innerHTML = filtered.length
    ? filtered
        .map((e) => {
          const dept = e.dept || 'General OPD';
          const deptWaiting = W(dept);
          const posInDept = deptWaiting.indexOf(e);
          const est = (Math.max(posInDept, 0) + 1) * pace;
          return `<div class="r">
            <span class="tk">#${e.t}</span>
            <span class="nm">
              <strong>${esc(e.name)}</strong>
              <span class="adm-row-meta">
                <span class="dept-pill">${esc(dept)}</span>
                <span class="mut">~${est} min wait</span>
                ${e.pri ? '<em>★ Priority</em>' : ''}
              </span>
            </span>
            <span class="ac">
              <button type="button" aria-label="Move up" title="Move up" data-action="mv" data-id="${e.id}" data-dir="-1">▲</button>
              <button type="button" aria-label="Move down" title="Move down" data-action="mv" data-id="${e.id}" data-dir="1">▼</button>
              <button type="button" data-action="pri" data-id="${e.id}">${e.pri ? '★ Unstar' : '★ Priority'}</button>
              <button type="button" data-action="rm" data-id="${e.id}" data-mode="noshow">No-show</button>
              <button type="button" class="d" data-action="rm" data-id="${e.id}" data-mode="removed">Remove</button>
            </span>
          </div>`;
        })
        .join('')
    : '<p class="mut" style="padding-top:10px">No matching patients in the waiting queue.</p>';
}

function renderInbox() {
  const container = qs('#ib');
  // Preserve any active draft inputs before re-rendering
  qsa('.adm-reply-input', container).forEach((input) => {
    const key = input.getAttribute('data-draft-key');
    if (key) replyDrafts[key] = input.value;
  });

  const activeEl = document.activeElement;
  const activeDraftKey =
    activeEl && activeEl.classList.contains('adm-reply-input')
      ? activeEl.getAttribute('data-draft-key')
      : null;
  const selStart = activeDraftKey ? activeEl.selectionStart : null;

  qs('#ib-count').textContent = `${S.msgs.length} ${S.msgs.length === 1 ? 'message' : 'messages'}`;
  container.innerHTML = S.msgs.length
    ? S.msgs
        .map((m, i) => {
          const draftKey = String(m.id || i);
          const draftVal = replyDrafts[draftKey] || '';
          return `<div class="adm-msg">
            <div class="adm-msg-top">
              <span class="tk">#${m.t}</span>
              <span class="nm">${esc(m.text)}</span>
              ${
                m.r
                  ? `<em class="adm-replied">Replied</em>`
                  : `<button type="button" class="s" data-action="quick-reply" data-idx="${i}">Quick reply</button>`
              }
            </div>
            ${
              m.r
                ? `<p class="adm-reply-preview">Desk: ${esc(m.r)}</p>`
                : `<form class="adm-reply-form" data-idx="${i}">
                    <input class="ai adm-reply-input" data-draft-key="${esc(draftKey)}" value="${esc(
                      draftVal
                    )}" placeholder="Write a custom reply...">
                    <button type="submit" class="b2">Send</button>
                  </form>`
            }
          </div>`;
        })
        .join('')
    : '<p class="mut">No messages yet. Visitors can message the desk from the live phone app.</p>';

  if (activeDraftKey) {
    const restored = qs(`.adm-reply-input[data-draft-key="${activeDraftKey}"]`, container);
    if (restored) {
      restored.focus();
      if (selStart != null) restored.setSelectionRange(selStart, selStart);
    }
  }
}

function renderAdmin() {
  const waiting = W();
  const c = cur(activeConsoleDept);
  const priorityCount = waiting.filter((e) => e.pri).length;
  const noShowCount = 3 + S.E.filter((e) => e.st === 'noshow').length;
  const pendingMsgs = S.msgs.filter((m) => !m.r).length;
  const livePace = getLivePaceMinutes();

  qs('#status-dot').classList.toggle('paused', !S.open);
  qs('#status-title').textContent = S.open ? 'Queue Open' : 'Queue Paused';
  qs('#status-sub').textContent = S.open ? 'Accepting app & walk-in tokens' : 'New joins temporarily paused';
  qs('#tb').textContent = S.open ? 'Pause queue' : 'Open queue';
  qs('#call-btn-sub').textContent = activeConsoleDept === 'all' ? 'Advance line' : activeConsoleDept;

  const badge = qs('#msg-badge');
  badge.textContent = pendingMsgs;
  badge.hidden = pendingMsgs === 0;

  qs('#st').innerHTML = [
    [waiting.length, 'Waiting now', priorityCount ? `${priorityCount} priority` : 'Normal flow'],
    [37 + S.done, 'Served today', 'Across all counters'],
    ['~' + livePace + ' min', 'Live pace / token', `Target ${S.avg} min · ${S.grace} min grace`],
    [noShowCount, 'No-shows today', 'Updated live'],
  ]
    .map(
      ([val, label, sub]) =>
        `<div class="card"><b>${val}</b><small>${label}</small><span class="adm-stat-sub">${sub}</span></div>`
    )
    .join('');

  qs('#nw-label').textContent =
    activeConsoleDept === 'all' ? 'Now serving (latest)' : `Now serving · ${activeConsoleDept}`;
  qs('#nw-token').textContent = c ? '#' + c.t : '–';
  qs('#nw-name').textContent = c ? c.name : 'Nobody in service';
  const deptEl = qs('#nw-dept');
  if (c && c.dept) {
    deptEl.textContent = c.dept + ' · ' + getDeptMeta(c.dept).counter;
    deptEl.hidden = false;
  } else {
    deptEl.hidden = true;
  }

  qs('#cf').innerHTML = `
    <span>Target per number</span>
    <button type="button" class="s" data-action="cfg" data-key="avg" data-delta="-1">−</button>
    <b>${S.avg} min</b>
    <button type="button" class="s" data-action="cfg" data-key="avg" data-delta="1">+</button>
    <span style="margin-left:8px">Grace timer</span>
    <button type="button" class="s" data-action="cfg" data-key="grace" data-delta="-1">−</button>
    <b>${S.grace} min</b>
    <button type="button" class="s" data-action="cfg" data-key="grace" data-delta="1">+</button>
  `;

  renderWaitingList();

  const bcBox = qs('#bc-active');
  if (S.bc) {
    bcBox.hidden = false;
    qs('#bc-text').textContent = '📢 Active: ' + S.bc;
  } else {
    bcBox.hidden = true;
  }

  renderInbox();

  qs('#lgs').innerHTML =
    S.log
      .slice(0, 12)
      .map((entry) => `<p>${esc(entry)}</p>`)
      .join('') || '<p>No actions recorded yet.</p>';

  updateTimers();
}

function updateTimers() {
  const clockEl = qs('#adm-clock');
  if (clockEl) {
    clockEl.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const c = cur(activeConsoleDept);
  const tmEl = qs('#tm');
  const grEl = qs('#gr-adm');
  if (!c) {
    if (tmEl) tmEl.textContent = '00:00';
    if (grEl) grEl.textContent = '00:00';
    return;
  }
  const elapsed = Math.max(0, Math.floor((Date.now() - c.t0) / 1000));
  if (tmEl) tmEl.textContent = formatTime(elapsed);
  if (grEl) grEl.textContent = formatTime(Math.max(0, S.grace * 60 - elapsed));
}

// Delegated event listeners
document.addEventListener('click', (ev) => {
  const navLink = ev.target.closest('.adm-nav a');
  if (navLink) {
    qsa('.adm-nav a').forEach((a) => a.classList.remove('active'));
    navLink.classList.add('active');
    return;
  }

  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.getAttribute('data-action');

  if (action === 'fill-demo') fillDemo();
  else if (action === 'toggle-theme') toggleTheme(btn);
  else if (action === 'reset-demo') {
    resetDemoState();
    renderAdmin();
    showToast('Demo queue restored');
  } else if (action === 'logout') handleLogout();
  else if (action === 'toggle-queue') toggleQueueOpen();
  else if (action === 'call-next') handleCallNext();
  else if (action === 'noshow-current') handleNoShowCurrent();
  else if (action === 'undo') handleUndo();
  else if (action === 'set-console-dept') setConsoleDept(btn.getAttribute('data-dept'));
  else if (action === 'filter-dept') setFilter({ dept: btn.getAttribute('data-dept') });
  else if (action === 'preset-bc') {
    qs('#bx').value = btn.getAttribute('data-text') || '';
    qs('#bx').focus();
  } else if (action === 'clear-bc') clearBroadcast();
  else if (action === 'clear-log') {
    S.log = [];
    persistState();
    renderAdmin();
    showToast('Audit log cleared');
  } else if (action === 'cfg') {
    updateConfig(btn.getAttribute('data-key'), Number(btn.getAttribute('data-delta')));
  } else if (action === 'mv') {
    const id = Number(btn.getAttribute('data-id'));
    const dir = Number(btn.getAttribute('data-dir'));
    if (moveWaitingEntry(id, dir, filterState.dept)) renderAdmin();
  } else if (action === 'pri') {
    if (toggleEntryPriority(Number(btn.getAttribute('data-id')))) renderAdmin();
  } else if (action === 'rm') {
    removeEntry(Number(btn.getAttribute('data-id')), btn.getAttribute('data-mode'));
  } else if (action === 'quick-reply') {
    replyToMessage(Number(btn.getAttribute('data-idx')));
  }
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'q-search') {
    setFilter({ query: ev.target.value });
  } else if (ev.target.classList.contains('adm-reply-input')) {
    const key = ev.target.getAttribute('data-draft-key');
    if (key) replyDrafts[key] = ev.target.value;
  }
});

document.addEventListener('submit', (ev) => {
  if (ev.target.id === 'lg') {
    handleLogin(ev);
  } else if (ev.target.id === 'walkin-form') {
    handleWalkIn(ev);
  } else if (ev.target.id === 'bcast-form') {
    handleBroadcast(ev);
  } else if (ev.target.classList.contains('adm-reply-form')) {
    ev.preventDefault();
    const idx = Number(ev.target.getAttribute('data-idx'));
    const input = qs('.adm-reply-input', ev.target);
    if (input && input.value.trim()) {
      replyToMessage(idx, input.value);
    }
  }
});

applySavedTheme();
updateThemeLabel(qs('#theme-btn'));
syncAuthView();

subscribeToSync(
  () => {
    if (isAuthed()) renderAdmin();
  },
  (changedKey) => {
    if (changedKey === THEME_KEY) {
      applySavedTheme();
      updateThemeLabel(qs('#theme-btn'));
    }
  }
);

setInterval(updateTimers, 1000);
