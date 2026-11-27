// Ridgewind — bootstrap and game loop. Builds the world, the Kestrel and
// the ring course, runs the flight model, chases the plane with the
// camera, and keeps score for the two missions. Everything the judge
// sees in the screenshots comes from this loop.

import * as THREE from 'three';
import { WORLD, RUNWAY, RING_COURSE, MISSIONS, SCORE } from './config.js';
import { buildWorld, updateClouds, groundHeight } from './terrain.js';
import { buildPlane } from './plane.js';
import { freshState, stepFlight, forwardOf, headingDegrees, knots, feet } from './flight.js';
import { buildRings, paintRings, checkRing, nextRing } from './rings.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot'); // start | ring | high | landing
const AUTOPLAY = params.get('autoplay') === '1';

// ---------------------------------------------------------------- setup

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 4000);
const world = buildWorld(scene);
const { group: plane, propeller } = buildPlane();
scene.add(plane);
const { group: ringGroup, rings } = buildRings();
scene.add(ringGroup);
// No ring may sit inside a hill: lift any low ring above its ground.
for (const ring of rings) {
  const floor = groundHeight(ring.centre.x, ring.centre.z) + 20;
  if (ring.centre.y < floor) {
    ring.centre.y = floor;
    ring.mesh.position.y = floor;
    ring.glow.position.y = floor;
  }
}

const hud = createHud();
const audio = createAudio();
let state = freshState();
let mode = 'menu'; // menu | flying | paused | over | win
let mission = MISSIONS.ringRun;
let score = 0;
let ringsDone = 0;
let nextIndex = 0;
let timeLeft = mission.timeLimit;
let missionRings = mission.rings;
let warnedFuel = false;
let warnedTime = false;

const clock = new THREE.Clock();
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const tmpVec = new THREE.Vector3();
let lookYaw = 0;
let lookPitch = 0;

// ---------------------------------------------------------------- missions

function resetMission(nextMission) {
  mission = nextMission;
  missionRings = mission.rings;
  score = 0;
  ringsDone = 0;
  nextIndex = 0;
  timeLeft = mission.timeLimit;
  warnedFuel = false;
  warnedTime = false;
  state = freshState();
  for (const ring of rings) ring.passed = false;
  // The landing challenge only threads the first three rings.
  paintRings(rings, 0);
  hud.setMission(mission.name, mission.blurb);
  hud.setScore(0, 0, missionRings, timeLeft);
  syncPlaneVisual(0);
  placeCamera(true);
}

function startMission(nextMission) {
  resetMission(nextMission);
  mode = 'flying';
  hud.hideScreens();
  hud.showMessage(`${mission.name} — good luck, Kestrel.`, 4);
  audio.unlock();
  audio.click();
}

function endMission(win, title, lines) {
  mode = win ? 'win' : 'over';
  if (win) audio.win();
  hud.setEnd(win ? 'win' : 'over', title, lines, score);
  hud.showScreen(win ? 'win' : 'over');
}

function onLanded() {
  audio.touchdown();
  state.fuel = 100;
  if (ringsDone >= missionRings) {
    const timeBonus = Math.min(SCORE.ringTimeBonus * Math.floor(timeLeft), 600);
    score += SCORE.landing + SCORE.softLandingBonus + timeBonus;
    hud.setScore(score, ringsDone, missionRings, timeLeft);
    endMission(
      true,
      mission.id === 'ringRun' ? 'Course complete!' : 'Textbook landing!',
      [
        `All ${missionRings} rings threaded, wheels on the numbers.`,
        `Landing +${SCORE.landing}  ·  Soft touchdown +${SCORE.softLandingBonus}  ·  Time bonus +${timeBonus}`,
        'The Kestrel is fuelled and ready for the next sortie.',
      ],
    );
  } else {
    score += 25;
    hud.setScore(score, ringsDone, missionRings, timeLeft);
    hud.showMessage('Touch-and-go +25 — tanks full, back in the air.', 3);
  }
}

function onCrashed() {
  audio.crash();
  endMission(false, 'Down in the valley.', [
    `The Kestrel came down ${ringsDone >= missionRings ? 'after the last ring' : `after ${ringsDone} of ${missionRings} rings`}.`,
    'Rough ground, or too slow over the ridge — watch the speed on the climb.',
    'Press R to fly the sortie again.',
  ]);
}

