// Aurora Night Rescue — game orchestration: renderer, cameras, mission rules,
// crash and landing detection, fuel and refuel, pause and title screens,
// best-time saving, and the ?shot= staging hook for screenshots.
import * as THREE from '../vendor/three.module.min.js';
import {
  PLANE, RUNWAYS, RINGS, CAMPS, MISSIONS, missionById, groundHeight,
  windAt, formatTime, KT, FT,
} from './config.js';
import { freshState, stepFlight, horizontalDistance, onRunway } from './flight.js';
import { buildWorld } from './world.js';
import { buildPlane } from './plane.js';
import { buildHud, createDialCanvas, drawDials } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1);

export function createGame() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: document.getElementById('game') });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 6000);
  scene.add(camera);
  const worldHandles = buildWorld(scene);
  const plane = buildPlane();
  scene.add(plane.group);

  // Cockpit instrument panel: six glowing dials on a canvas texture, fixed
  // to the camera so it is always in frame in cockpit view.
  const dialCanvas = createDialCanvas();
  const dialTexture = new THREE.CanvasTexture(dialCanvas);
  dialTexture.colorSpace = THREE.SRGBColorSpace;
  const panelGroup = new THREE.Group();
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.63),
    new THREE.MeshBasicMaterial({ map: dialTexture, transparent: true }),
  );
  panel.position.set(0, -0.66, -1.7);
  panelGroup.add(panel);
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x0c1016 });
  const glareshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.06, 0.22), frameMat);
  glareshield.position.set(0, -0.32, -1.7);
  panelGroup.add(glareshield);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), frameMat);
    pillar.position.set(side * 1.0, -0.66, -1.7);
    panelGroup.add(pillar);
  }
  panelGroup.visible = false;
  camera.add(panelGroup);

  const hud = buildHud();
  const audio = createAudio();
  const input = createInput();

  const game = {
    state: freshState(),
    time: 0,
    missionTime: 0,
    missionId: 0,
    view: 'chase',
    searchlightOn: true,
    score: 0,
    campsDone: 0,
    ringsDone: 0,
    hudNote: '',
    shotMode: false,
    frozen: false,
    worldHandles,
    paused: true,
    started: false,
    over: false,
    missionComplete: false,
    refuelToasted: false,
    crates: [],
    camPos: new THREE.Vector3(),
    camSnap: true,
    bestTimes: {},
    setMission(id) {
      game.missionId = id;
      game.campsDone = 0;
      game.ringsDone = 0;
      game.missionTime = 0;
      game.missionComplete = false;
      game.over = false;
      // Reset ring colours.
      for (const g of worldHandles.rings) {
        if (g.userData.mat) {
          g.userData.mat.emissive.set(0x00e5c7);
          g.userData.mat.color.set(0x00ccaa);
        }
        g.visible = true;
      }
    },
    stepFixed(dt, flightInput = { pitch: 0, bank: 0, rudder: 0, throttleDelta: 0, brake: false }) {
      game.time += dt;
      if (!game.paused && !game.over) game.missionTime += dt;
      stepFlight(game.state, flightInput, dt, game.time);
      game.updateMission(dt);
      game.updateVisuals(dt);
    },
    updateMission(dt) {
      const s = game.state;
      const mission = missionById(game.missionId);
      if (game.over || game.missionComplete || !game.started) return;

      // Refuel on any runway while stopped.
      if (s.onGround && s.speed < 3 && (onRunway(s, RUNWAYS.home) || onRunway(s, RUNWAYS.lake))) {
        if (s.fuel < 100) {
          s.fuel = Math.min(100, s.fuel + 14 * dt);
          if (!game.refuelToasted && s.fuel > 99) {
            game.refuelToasted = true;
            hud.showToast('TANK FULL — REFUELLED ON THE ICE');
          }
        }
      } else {
        game.refuelToasted = false;
      }

      if (s.crashed) {
        game.over = true;
        audio.chime([220, 110]);
        hud.setOverlay(`
          <div class="card">
            <h1>CRASHED</h1>
            <p>${s.crashReason}</p>
            <p>Score ${game.score} &middot; ${formatTime(game.missionTime)}</p>
            <p class="hint">Press R to fly again &middot; 1 / 2 / 3 to change mission</p>
          </div>`);
        return;
      }
      if (s.fuel <= 0 && !s.onGround) hud.showToast('FUEL EMPTY — GLIDE TO THE NEAREST LAKE', 1200);

      if (mission.id === 0) {
        // Aurora Rescue: slow low pass over the next camp, searchlight on.
        const camp = CAMPS[game.campsDone];
        if (camp) {
          const d = horizontalDistance(s, camp);
          const agl = s.y - groundHeight(s.x, s.z);
          if (d < 70 && agl < 150 && s.speed * KT < 80 && game.searchlightOn) {
            game.campsDone += 1;
            game.score += 150;
            game.dropCrate(camp);
            audio.chime([880, 1174, 1568]);
            hud.showToast(`SUPPLIES DROPPED — ${camp.name} SAFE! +150  (${game.campsDone}/3)`);
            if (game.campsDone >= 3) game.completeMission();
          }
        }
      } else if (mission.id === 1) {
        // Northern Lights Tour: fly the rings in order.
        const ring = RINGS[game.ringsDone];
        if (ring) {
          const d = horizontalDistance(s, ring);
          if (d < 26 && Math.abs(s.y - ring.y) < 26) {
            const g = worldHandles.rings[game.ringsDone];
            if (g.userData.mat) {
              g.userData.mat.emissive.set(0xffb340);
              g.userData.mat.color.set(0xffb340);
            }
            game.ringsDone += 1;
            game.score += 100;
            audio.chime([1046, 1318]);
            hud.showToast(`RING ${game.ringsDone} / 8 — +100`);
            if (game.ringsDone >= 8) game.completeMission();
          }
        }
      } else if (mission.id === 2) {
        // Ice Runway Landing: gentle touchdown on the lake strip.
        if (s.landed && onRunway(s, RUNWAYS.lake)) {
          const softness = Math.max(0, 1 - Math.abs(s.verticalSpeed) / 6);
          game.score += Math.round(400 + 100 * softness);
          audio.chime([523, 659, 784, 1046]);
          game.completeMission(`Landed on the North Ice Runway — +${Math.round(400 + 100 * softness)}`);
        } else if (s.landed && onRunway(s, RUNWAYS.home)) {
          hud.showToast('HOME STRIP — THE NORTH ICE RUNWAY IS YOUR TARGET');
          s.landed = false;
        }
      }
    },
    dropCrate(camp) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.2, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xffd23e, roughness: 0.8, emissive: 0x332200, emissiveIntensity: 0.8 }),
      );
      crate.position.set(game.state.x, game.state.y - 2, game.state.z);
      scene.add(crate);
      game.crates.push({ mesh: crate, vy: 0, targetY: groundHeight(camp.x, camp.z) + 1.2 });
    },
    completeMission(extra = '') {
      game.missionComplete = true;
      const mission = missionById(game.missionId);
      const key = `aurora-best-${mission.id}`;
      const prev = Number(localStorage.getItem(key) ?? Infinity);
      const isBest = game.missionTime < prev;
      if (isBest) localStorage.setItem(key, String(Math.round(game.missionTime * 10) / 10));
      const best = Math.min(prev, game.missionTime);
      hud.setOverlay(`
        <div class="card">
          <h1>MISSION COMPLETE</h1>
          <p>${mission.name} — ${extra || 'all objectives done'}</p>
          <p>Time ${formatTime(game.missionTime)} &middot; Score ${game.score}</p>
          <p>${isBest ? 'NEW BEST TIME!' : `Best time ${formatTime(best)}`}</p>
          <p class="hint">Press R to fly again &middot; 1 / 2 / 3 to change mission</p>
        </div>`);
    },
    updateVisuals(dt) {
      const s = game.state;
      // Plane pose.
      plane.group.position.set(s.x, s.y, s.z);
      plane.group.rotation.order = 'YXZ';
      plane.group.rotation.y = -s.heading;
      plane.group.rotation.x = s.pitch;
      plane.group.rotation.z = -s.bank;
      plane.prop.rotation.z += (0.2 + s.throttle * 42) * dt;
      plane.searchlight.visible = game.searchlightOn;
      plane.searchlight.intensity = game.searchlightOn ? 900 : 0;
      plane.cone.visible = game.searchlightOn;
      plane.beacon.material.emissiveIntensity = 3 + Math.sin(game.time * 6) * 2;
      // Aurora shimmer.
      for (const m of worldHandles.auroraMats) m.uniforms.uTime.value = game.time;
      // Snow falls and wraps around the plane.
      const snow = worldHandles.snow;
      const sp = snow.geometry.attributes.position;
      for (let i = 0; i < sp.count; i += 1) {
        let y = sp.getY(i) - dt * (6 + (i % 5));
        if (y < 0) y = 150;
        sp.setY(i, y);
      }
      sp.needsUpdate = true;
      snow.position.set(s.x, 0, s.z);
      // Flare lights pulse gently.
      worldHandles.flares.forEach((f, i) => {
        const k = 1 + 0.18 * Math.sin(game.time * 3 + i * 1.7);
        f.scale.setScalar(k);
      });
      // Crates fall.
      for (const c of game.crates) {
        if (c.mesh.position.y > c.targetY) {
          c.vy += 22 * dt;
          c.mesh.position.y = Math.max(c.targetY, c.mesh.position.y - c.vy * dt);
          c.mesh.rotation.y += dt * 2;
        }
      }
      // The DOM compass strip would sit on top of the instrument panel.
      const compass = document.getElementById('hud-compass');
      if (compass) compass.style.display = game.view === 'cockpit' ? 'none' : 'flex';
      const fx = Math.sin(s.heading);
      const fz = -Math.cos(s.heading);
      if (game.view === 'cockpit') {
        panelGroup.visible = true;
        plane.group.visible = false; // the camera sits inside the cabin: hide the airframe
        camera.position.set(s.x + fx * 0.6, s.y + 1.05, s.z + fz * 0.6);
        camera.lookAt(s.x + fx * 120, s.y + Math.sin(s.pitch) * 120 + 2, s.z + fz * 120);
        camera.rotateZ(-s.bank * 0.35); // local roll: never disturb the lookAt pitch/yaw
        drawDials(dialCanvas, s, game.time, s.fuel);
        dialTexture.needsUpdate = true;
      } else {
        panelGroup.visible = false;
        plane.group.visible = true;
        const target = new THREE.Vector3(
          s.x - fx * 17 + Math.sin(s.heading + Math.PI / 2) * 0,
          s.y + 5.5,
          s.z - fz * 17,
        );
        if (game.camSnap) {
          game.camPos.copy(target);
          game.camSnap = false;
        } else {
          game.camPos.lerp(target, Math.min(1, 4.5 * dt));
        }
        camera.position.copy(game.camPos);
        camera.lookAt(s.x + fx * 24, s.y + 1.5, s.z + fz * 24);
        drawDials(dialCanvas, s, game.time, s.fuel);
        dialTexture.needsUpdate = true;
      }
    },
    restart() {
      game.state = freshState();
      game.score = 0;
      game.campsDone = 0;
      game.ringsDone = 0;
      game.missionTime = 0;
      game.missionComplete = false;
      game.over = false;
      game.camSnap = true;
      for (const c of game.crates) scene.remove(c.mesh);
      game.crates = [];
      game.setMission(game.missionId);
      hud.setOverlay('');
      game.paused = false;
      game.started = true;
    },
  };

  function progressText() {
    const m = game.missionId;
    if (m === 0) return `CAMPS ${game.campsDone} / 3`;
    if (m === 1) return `RINGS ${game.ringsDone} / 8`;
    return game.missionComplete ? 'LANDED ✓' : 'LAND ON THE NORTH ICE RUNWAY';
  }

  function showTitle() {
    const best = (id) => {
      const v = localStorage.getItem(`aurora-best-${id}`);
      return v ? ` — best ${formatTime(Number(v))}` : '';
    };
    hud.setOverlay(`
      <div class="card title">
        <h1>AURORA NIGHT RESCUE</h1>
        <p class="sub">A STOL bush plane, a searchlight, and the northern lights.</p>
        <p>Fly three missions over snow and sea ice at night:</p>
        <p><b>1 — Aurora Rescue</b>: drop supplies to 3 camps${best(0)}</p>
        <p><b>2 — Northern Lights Tour</b>: fly 8 glowing rings${best(1)}</p>
        <p><b>3 — Ice Runway Landing</b>: land on the flare-lit lake strip${best(2)}</p>
        <p class="hint">W/S throttle &middot; arrows pitch &amp; bank &middot; A/D rudder &middot; SPACE brake<br>V view &middot; L searchlight &middot; P pause &middot; M mute &middot; R restart</p>
        <p class="hint big">Press 1, 2 or 3 — or ENTER — to fly</p>
      </div>`);
  }

  function startMission(id) {
    game.setMission(id);
    game.restart();
    audio.ensure();
    hud.showToast(`${missionById(id).name.toUpperCase()} — GOOD LUCK, PILOT`);
  }

  // --- Main loop. ---
  let last = performance.now();
  let hudAccum = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.frozen) {
      // Edge-triggered keys.
      if (input.wasPressed('KeyP')) {
        if (game.started && !game.over) {
          game.paused = !game.paused;
          if (game.paused) {
            hud.setOverlay(`
              <div class="card"><h1>PAUSED</h1>
              <p>Score ${game.score} &middot; ${formatTime(game.missionTime)}</p>
              <p class="hint">P resume &middot; R restart &middot; 1 / 2 / 3 change mission &middot; M mute</p></div>`);
          } else hud.setOverlay('');
        }
      }
      if (input.wasPressed('KeyM')) {
        audio.ensure();
        hud.showToast(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
      }
      if (input.wasPressed('KeyV')) {
        game.view = game.view === 'chase' ? 'cockpit' : 'chase';
        game.camSnap = true;
        hud.showToast(game.view === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW');
      }
      if (input.wasPressed('KeyL')) {
        game.searchlightOn = !game.searchlightOn;
        hud.showToast(game.searchlightOn ? 'SEARCHLIGHT ON' : 'SEARCHLIGHT OFF');
      }
      if (input.wasPressed('KeyR') && game.started) game.restart();
      for (const id of [0, 1, 2]) {
        if (input.wasPressed(`Digit${id + 1}`) || input.wasPressed(`Numpad${id + 1}`)) startMission(id);
      }
      if (input.wasPressed('Enter') && !game.started) startMission(0);
      if (input.wasPressed('Enter') && (game.over || game.missionComplete)) game.restart();

      if (!game.paused) {
        game.stepFixed(dt, input.flightInput());
        audio.update(game.state.throttle, game.state.speed, game.state.onGround);
      }
      input.endFrame();
    }
    hudAccum += dt;
    if (hudAccum > 0.1) {
      hudAccum = 0;
      const mission = missionById(game.missionId);
      const stalled = !game.state.onGround && game.state.speed < PLANE.stallSpeed;
      hud.update(game.state, mission, game.hudNote || progressText(), game.score, game.missionTime, windAt(game.time), stalled);
    }
    renderer.render(scene, camera);
    if (!window.__ready) window.__ready = true;
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Boot: title screen, or a staged screenshot pose.
  game.setMission(0);
  if (shotName) {
    game.started = true;
    game.paused = false;
    stageShot(shotName, game);
    game.camSnap = true;
    game.updateVisuals(0);
    hud.setOverlay('');
    hud.update(game.state, missionById(game.missionId), game.hudNote || progressText(), game.score, game.missionTime, windAt(game.time), false);
  } else {
    showTitle();
  }
  requestAnimationFrame(frame);
  return game;
}

createGame();
