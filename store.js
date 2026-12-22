const STORAGE_KEY = 'queueease_state_v1';
const AUTH_KEY = 'queueease_admin_auth';
const THEME_KEY = 'queueease_theme';
const LANG_KEY = 'queueease_lang';

const DEPARTMENTS = [
  { id: 'General OPD', counter: 'Counter 1', short: 'OPD' },
  { id: 'Cardiology', counter: 'Counter 2', short: 'Cardiology' },
  { id: 'Pediatrics', counter: 'Counter 3', short: 'Pediatrics' },
];

const qs = (sel, root = document) => root.querySelector(sel);
const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatTime = (seconds) =>
  String(Math.floor(seconds / 60)).padStart(2, '0') +
  ':' +
  String(seconds % 60).padStart(2, '0');

function getDeptMeta(deptId) {
  return DEPARTMENTS.find((d) => d.id === deptId) || DEPARTMENTS[0];
}

function createInitialState() {
  const now = Date.now();
  return {
    n: 17,
    open: true,
    avg: 4,
    grace: 5,
    bc: '',
    done: 0,
    durations: [220, 250],
    log: [],
    msgs: [],
    E: [
      { id: 12, t: 12, name: 'Ravi K.', dept: 'General OPD', st: 'serving', pri: 0, t0: now - 95000 },
      { id: 13, t: 13, name: 'Anita S.', dept: 'General OPD', st: 'waiting', pri: 0, t0: now - 95000 },
      { id: 14, t: 14, name: 'Mohan L.', dept: 'Cardiology', st: 'waiting', pri: 0, t0: now - 95000 },
      { id: 15, t: 15, name: 'Priya D.', dept: 'Pediatrics', st: 'waiting', pri: 0, t0: now - 95000 },
      { id: 16, t: 16, name: 'Imran A.', dept: 'General OPD', st: 'waiting', pri: 0, t0: now - 95000 },
    ],
  };
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.E)) return createInitialState();
    if (!Array.isArray(parsed.durations)) parsed.durations = [];
    return parsed;
  } catch {
    return createInitialState();
  }
}

const S = Object.assign(loadPersistedState(), {
  al: {},
  h: [],
  adm: false,
});

const syncChannel = typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('queueease_sync')
  : null;

function buildPayload() {
  return {
    n: S.n,
    open: S.open,
    avg: S.avg,
    grace: S.grace,
    bc: S.bc,
    done: S.done,
    durations: S.durations,
    log: S.log,
    msgs: S.msgs,
    E: S.E,
  };
}

function persistState() {
  const payload = buildPayload();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors in restricted environments.
  }
  if (syncChannel) {
    try {
      syncChannel.postMessage(payload);
    } catch {
      // Ignore closed channel errors.
    }
  }
}

function applyExternalPayload(payload) {
  if (!payload || !Array.isArray(payload.E)) return;
  S.n = payload.n;
  S.open = payload.open;
  S.avg = payload.avg;
  S.grace = payload.grace;
  S.bc = payload.bc;
  S.done = payload.done;
  S.durations = Array.isArray(payload.durations) ? payload.durations : [];
  S.log = payload.log;
  S.msgs = payload.msgs;
  S.E = payload.E;
}

function subscribeToSync(onSync, onThemeOrLang) {
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        applyExternalPayload(JSON.parse(ev.newValue));
        onSync();
      } catch {
        // Ignore malformed storage payload.
      }
    } else if ((ev.key === THEME_KEY || ev.key === LANG_KEY) && onThemeOrLang) {
      onThemeOrLang(ev.key);
    }
  });
  if (syncChannel) {
    syncChannel.onmessage = (ev) => {
      if (ev.data && ev.data.__metaSync && onThemeOrLang) {
        onThemeOrLang(ev.data.__metaSync);
        return;
      }
      applyExternalPayload(ev.data);
      onSync();
    };
  }
}

let toastTimer;
function showToast(message) {
  const el = qs('#tg');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2600);
}

function isDarkTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  if (current === 'dark') return true;
  if (current === 'light') return false;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applySavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch {
    // Ignore storage errors.
  }
}

function toggleTheme(btn) {
  const nextTheme = isDarkTheme() ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', nextTheme);
  try {
    localStorage.setItem(THEME_KEY, nextTheme);
  } catch {
    // Ignore storage errors.
  }
  if (syncChannel) {
    try {
      syncChannel.postMessage({ __metaSync: THEME_KEY });
    } catch {
      // Ignore closed channel.
    }
  }
  if (btn) updateThemeLabel(btn);
}

function updateThemeLabel(btn) {
  if (!btn) return;
  btn.textContent = isDarkTheme() ? '☀ Light' : '☾ Dark';
}

function playTurnChime() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
  } catch {
    // Ignore Web Audio errors when autoplay is blocked.
  }
}

const W = (dept) =>
  S.E.filter((e) => e.st === 'waiting' && (!dept || dept === 'all' || (e.dept || 'General OPD') === dept));

