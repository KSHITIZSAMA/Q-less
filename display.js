let chimeEnabled = false;
const lastServingByDept = {};

function renderDisplay() {
  const statusEl = qs('#dsp-status');
  statusEl.textContent = S.open ? t('phone_open') : t('phone_paused');
  statusEl.classList.toggle('paused', !S.open);

  const ticker = qs('#dsp-ticker');
  if (S.bc) {
    ticker.hidden = false;
    ticker.textContent = '📢 ' + S.bc;
  } else {
    ticker.hidden = true;
  }

  let changedToken = false;
  const grid = qs('#dsp-grid');
  grid.innerHTML = DEPARTMENTS.map((dept) => {
    const serving = cur(dept.id);
    const waiting = W(dept.id);
    const tokenNum = serving ? serving.t : null;
    const prevToken = lastServingByDept[dept.id];
    const didChange = prevToken !== undefined && tokenNum !== null && tokenNum !== prevToken;
    if (didChange) changedToken = true;
    lastServingByDept[dept.id] = tokenNum;

    const upNext = waiting.slice(0, 4);

    return `<section class="dsp-card">
      <div class="dsp-card-top">
        <h2>${esc(dept.id)}</h2>
        <span class="dsp-counter">${esc(dept.counter)}</span>
      </div>
      <div>
        <div class="dsp-token ${didChange ? 'pop' : ''}">${serving ? '#' + serving.t : '–'}</div>
        <div class="dsp-patient">${serving ? esc(serving.name) : esc(t('display_idle_sub'))}</div>
      </div>
      <div class="dsp-next">
        <small>${esc(t('display_up_next'))} (${waiting.length})</small>
        <div class="dsp-next-list">
          ${
            upNext.length
              ? upNext.map((e) => `<span class="dsp-next-chip">#${e.t}${e.pri ? ' ★' : ''}</span>`).join('')
              : `<span class="mut" style="font-size:15px">${esc(t('display_empty'))}</span>`
          }
        </div>
      </div>
    </section>`;
  }).join('');

  if (changedToken && chimeEnabled) {
    playTurnChime();
  }

  const totalWaiting = W().length;
  qs('#dsp-summary').textContent = `${totalWaiting} ${totalWaiting === 1 ? 'patient' : 'patients'} waiting · ~${getLivePaceMinutes()} min pace`;
  updateDisplayClock();
}

function updateDisplayClock() {
  const el = qs('#dsp-clock');
  if (el) {
    el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.getAttribute('data-action');

  if (action === 'toggle-chime') {
    chimeEnabled = !chimeEnabled;
    btn.classList.toggle('on', chimeEnabled);
    btn.textContent = chimeEnabled ? '🔊 Chime On' : '🔇 Chime Off';
    if (chimeEnabled) playTurnChime();
  } else if (action === 'toggle-lang') {
    toggleLang();
    renderDisplay();
  } else if (action === 'fullscreen') {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }
});

applySavedTheme();
applyStaticTranslations();
renderDisplay();

subscribeToSync(renderDisplay, (changedKey) => {
  if (changedKey === THEME_KEY) {
    applySavedTheme();
  } else if (changedKey === LANG_KEY) {
    applyStaticTranslations();
    renderDisplay();
  }
});

setInterval(updateDisplayClock, 1000);
