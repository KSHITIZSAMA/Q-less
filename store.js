const STORAGE_KEY = 'queueease_state_v1';
const AUTH_KEY = 'queueease_admin_auth';

const esc = (s) =>
  String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const formatTime = (seconds) =>
  String(Math.floor(seconds / 60)).padStart(2, '0') +
  ':' +
  String(seconds % 60).padStart(2, '0');

function createInitialState() {
  const now = Date.now();
  return {
    n: 17,
    open: true,
    avg: 4,
    grace: 5,
    bc: '',
    done: 0,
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
    return parsed;
  } catch {
    return createInitialState();
  }
}

const S = Object.assign(loadPersistedState(), {
  al: {},
  h: [],
  adm: false,
  last: {},
});

const syncChannel = typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('queueease_sync')
  : null;

function persistState() {
  const payload = {
    n: S.n,
    open: S.open,
    avg: S.avg,
    grace: S.grace,
    bc: S.bc,
    done: S.done,
    log: S.log,
    msgs: S.msgs,
    E: S.E,
  };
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
  S.log = payload.log;
  S.msgs = payload.msgs;
  S.E = payload.E;
}

function subscribeToSync(onSync) {
  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        applyExternalPayload(JSON.parse(ev.newValue));
        onSync();
      } catch {
        // Ignore malformed storage payload.
      }
    }
  });
  if (syncChannel) {
    syncChannel.onmessage = (ev) => {
      applyExternalPayload(ev.data);
      onSync();
    };
  }
}

const W = () => S.E.filter((e) => e.st === 'waiting');
const cur = () => S.E.find((e) => e.st === 'serving');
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
    })
  );
  if (S.h.length > 20) S.h.shift();
};

function resetDemoState() {
  const fresh = createInitialState();
  Object.assign(S, fresh, { al: {}, h: [], last: {} });
  L('Demo queue reset');
  persistState();
}
