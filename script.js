let pushTimer;
let lastBroadcast = S.bc;

function getDeepLinkedDept() {
  try {
    const params = new URLSearchParams(window.location.search);
    const dept = params.get('dept');
    if (dept && DEPARTMENTS.some((d) => d.id === dept)) return dept;
  } catch {
    // Ignore URLSearchParams errors.
  }
  return 'General OPD';
}

let selectedDept = getDeepLinkedDept();
let visitorNameDraft = '';

function pushAlert(message, withSound = false) {
  const box = qs('#push');
  if (!box) return;
  box.textContent = '🔔 ' + message;
  box.hidden = false;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => (box.hidden = true), 4200);
  if (withSound) playTurnChime();
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification('QueueEase · CityCare Hospital', { body: message });
    } catch {
      // Ignore notification errors in restricted contexts.
    }
  }
}

function handleJoin() {
  if (!S.open) {
    showToast('Queue is paused. Please try again soon.');
    return;
  }
  const nameInput = qs('#visitor-name');
  const deptSelect = qs('#dept-select');
  const rawName = nameInput ? nameInput.value.trim() : visitorNameDraft.trim();
  const dept = deptSelect ? deptSelect.value : selectedDept;
  selectedDept = dept;
  const aheadAtJoin = W(dept).length;

  const entry = {
    id: S.n,
    t: S.n++,
    name: rawName || 'You',
    dept,
    st: 'waiting',
    me: 1,
    pri: 0,
    p0: Math.max(aheadAtJoin, 1),
    t0: Date.now(),
  };

  S.E.push(entry);
  S.al = {};
  L('#' + entry.t + ' ' + entry.name + ' joined ' + dept + ' from app');
  persistState();
  userView();
}

function handleLeave() {
  const entry = me();
  if (!entry) return;
  entry.st = 'cancelled';
  L('#' + entry.t + ' left the queue');
  persistState();
  userView();
}

function sendVisitorMessage(text) {
  const entry = me();
  const clean = (text || '').trim();
  if (!entry || !clean) return;
  S.msgs.unshift({
    id: Date.now(),
    t: entry.t,
    name: entry.name,
    dept: entry.dept || 'General OPD',
    text: clean,
  });
  L('Message from #' + entry.t);
  showToast('Message sent to the desk');
  persistState();
  userView();
}

function requestBrowserNotifications() {
  if (typeof Notification === 'undefined') {
    showToast('Browser notifications are not supported here.');
    return;
  }
  Notification.requestPermission().then((perm) => {
    showToast(perm === 'granted' ? 'Turn alerts enabled' : 'Notifications blocked by browser');
    userView();
  });
}

