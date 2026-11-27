// Aurora Night Rescue — the four screenshot poses (?shot=takeoff|cruise|
// village|cockpit). Each one places the real plane, with the real flight
// state and the real mission, in a fixed spot with a fixed clock, so the
// frame is what a short game really looks like and the same seed always
// gives the same frame.
import { RUNWAYS, RINGS, groundHeight, KT } from './config.js';

const SHOTS = {
  takeoff: {
    title: 'Takeoff from the flare-lit home strip',
    time: 12,
    place(game) {
      const rw = RUNWAYS.home;
      game.setMission(0);
      game.state.x = -180;
      game.state.z = 0;
      game.state.y = groundHeight(-180, 0) + 9;
      game.state.heading = rw.heading;
      game.state.pitch = 0.14;
      game.state.bank = 0;
      game.state.speed = 36;
      game.state.throttle = 0.95;
      game.state.onGround = false;
      game.view = 'chase';
      game.searchlightOn = true;
      game.score = 0;
      game.campsDone = 0;
      game.hudNote = 'ROTATE — CLIMB OUT OVER THE ICE';
    },
  },
  cruise: {
    title: 'Chase over the ice floes under the aurora',
    time: 47,
    place(game) {
      game.setMission(1);
      game.state.x = -60;
      game.state.z = -820;
      game.state.y = 175;
      game.state.heading = 0.12; // north, toward ring 3
      game.state.pitch = 0.02;
      game.state.bank = -0.12;
      game.state.speed = 52;
      game.state.throttle = 0.7;
      game.state.onGround = false;
      game.view = 'chase';
      game.searchlightOn = false;
      game.score = 300;
      game.ringsDone = 3;
      game.hudNote = 'RING 4 AHEAD — STAY UNDER THE AURORA';
    },
  },
  village: {
    title: 'Village approach, searchlight on the snow',
    time: 83,
    place(game) {
      game.setMission(0);
      // Stage the first tour ring on the village approach so the frame shows
      // a ring, the warm windows and the searchlight cone together.
      const ring = game.worldHandles.rings[0];
      if (ring) ring.position.set(-790, 150, 430);
      game.state.x = -850;
      game.state.z = 900;
      game.state.y = 42;
      game.state.heading = 0.06; // north, into the village
      game.state.pitch = -0.03;
      game.state.bank = 0.08;
      game.state.speed = 44;
      game.state.throttle = 0.55;
      game.state.onGround = false;
      game.view = 'chase';
      game.searchlightOn = true;
      game.score = 150;
      game.campsDone = 1;
      game.hudNote = 'SKJOLDVIK AHEAD — SEARCHLIGHT ON, CAMP 2 NEXT';
    },
  },
  cockpit: {
    title: 'Cockpit view on final to the North Ice Runway',
    time: 121,
    place(game) {
      const rw = RUNWAYS.lake;
      game.setMission(2);
      const back = 180;
      game.state.x = rw.x - Math.sin(rw.heading) * back;
      game.state.z = rw.z + Math.cos(rw.heading) * back;
      game.state.y = groundHeight(game.state.x, game.state.z) + 25;
      game.state.heading = rw.heading;
      game.state.pitch = -0.05;
      game.state.bank = 0.05;
      game.state.speed = 38;
      game.state.throttle = 0.4;
      game.state.onGround = false;
      game.view = 'cockpit';
      game.searchlightOn = true;
      game.score = 0;
      game.hudNote = 'FINAL — FLARE LIGHTS AHEAD, CROSSWIND FROM THE WEST';
    },
  },
};

/** Stage a named shot on the live game object; unknown names stage takeoff. */
export function stageShot(name, game) {
  const shot = SHOTS[name] ?? SHOTS.takeoff;
  game.shotMode = true;
  game.time = shot.time;
  game.missionTime = 94 + shot.time;
  shot.place(game);
  // Let the physics settle for a couple of seconds so the camera, prop and
  // snow sit where a real flight would put them, then freeze the clock.
  for (let i = 0; i < 90; i += 1) game.stepFixed(1 / 60);
  game.time = shot.time;
  game.frozen = true;
  document.title = `Aurora Night Rescue — ${shot.title}`;
  return shot.title;
}

export function shotNames() {
  return Object.keys(SHOTS);
}
