// Ridgewind — the flight model. An arcade model with real trade-offs:
// throttle sets the speed the wing wants, pitch trades speed for height,
// bank turns the nose, and below stall speed the wing gives up and the
// nose drops. Ground contact is either a landing or a crash.

import * as THREE from 'three';
import { FLIGHT, FUEL, RUNWAY, WORLD } from './config.js';
import { groundHeight } from './terrain.js';

/** Fresh flight state, sitting on the runway threshold, facing north. */
export function freshState() {
  return {
    position: new THREE.Vector3(RUNWAY.x, RUNWAY.runwayHeight + FLIGHT.groundClearance, RUNWAY.z + RUNWAY.length / 2 - 20),
    heading: 0, // radians, 0 = north (-z)
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: FUEL.start,
    verticalSpeed: 0,
    airborne: false,
    landed: true,
    crashed: false,
    landedRunway: false,
    time: 0,
  };
}

/** Forward direction from heading and pitch. */
export function forwardOf(state) {
  const cp = Math.cos(state.pitch);
  return new THREE.Vector3(
    -Math.sin(state.heading) * cp,
    Math.sin(state.pitch),
    -Math.cos(state.heading) * cp,
  );
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Advance the flight model by dt seconds.
 * input: { pitch: -1..1 (up positive), roll: -1..1 (right positive),
 *          rudder: -1..1, throttle: -1..1, brake: boolean }
 * Returns an event string when something notable happened, else null.
 */
export function stepFlight(state, input, dt) {
  if (state.crashed) return null;
  state.time += dt;

  // Throttle lever moves at a fixed rate; no fuel means no thrust.
  state.throttle = clamp(state.throttle + input.throttle * FLIGHT.throttleRate * dt, 0, 1);
  const thrust = state.fuel > 0 ? state.throttle : 0;

  // Fuel burns faster the harder the engine works.
  if (state.throttle > 0 && state.fuel > 0) {
    state.fuel = Math.max(0, state.fuel - (FUEL.drainBase + FUEL.drainThrottle * state.throttle) * dt);
  }

  // Controls answer at every speed, but gently on the ground.
  const authority = state.airborne ? 1 : 0.35;
  state.pitch = clamp(state.pitch + input.pitch * FLIGHT.pitchRate * authority * dt, -FLIGHT.maxPitch, FLIGHT.maxPitch);
  state.roll = clamp(state.roll + input.roll * FLIGHT.rollRate * authority * dt, -FLIGHT.maxRoll, FLIGHT.maxRoll);
  if (input.roll === 0) {
    // Hands off the stick and the wings level themselves.
    state.roll -= state.roll * Math.min(1, 1.4 * dt);
  }
  if (input.pitch === 0 && state.airborne) {
    state.pitch -= state.pitch * Math.min(1, 0.35 * dt);
  }

  // A banked wing turns the nose; the rudder nudges it directly.
  const turn = -state.roll * FLIGHT.turnRate * clamp(state.speed / 45, 0.25, 1);
  state.heading += (turn + input.rudder * FLIGHT.rudderRate * clamp(state.speed / 45, 0.2, 1)) * dt;

  // Speed chases what the throttle asks for; climbing bleeds it off.
  // Idle throttle means no thrust at all: the wing slows and sinks.
  const targetSpeed = thrust * FLIGHT.maxSpeed;
  const climbFactor = Math.max(0, Math.sin(state.pitch));
  const bleed = climbFactor * FLIGHT.climbBleed * state.speed * dt;
  const accel = state.airborne ? 9 : 16; // the runway roll accelerates hard
  state.speed += clamp(targetSpeed - state.speed, -accel * dt, accel * dt) - bleed;
  if (input.brake) state.speed = Math.max(0, state.speed - 26 * dt);
  state.speed = Math.max(0, state.speed);

  const stalled = state.airborne && state.speed < FLIGHT.stallSpeed;
  if (stalled) {
    // The wing quits: the nose drops and the aircraft sinks.
    state.pitch -= 0.5 * dt;
    state.pitch = Math.max(state.pitch, -0.35);
  }

  // Takeoff: enough speed and a touch of back stick lifts the wheels.
  if (!state.airborne && state.speed > FLIGHT.stallSpeed + 4 && state.pitch > 0.04) {
    state.airborne = true;
    state.landed = false;
  }

  const fwd = forwardOf(state);
  const prevY = state.position.y;
  state.position.addScaledVector(fwd, state.speed * dt);
  if (stalled) state.position.y -= FLIGHT.sinkRate * dt;
  state.verticalSpeed = (state.position.y - prevY) / Math.max(dt, 1e-6);

  // Soft edge of the world: steer gently back toward the valley.
  if (Math.abs(state.position.x) > WORLD.bounds || Math.abs(state.position.z) > WORLD.bounds) {
    const home = Math.atan2(-state.position.x, -state.position.z);
    let diff = home - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += clamp(diff, -1, 1) * 0.4 * dt;
  }

  // Ground contact. In the air, touching the ground is either a gentle
  // touchdown on the strip or a crash — there is no sliding along a hill.
  const ground = groundHeight(state.position.x, state.position.z);
  if (state.position.y <= ground + FLIGHT.groundClearance) {
    const onRunway =
      Math.abs(state.position.x - RUNWAY.x) <= RUNWAY.width / 2 + 2 &&
      Math.abs(state.position.z - RUNWAY.z) <= RUNWAY.length / 2 + 4;
    const gentle = state.verticalSpeed > -6 && Math.abs(state.roll) < 0.3 && state.speed < 42;
    if (state.airborne) {
      if (onRunway && gentle) {
        // Touchdown: wheels on the strip, rolling out.
        state.position.y = ground + FLIGHT.groundClearance;
        state.airborne = false;
        state.landed = true;
        state.landedRunway = true;
        state.pitch = 0;
        state.roll = 0;
        state.speed = Math.max(0, state.speed - 10 * dt);
        return 'landed';
      }
      state.crashed = true;
      state.position.y = ground + FLIGHT.groundClearance;
      return 'crashed';
    }
    // Taxiing / rolling on the strip.
    state.position.y = ground + FLIGHT.groundClearance;
  }
  return null;
}

/** Heading in degrees, 0 = north, clockwise. */
export function headingDegrees(state) {
  let d = (-state.heading * 180) / Math.PI;
  d = ((d % 360) + 360) % 360;
  return d;
}

/** Speed in knots, altitude in feet — the units the HUD speaks. */
export function knots(state) {
  return state.speed * 1.94384;
}
export function feet(state) {
  return (state.position.y - WORLD.runwayHeight) * 3.28084;
}