function userView() {
  const m = me();
  const activeDept = m && ['waiting', 'serving'].includes(m.st) ? m.dept || 'General OPD' : selectedDept;
  const waitingInDept = W(activeDept);
  const currentServing = cur(activeDept);
  const pace = getLivePaceMinutes();
  const deptMeta = getDeptMeta(activeDept);

  if (S.bc && S.bc !== lastBroadcast) {
    pushAlert(S.bc, false);
  }
  lastBroadcast = S.bc;

  let h = `<div class="ph"><span>CityCare Hospital</span><span class="pill ${S.open ? '' : 'w'}">${
    S.open ? t('phone_open') : t('phone_paused')
  }</span></div>`;

  if (S.bc) {
    h += `<div class="bn">📢 ${esc(S.bc)}</div>`;
  }

  const nowBlock = `<div class="now"><small>${t('phone_now_serving')} · ${esc(activeDept)}</small><big>${
    currentServing ? '#' + currentServing.t : '–'
  }</big></div>`;

  if (!m || !['waiting', 'serving'].includes(m.st)) {
    const statusMessages = {
      done: 'Visit completed. Thank you!',
      cancelled: 'You left the queue.',
      noshow: 'Staff marked you as no-show.',
      removed: 'Staff removed you from the queue.',
    };
    const statusNote = (m && statusMessages[m.st]) || '';
    const deptOptions = DEPARTMENTS.map(
      (d) => `<option value="${esc(d.id)}" ${d.id === selectedDept ? 'selected' : ''}>${esc(d.id)}</option>`
    ).join('');

    h +=
      nowBlock +
      `<div class="info">
        <div><b>${waitingInDept.length}</b><small>${t('phone_waiting')}</small></div>
        <div><b>~${(waitingInDept.length + 1) * pace} min</b><small>${t('est_wait')}</small></div>
      </div>` +
      (statusNote ? `<p class="mut" style="font-size:15px">${esc(statusNote)}</p>` : '') +
      `<input class="ai" id="visitor-name" value="${esc(visitorNameDraft)}" placeholder="${esc(
        t('phone_name_ph')
      )}" maxlength="28">` +
      `<select id="dept-select" aria-label="Department">${deptOptions}</select>` +
      `<button type="button" class="pb" data-action="join">${esc(t('phone_join'))}</button>`;
  } else if (m.st === 'serving') {
    h += `<div class="turn">
      <b>${esc(t('phone_your_turn'))}</b>
      <span>${esc(t('phone_go_to'))} ${esc(deptMeta.counter)} (${esc(activeDept)})</span>
      <span style="margin-top:10px">${esc(t('phone_arrive_within'))} <b id="gr" style="display:inline;font-size:inherit"></b></span>
    </div>`;
  } else {
    const ahead = waitingInDept.indexOf(m);
    const totalSteps = Math.max(m.p0 || ahead, 1);
    const pct = ahead < 0 ? 0 : Math.min(100, Math.max(8, Math.round((1 - ahead / totalSteps) * 100)));
    const reply = S.msgs.find((x) => x.t === m.t && x.r);
    const notifGranted = typeof Notification !== 'undefined' && Notification.permission === 'granted';

    h +=
      nowBlock +
      `<div class="mybig"><small class="mut">${esc(t('your_token'))} · ${esc(activeDept)}</small><big>#${
        m.t
      }</big></div>` +
      `<div class="info">
        <div><b>${Math.max(ahead, 0)}</b><small>${t('phone_ahead')}</small></div>
        <div><b>~${(Math.max(ahead, 0) + 1) * pace} min</b><small>${t('est_wait')}</small></div>
      </div>` +
      `<div class="bar"><i style="width:${pct}%"></i></div>` +
      (reply ? `<p class="bn">Desk: ${esc(reply.r)}</p>` : '') +
      `<button type="button" class="sb" data-action="msg-late">${esc(t('phone_send_late'))}</button>` +
      `<form class="phone-msg-form" id="phone-msg-form">
        <input class="ai" id="phone-msg-input" placeholder="${esc(t('phone_msg_ph'))}" maxlength="80">
        <button type="submit" class="b2">${esc(t('phone_send'))}</button>
      </form>` +
      `<button type="button" class="sb" data-action="enable-notifs">${esc(
        notifGranted ? t('phone_alerts_on') : t('phone_enable_alerts')
      )}</button>` +
      `<button type="button" class="lk" data-action="leave">${esc(t('phone_leave'))}</button>`;

    [
      [3, '3 people ahead of you. Start heading to ' + deptMeta.counter + '.'],
      [2, '2 people ahead of you.'],
      [1, '1 person ahead of you.'],
      [0, 'You are next at ' + deptMeta.counter + '.'],
    ].forEach(([k, text]) => {
      if (ahead === k && !S.al[k]) {
        S.al[k] = 1;
        pushAlert(text, k <= 1);
      }
    });
  }

  if (m && m.st === 'serving' && !S.al.t) {
    S.al.t = 1;
    pushAlert('It’s your turn! Please go to ' + deptMeta.counter + '.', true);
  }

  const container = qs('#uv');
  if (container) container.innerHTML = h;
}

let hn = 12;
function hero() {
  const ahead = 17 - hn;
  const b = qs('#hb');
  if (!b) return;
  b.textContent = hn;
  b.classList.remove('pop');
  void b.offsetWidth;
  b.classList.add('pop');
  const pace = getLivePaceMinutes();
  qs('#ha').textContent = Math.max(ahead, 0);
  qs('#he').textContent = ahead > 0 ? '~' + ahead * pace + ' min' : 'Your turn';
}

// Event Delegation
document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.getAttribute('data-action');

  if (action === 'store-toast') {
    showToast(btn.getAttribute('data-msg') || 'Coming soon');
  } else if (action === 'toggle-theme') {
    toggleTheme(btn);
  } else if (action === 'toggle-lang') {
    toggleLang();
    userView();
  } else if (action === 'sim-next') {
    const simDeptEl = qs('#sim-dept');
    const dept = simDeptEl ? simDeptEl.value : 'all';
    advanceQueue(dept, { skipSnap: true });
    userView();
  } else if (action === 'join') {
    handleJoin();
  } else if (action === 'leave') {
    handleLeave();
  } else if (action === 'msg-late') {
    sendVisitorMessage('I’m 10 minutes away');
  } else if (action === 'enable-notifs') {
    requestBrowserNotifications();
  }
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'visitor-name') {
    visitorNameDraft = ev.target.value;
  }
});

document.addEventListener('change', (ev) => {
  if (ev.target.id === 'dept-select') {
    selectedDept = ev.target.value;
    userView();
  }
});

document.addEventListener('submit', (ev) => {
  if (ev.target.id === 'phone-msg-form') {
    ev.preventDefault();
    const input = qs('#phone-msg-input');
    if (input) sendVisitorMessage(input.value);
  }
});

setInterval(() => {
  hn = hn >= 17 ? 12 : hn + 1;
  hero();
}, 3200);

setInterval(() => {
  const m = me();
  const c = m && m.st === 'serving' ? m : cur();
  if (!c) return;
  const s = Math.floor((Date.now() - c.t0) / 1000);
  const g = qs('#gr');
  if (g) g.textContent = formatTime(Math.max(0, S.grace * 60 - s));
}, 1000);

applySavedTheme();
updateThemeLabel(qs('#site-theme-btn'));
applyStaticTranslations();

subscribeToSync(userView, (changedKey) => {
  if (changedKey === THEME_KEY) {
    applySavedTheme();
    updateThemeLabel(qs('#site-theme-btn'));
  } else if (changedKey === LANG_KEY) {
    applyStaticTranslations();
    userView();
  }
});

hero();
userView();
