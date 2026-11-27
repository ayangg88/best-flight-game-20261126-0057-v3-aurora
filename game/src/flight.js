// Aurora Night Rescue — pure flight model. No Three.js here: the same step()
// drives the game and the headless Node test, so the physics can be checked
// without a browser.
import { PLANE, groundHeight, windAt } from './config.js';

/** Fresh flight state, sitting on the home strip ready to roll. */
export function freshState() {
  return {
    x: -260, z: 0, y: groundHeight(-260, 0) + 1.6,
    heading: Math.PI / 2, // down the home runway (east)
    pitch: 0, bank: 0,
    speed: 0, // m/s
    throttle: 0,
    fuel: PLANE.fuelCapacity,
    verticalSpeed: 0,
    onGround: true,
    crashed: false,
    landed: false,
    crashReason: '',
    airTime: 0,
    distanceFlown: 0,
  };
}

/**
 * One physics step. input: { pitch: -1..1 (up positive), bank: -1..1,
 * rudder: -1..1, throttleDelta: -1..1, brake: bool }. wind: {x, z} m/s.
 * Returns nothing; mutates state.
 */
export function stepFlight(state, input, dt, time) {
  if (state.crashed) return;
  const p = PLANE;

  // Throttle.
  state.throttle = Math.min(1, Math.max(0, state.throttle + input.throttleDelta * p.throttleRate * dt));
  const wind = windAt(time);

  // Target speed from throttle; drag pulls toward it, brakes bite on the ground.
  const targetSpeed = state.throttle * p.maxSpeed;
  const accel = state.onGround ? 9.5 : 4.5;
  if (state.speed < targetSpeed) state.speed = Math.min(targetSpeed, state.speed + accel * dt);
  else state.speed = Math.max(targetSpeed, state.speed - (p.drag * state.speed + 1.2) * dt);
  if (input.brake && state.onGround) state.speed = Math.max(0, state.speed - p.brakeDecel * dt);
  if (input.brake && !state.onGround) state.speed = Math.max(0, state.speed - 2.5 * dt);

  // Bank and pitch ease toward the pilot's command.
  const wantBank = input.bank * p.maxBank;
  state.bank += (wantBank - state.bank) * Math.min(1, 3.2 * dt);
  const wantPitch = input.pitch * p.maxPitch;
  state.pitch += (wantPitch - state.pitch) * Math.min(1, 2.6 * dt);

  // Turning: bank turns the nose; rudder helps at low speed and on the ground.
  const turnAuthority = state.onGround ? 0.35 : 1;
  state.heading += Math.sin(state.bank) * p.turnRate * turnAuthority * dt;
  state.heading += input.rudder * 0.22 * dt * (state.onGround ? 1 : 0.5);

  // Vertical speed: lift from pitch and speed, sink when stalled.
  const stalled = !state.onGround && state.speed < p.stallSpeed;
  let vs = Math.sin(state.pitch) * state.speed;
  if (stalled) vs -= (p.stallSpeed - state.speed) * 0.35 + 1.5;
  if (state.onGround && state.speed < p.stallSpeed * 1.15) vs = 0;
  state.verticalSpeed = vs;

  // Move: forward along heading/pitch, plus wind drift (a parked plane barely
  // slides, so wind bites far less on the ground than in the air).
  const fx = Math.sin(state.heading);
  const fz = -Math.cos(state.heading);
  const forward = Math.cos(state.pitch) * state.speed * dt;
  const windScale = state.onGround ? 0.12 : 1;
  state.x += fx * forward + wind.x * windScale * dt;
  state.z += fz * forward + wind.z * windScale * dt;
  state.y += vs * dt;
  if (!state.onGround) state.airTime += dt;
  state.distanceFlown += state.speed * dt;

  // Fuel burn, scaled by throttle.
  state.fuel = Math.max(0, state.fuel - p.fuelBurn * (0.25 + 0.75 * state.throttle) * dt);
  if (state.fuel <= 0 && state.throttle > 0) state.throttle = Math.max(0, state.throttle - dt);

  // Ground contact.
  const ground = groundHeight(state.x, state.z) + 1.6;
  if (state.y <= ground) {
    state.y = ground;
    const hard = state.verticalSpeed < -6;
    const fastSideways = Math.abs(state.bank) > 0.9;
    if (!state.onGround && (hard || fastSidewise(state))) {
      state.crashed = true;
      state.crashReason = hard ? 'Hard impact — you came down too fast.' : 'You hit the ground banked over.';
      state.speed = 0;
      return;
    }
    if (!state.onGround && state.speed < 45 && Math.abs(state.verticalSpeed) < 6) state.landed = true;
    state.onGround = true;
    state.verticalSpeed = 0;
    state.pitch = 0;
    state.bank *= 0.5;
  } else if (state.y > ground + 0.5) {
    state.onGround = false;
  }
}

function fastSidewise(state) {
  return Math.abs(state.bank) > 0.9;
}

/** Distance in the horizontal plane to a point. */
export function horizontalDistance(state, target) {
  const dx = state.x - target.x;
  const dz = state.z - target.z;
  return Math.sqrt(dx * dx + dz * dz);
}

/** True if the plane sits on (or just above) a runway strip. */
export function onRunway(state, runway) {
  const dx = state.x - runway.x;
  const dz = state.z - runway.z;
  const along = dx * Math.sin(runway.heading) - dz * Math.cos(runway.heading);
  const across = dx * Math.cos(runway.heading) + dz * Math.sin(runway.heading);
  return Math.abs(along) < runway.length / 2 && Math.abs(across) < runway.width / 2;
}