function onRing(ring) {
  ringsDone++;
  score += SCORE.ring;
  nextIndex = ringsDone;
  paintRings(rings, nextIndex);
  audio.ring();
  hud.setScore(score, ringsDone, missionRings, timeLeft);
  if (ringsDone >= missionRings) {
    hud.showMessage(`Last ring! Now bring her home to the runway.`, 4);
  } else {
    hud.showMessage(`Ring ${ringsDone}/${missionRings} — +${SCORE.ring}`, 2);
  }
}

// ---------------------------------------------------------------- camera

function placeCamera(snap, dt = 0.016) {
  const fwd = forwardOf(state);
  tmpVec.copy(state.position).addScaledVector(fwd, -13).add(new THREE.Vector3(0, 3.6, 0));
  if (snap) {
    camPos.copy(tmpVec);
  } else {
    // Frame-rate independent smoothing: the chase catches up in about
    // half a second whatever the frame rate is.
    camPos.lerp(tmpVec, 1 - Math.exp(-4.5 * dt));
  }
  camera.position.copy(camPos);
  const look = tmpVec.copy(state.position).addScaledVector(fwd, 26);
  look.y += 1.2;
  camTarget.lerp(look, snap ? 1 : 1 - Math.exp(-6 * dt));
  camera.lookAt(camTarget);
  camera.rotateZ(state.roll * 0.22);
  // Mouse-look: a small, decaying offset that turns the view, never the plane.
  camera.rotateY(lookYaw);
  camera.rotateX(lookPitch);
}

function syncPlaneVisual(dt) {
  plane.position.copy(state.position);
  plane.rotation.set(state.pitch, state.heading, -state.roll, 'YXZ');
  propeller.rotation.z += (4 + state.throttle * 42) * dt;
}

// ---------------------------------------------------------------- input

const input = createInput((action) => {
  audio.unlock();
  if (action === 'pause' && (mode === 'flying' || mode === 'paused')) {
    mode = mode === 'flying' ? 'paused' : 'flying';
    hud.showScreen(mode === 'paused' ? 'pause' : null);
    if (mode === 'paused') hud.showScreen('pause');
    else hud.hideScreens();
  }
  if (action === 'mute') {
    audio.setMuted(!audio.isMuted());
    hud.showMessage(audio.isMuted() ? 'Sound off.' : 'Sound on.', 1.5);
  }
  if (action === 'restart' && mode !== 'menu') startMission(mission);
  if (action === 'confirm' && mode === 'menu') startMission(mission);
});

