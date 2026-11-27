// Ridgewind — the instruments. A DOM overlay on top of the 3D view:
// altitude, speed and heading readouts, an attitude ball, throttle and
// fuel gauges, a compass strip, the score, and the menu screens.
// The HUD is lit (glowing text on dark glass) so it reads as flown.

import { KEY_HELP } from './input.js';

function el(id) {
  return document.getElementById(id);
}

function buildHelp() {
  return KEY_HELP.map(([k, v]) => `<div class="help-row"><span class="help-key">${k}</span><span>${v}</span></div>`).join('');
}

/** Create the HUD and return its update functions. */
export function createHud() {
  const hud = el('hud');
  const screens = {
    start: el('screen-start'),
    pause: el('screen-pause'),
    over: el('screen-over'),
    win: el('screen-win'),
  };
  const fields = {
    alt: el('hud-alt'),
    spd: el('hud-spd'),
    hdg: el('hud-hdg'),
    thr: el('hud-thr'),
    fuel: el('hud-fuel'),
    score: el('hud-score'),
    rings: el('hud-rings'),
    time: el('hud-time'),
    msg: el('hud-msg'),
    warn: el('hud-warn'),
    horizon: el('horizon-ball'),
    compass: el('compass-strip'),
    needle: el('ring-needle'),
    fuelBar: el('fuel-fill'),
    thrBar: el('thr-fill'),
    stall: el('hud-stall'),
  };
  el('help-list').innerHTML = buildHelp();

  let msgTimer = null;
  function showMessage(text, seconds = 3) {
    fields.msg.textContent = text;
    fields.msg.classList.add('show');
    if (msgTimer) clearTimeout(msgTimer);
    msgTimer = setTimeout(() => fields.msg.classList.remove('show'), seconds * 1000);
  }

  function showWarning(text) {
    fields.warn.textContent = text;
    fields.warn.classList.add('show');
  }

  function hideWarning() {
    fields.warn.classList.remove('show');
  }

  function showScreen(name) {
    for (const [key, node] of Object.entries(screens)) {
      node.classList.toggle('hidden', key !== name);
    }
    hud.classList.toggle('dimmed', name !== null);
  }

  function hideScreens() {
    showScreen(null);
  }

  /** Per-frame instrument update from the flight state. */
  function update(state, view) {
    // view: { altitudeFt, speedKt, headingDeg, stalled, ringBearingDeg|null }
    fields.alt.textContent = Math.max(0, Math.round(view.altitudeFt)).toLocaleString('en-US');
    fields.spd.textContent = Math.round(view.speedKt);
    fields.hdg.textContent = String(Math.round(view.headingDeg)).padStart(3, '0') + '°';
    fields.thr.textContent = Math.round(state.throttle * 100) + '%';
    fields.fuel.textContent = Math.round(state.fuel) + '%';
    fields.thrBar.style.width = `${Math.round(state.throttle * 100)}%`;
    fields.fuelBar.style.width = `${Math.round(state.fuel)}%`;
    fields.fuelBar.classList.toggle('low', state.fuel < 25);
    fields.stall.classList.toggle('show', view.stalled);
    // Attitude ball: rolls with the wing, slides with pitch.
    const rollDeg = (state.roll * 180) / Math.PI;
    const pitchPx = state.pitch * 90;
    fields.horizon.style.transform = `rotate(${-rollDeg}deg) translateY(${pitchPx}px)`;
    // Compass strip: slides so the current heading stays centred.
    fields.compass.style.transform = `translateX(${-(view.headingDeg / 360) * 720}px)`;
    // Ring needle: points toward the next ring, relative to the nose.
    if (view.ringBearingDeg === null) {
      fields.needle.style.display = 'none';
    } else {
      fields.needle.style.display = 'block';
      fields.needle.style.transform = `translateX(-50%) rotate(${view.ringBearingDeg}deg)`;
    }
  }

  function setScore(score, ringsDone, ringsTotal, secondsLeft) {
    fields.score.textContent = score;
    fields.rings.textContent = `${ringsDone}/${ringsTotal}`;
    const m = Math.max(0, Math.floor(secondsLeft / 60));
    const s = Math.max(0, Math.floor(secondsLeft % 60));
    fields.time.textContent = `${m}:${String(s).padStart(2, '0')}`;
    fields.time.classList.toggle('low', secondsLeft < 60);
  }

  function setMission(name, blurb) {
    el('mission-name').textContent = name;
    el('mission-blurb').textContent = blurb;
  }

  function setEnd(kind, title, lines, score) {
    const node = kind === 'win' ? screens.win : screens.over;
    node.querySelector('.end-title').textContent = title;
    node.querySelector('.end-lines').innerHTML = lines.map((l) => `<div>${l}</div>`).join('');
    node.querySelector('.end-score').textContent = `Score ${score}`;
  }

  return {
    showMessage,
    showWarning,
    hideWarning,
    showScreen,
    hideScreens,
    update,
    setScore,
    setMission,
    setEnd,
  };
}