function cur(dept) {
  const serving = S.E.filter((e) => e.st === 'serving');
  if (dept && dept !== 'all') {
    return serving.find((e) => (e.dept || 'General OPD') === dept) || null;
  }
  return serving.sort((a, b) => (b.t0 || 0) - (a.t0 || 0))[0] || null;
}

const me = () => [...S.E].reverse().find((e) => e.me);

const L = (action) =>
  S.log.unshift(
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · ' + action
  );

const snap = () => {
  S.h.push(
    JSON.stringify({
      E: S.E,
      n: S.n,
      open: S.open,
      log: S.log,
      done: S.done,
      bc: S.bc,
      avg: S.avg,
      durations: S.durations,
    })
  );
  if (S.h.length > 20) S.h.shift();
};

function safeUndo() {
  const prevRaw = S.h.pop();
  if (!prevRaw) return false;
  const prev = JSON.parse(prevRaw);
  const prevIds = new Set(prev.E.map((e) => e.id));
  const concurrentVisitorEntries = S.E.filter((e) => e.me && !prevIds.has(e.id));
  Object.assign(S, prev);
  if (concurrentVisitorEntries.length) {
    S.E.push(...concurrentVisitorEntries);
    S.n = Math.max(S.n, ...concurrentVisitorEntries.map((e) => e.id + 1));
  }
  persistState();
  return true;
}

function getLivePaceMinutes() {
  if (!S.durations || !S.durations.length) return S.avg;
  const recent = S.durations.slice(-10);
  const avgSec = recent.reduce((acc, s) => acc + s, 0) / recent.length;
  return Math.max(1, Math.round(avgSec / 60));
}

function completeServingEntry(entry) {
  if (!entry) return;
  entry.st = 'done';
  S.done++;
  if (entry.t0) {
    const secs = Math.max(30, Math.round((Date.now() - entry.t0) / 1000));
    S.durations.push(secs);
    if (S.durations.length > 20) S.durations.shift();
  }
  L('Completed #' + entry.t + ' (' + (entry.dept || 'General OPD') + ')');
}

function advanceQueue(dept, options = {}) {
  if (!options.skipSnap) snap();
  const targetDept = dept && dept !== 'all' ? dept : null;

  if (targetDept) {
    completeServingEntry(cur(targetDept));
    const nextEntry = W(targetDept)[0];
    if (nextEntry) {
      nextEntry.st = 'serving';
      nextEntry.t0 = Date.now();
      L('Called #' + nextEntry.t + ' ' + nextEntry.name + ' (' + targetDept + ')');
      persistState();
      return { called: nextEntry, empty: false };
    }
    L(targetDept + ' queue is empty');
    persistState();
    return { called: null, empty: true };
  }

  // Global advance: pick next waiting overall and keep 1 active per department.
  const nextEntry = W()[0];
  if (!nextEntry) {
    completeServingEntry(cur());
    L('Queue is empty');
    persistState();
    return { called: null, empty: true };
  }

  const nextDept = nextEntry.dept || 'General OPD';
  const currentInSameDept = cur(nextDept);
  if (currentInSameDept) {
    completeServingEntry(currentInSameDept);
  } else {
    completeServingEntry(cur());
  }

  nextEntry.st = 'serving';
  nextEntry.t0 = Date.now();
  L('Called #' + nextEntry.t + ' ' + nextEntry.name + ' (' + nextDept + ')');
  persistState();
  return { called: nextEntry, empty: false };
}

function findPriorityInsertIndex() {
  let lastPriorityIdx = -1;
  S.E.forEach((entry, idx) => {
    if (entry.st === 'waiting' && entry.pri) lastPriorityIdx = idx;
  });
  if (lastPriorityIdx >= 0) return lastPriorityIdx + 1;
  const firstWaiting = S.E.findIndex((entry) => entry.st === 'waiting');
  return firstWaiting < 0 ? S.E.length : firstWaiting;
}

function toggleEntryPriority(id) {
  snap();
  const e = S.E.find((x) => x.id === id);
  if (!e) return null;
  e.pri = e.pri ? 0 : 1;
  if (e.pri) {
    S.E.splice(S.E.indexOf(e), 1);
    S.E.splice(findPriorityInsertIndex(), 0, e);
    L('Priority set for #' + e.t);
  } else {
    L('Priority cleared for #' + e.t);
  }
  persistState();
  return e;
}

function moveWaitingEntry(id, dir, deptFilter) {
  snap();
  const list = W(deptFilter);
  const idx = list.findIndex((x) => x.id === id);
  const targetIdx = idx + dir;
  if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return false;
  const a = S.E.indexOf(list[idx]);
  const b = S.E.indexOf(list[targetIdx]);
  [S.E[a], S.E[b]] = [S.E[b], S.E[a]];
  L('Moved #' + list[idx].t + (dir < 0 ? ' up' : ' down'));
  persistState();
  return true;
}

function resetDemoState() {
  const fresh = createInitialState();
  Object.assign(S, fresh, { al: {}, h: [] });
  L('Demo queue reset');
  persistState();
}