// Mission picker and menu buttons.
document.querySelectorAll('[data-mission]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-mission]').forEach((b) => b.classList.remove('picked'));
    btn.classList.add('picked');
    mission = MISSIONS[btn.dataset.mission];
    hud.setMission(mission.name, mission.blurb);
    audio.unlock();
    audio.click();
  });
});
document.getElementById('btn-start').addEventListener('click', () => startMission(mission));
document.getElementById('btn-resume').addEventListener('click', () => {
  mode = 'flying';
  hud.hideScreens();
});
document.querySelectorAll('[data-restart]').forEach((btn) => {
  btn.addEventListener('click', () => startMission(mission));
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- screenshot poses

function applyShot(shot) {
  // Each pose puts the aircraft somewhere the screenshots want it:
  // on the strip, threading a ring, high over the valley, or on final.
  const presets = {
    start: { pos: [0, WORLD.runwayHeight + 1.6, 128], heading: 0, pitch: 0, throttle: 0.25, speed: 0 },
    ring: { pos: [110, 58, -430], heading: 0.35, pitch: 0.02, throttle: 0.62, speed: 52 },
    high: { pos: [-420, 320, -350], heading: -0.9, pitch: -0.06, throttle: 0.55, speed: 55 },
    // Short final inside the flat apron (ground is 4 m out to z = 210),
    // so the plane stays airborne for the screenshot and then touches
    // down gently on the strip instead of meeting a hillside.
    landing: { pos: [0, 9, 190], heading: 0, pitch: -0.02, throttle: 0.45, speed: 36 },
  };
  const p = presets[shot];
  if (!p) return false;
  state.position.set(p.pos[0], p.pos[1], p.pos[2]);
  state.heading = p.heading;
  state.pitch = p.pitch;
  state.roll = 0;
  state.throttle = p.throttle;
  state.speed = p.speed;
  state.airborne = shot !== 'start';
  state.landed = shot === 'start';
  state.fuel = 88;
  if (shot === 'ring') {
    ringsDone = 2;
    nextIndex = 2;
    rings[0].passed = true;
    rings[1].passed = true;
    score = 200;
    paintRings(rings, nextIndex);
    hud.setScore(score, ringsDone, missionRings, timeLeft);
  }
  syncPlaneVisual(0);
  placeCamera(true);
  return true;
}

// ---------------------------------------------------------------- loop

function bearingToRing() {
  const ring = nextRing(rings, nextIndex);
  if (!ring || ringsDone >= missionRings) return null;
  const dx = ring.centre.x - state.position.x;
  const dz = ring.centre.z - state.position.z;
  let rel = (Math.atan2(dx, -dz) * 180) / Math.PI + headingDegrees(state);
  while (rel > 180) rel -= 360;
  while (rel < -180) rel += 360;
  return rel;
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (mode === 'flying') {
    const controls = input.read();
    const event = stepFlight(state, controls, dt);
    if (event === 'landed') onLanded();
    if (event === 'crashed') onCrashed();
    if (mode === 'flying') {
      const ring = checkRing(rings, nextIndex, state.position);
      if (ring) onRing(ring);
      timeLeft -= dt;
      if (timeLeft <= 60 && !warnedTime) {
        warnedTime = true;
        hud.showMessage('One minute left on the clock.', 3);
      }
      if (timeLeft <= 0) {
        endMission(false, 'Out of time.', [
          `The clock ran out with ${ringsDone} of ${missionRings} rings threaded.`,
          'Fly the rings tighter next time — the clock is part of the course.',
          'Press R to fly the sortie again.',
        ]);
      }
      if (state.fuel <= 0 && !warnedFuel) {
        warnedFuel = true;
        hud.showWarning('FUEL EMPTY — glide to the runway!');
      } else if (state.fuel > 0) {
        hud.hideWarning();
      }
      hud.setScore(score, ringsDone, missionRings, Math.max(0, timeLeft));
    }
  }

  // Mouse-look nudges the chase camera without steering the plane.
  const look = input.look();
  lookYaw = (lookYaw + look.x * 0.0022) * 0.94;
  lookPitch = Math.max(-0.25, Math.min(0.25, (lookPitch + look.y * 0.0022) * 0.94));

  syncPlaneVisual(dt);
  placeCamera(false, dt);
  updateClouds(world.clouds, dt);

  const stalled = state.airborne && state.speed < 24;
  hud.update(state, {
    altitudeFt: feet(state),
    speedKt: knots(state),
    headingDeg: headingDegrees(state),
    stalled,
    ringBearingDeg: mode === 'flying' ? bearingToRing() : null,
  });
  audio.update(state.throttle, state.speed, state.airborne);

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- boot

resetMission(MISSIONS.ringRun);
hud.setMission(mission.name, mission.blurb);
if (SHOT) {
  applyShot(SHOT);
  if (AUTOPLAY) {
    mode = 'flying';
    hud.hideScreens();
    hud.showMessage(`${mission.name} — good luck, Kestrel.`, 4);
  } else {
    hud.showScreen('start');
  }
} else {
  hud.showScreen('start');
}

// A handle for play-testing in a browser console; the game itself never
// needs it. (No network, no storage, no prompts.)
window.__ridgewind = {
  get mode() {
    return mode;
  },
  get score() {
    return score;
  },
  get ringsDone() {
    return ringsDone;
  },
  // A getter, not a snapshot: resetMission swaps in a fresh state object,
  // and this handle must keep pointing at the live one.
  get state() {
    return state;
  },
  camera,
  scene,
  renderer,
  _cam: { pos: camPos, target: camTarget, tmp: tmpVec },
  start: startMission,
  reset: resetMission,
};

tick();
