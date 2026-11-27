// Aurora Night Rescue — the arctic night world: snow terrain, frozen sea,
// aurora ribbons, stars, moon, fishing village, ice floes, flare-lit runways,
// researcher camps, glowing rings and drifting snow. Everything is built
// procedurally, no image or audio files.
import * as THREE from '../vendor/three.module.min.js';
import { WORLD, RUNWAYS, VILLAGE, CAMPS, RINGS, groundHeight, smoothstep } from './config.js';

/** Deterministic pseudo-random from a seed, so shots are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AURORA_VERT = `
  uniform float uTime;
  varying vec2 vUv;
  varying float vWave;
  void main() {
    vUv = uv;
    vec3 p = position;
    float w = sin(p.x * 0.004 + uTime * 0.35) * 26.0
            + sin(p.x * 0.011 - uTime * 0.22) * 12.0;
    p.y += w * (uv.y);
    p.z += sin(p.x * 0.006 + uTime * 0.18) * 18.0;
    vWave = w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const AURORA_FRAG = `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  varying float vWave;
  void main() {
    float band = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    float streaks = 0.65 + 0.35 * sin(vUv.x * 220.0 + uTime * 0.7 + vWave * 0.05);
    float flicker = 0.85 + 0.15 * sin(uTime * 1.3 + vUv.x * 40.0);
    vec3 col = mix(uColorA, uColorB, vUv.y) * streaks * flicker;
    gl_FragColor = vec4(col * 1.6, band * 0.85);
  }`;

/** Build the whole world. Returns handles the game loop needs. */
export function buildWorld(scene) {
  const rng = mulberry32(20261127);
  const handles = { auroraMats: [], rings: [], campMarkers: [], snow: null, flares: [] };

  // Night sky: deep blue, fog so the horizon melts into it.
  scene.background = new THREE.Color(0x050914);
  scene.fog = new THREE.FogExp2(0x0a1428, 0.00042);

  // Moonlight and aurora ambience: bright enough that the terrain reads.
  const moonLight = new THREE.DirectionalLight(0xbfd4ff, 1.6);
  moonLight.position.set(-600, 900, -400);
  scene.add(moonLight);
  scene.add(new THREE.AmbientLight(0x2a4a6a, 1.15));
  const auroraGlow = new THREE.HemisphereLight(0x2aff9e, 0x0a1a2a, 0.7);
  scene.add(auroraGlow);

  // --- Terrain: rolling snow with a frozen sea to the north. ---
  const terrainGeo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, 150, 150);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const snow = new THREE.Color(0xdfe9f5);
  const snowShadow = new THREE.Color(0x9db4d4);
  const ice = new THREE.Color(0x8fc4e8);
  const rock = new THREE.Color(0x5a6a80);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h);
    const t = Math.min(1, Math.max(0, h / 9));
    tmp.copy(snow).lerp(snowShadow, t * 0.55);
    if (z < WORLD.seaLine + 40) tmp.lerp(ice, smoothstep(WORLD.seaLine + 40, WORLD.seaLine - 120, z) * 0.85);
    if (h > 8) tmp.lerp(rock, smoothstep(8, 13, h) * 0.6);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0 }),
  );
  scene.add(terrain);

  // --- Aurora ribbons: three bright green/teal curtains across the sky. ---
  const auroraDefs = [
    { colorA: new THREE.Color(0x1aff7a), colorB: new THREE.Color(0x00e5c7), x: 0, y: 330, z: -1300, w: 2600, h: 340, rot: 0.12 },
    { colorA: new THREE.Color(0x2aff9e), colorB: new THREE.Color(0x3a7bff), x: -700, y: 380, z: -900, w: 2000, h: 280, rot: -0.35 },
    { colorA: new THREE.Color(0x19f2b0), colorB: new THREE.Color(0x7a2aff), x: 800, y: 300, z: -1500, w: 2200, h: 260, rot: 0.5 },
    // East ribbon: the takeoff and the lake-runway final both look east,
    // so the aurora must be ahead of them, not only to the north.
    { colorA: new THREE.Color(0x2aff9e), colorB: new THREE.Color(0x00e5c7), x: 1350, y: 360, z: -150, w: 2400, h: 330, rot: -1.35 },
    { colorA: new THREE.Color(0x1aff7a), colorB: new THREE.Color(0x3a7bff), x: -1350, y: 340, z: -300, w: 2200, h: 300, rot: 1.35 },
  ];
  for (const def of auroraDefs) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: def.colorA },
        uColorB: { value: def.colorB },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry(def.w, def.h, 96, 10);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(def.x, def.y, def.z);
    mesh.rotation.y = def.rot;
    scene.add(mesh);
    handles.auroraMats.push(mat);
  }

  // --- Stars: 1600 points, some bright enough to read at a glance. ---
  const starCount = 1600;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const theta = rng() * Math.PI * 2;
    const phi = rng() * Math.PI * 0.45;
    const r = 1800;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = 120 + r * Math.cos(phi) * 0.7;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const b = 0.5 + rng() * 0.5;
    starCol[i * 3] = b; starCol[i * 3 + 1] = b * 0.95; starCol[i * 3 + 2] = b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 2.4, vertexColors: true, sizeAttenuation: false, fog: false,
  })));

  // --- Moon: bright disc with a soft glow sprite. ---
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(42, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }),
  );
  moon.position.set(-750, 620, -1600);
  moon.lookAt(0, 0, 0);
  scene.add(moon);
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128; glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  const grad = gctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,244,200,0.9)');
  grad.addColorStop(0.4, 'rgba(255,244,200,0.25)');
  grad.addColorStop(1, 'rgba(255,244,200,0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, fog: false, depthWrite: false,
  }));
  glow.scale.set(320, 320, 1);
  glow.position.copy(moon.position);
  scene.add(glow);

  // --- Fishing village: huts with warm glowing windows, a dock and a lamp. ---
  const village = new THREE.Group();
  village.position.set(VILLAGE.x, groundHeight(VILLAGE.x, VILLAGE.z), VILLAGE.z);
  const hutColors = [0x8a4a2a, 0x6a3a4a, 0x3a5a6a, 0x7a5a2a];
  const windowMat = new THREE.MeshStandardMaterial({ color: 0xffc860, emissive: 0xff9a1a, emissiveIntensity: 3.2 });
  for (let i = 0; i < 14; i += 1) {
    const hx = (rng() - 0.5) * 150;
    const hz = (rng() - 0.5) * 110;
    const hut = new THREE.Group();
    hut.position.set(hx, 0, hz);
    hut.rotation.y = rng() * Math.PI;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(9 + rng() * 5, 5 + rng() * 2, 8 + rng() * 3),
      new THREE.MeshStandardMaterial({ color: hutColors[i % hutColors.length], roughness: 0.85 }),
    );
    body.position.y = 3;
    hut.add(body);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 3.5, 4),
      new THREE.MeshStandardMaterial({ color: 0xe8f0f8, roughness: 0.9 }),
    );
    roof.position.y = 7.2;
    roof.rotation.y = Math.PI / 4;
    hut.add(roof);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.15), windowMat);
    win.position.set(0, 3, 4.2);
    hut.add(win);
    const win2 = win.clone();
    win2.position.set(0, 3, -4.2);
    hut.add(win2);
    village.add(hut);
  }
  // Dock lamps along the shore.
  for (let i = 0; i < 5; i += 1) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffb340, emissiveIntensity: 5 }),
    );
    lamp.position.set(-70 + i * 32, 6, 70);
    village.add(lamp);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.25, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x333333 }),
    );
    pole.position.set(-70 + i * 32, 3, 70);
    village.add(pole);
  }
  const villageLight = new THREE.PointLight(0xff9a30, 400, 260, 1.6);
  villageLight.position.set(0, 18, 0);
  village.add(villageLight);
  scene.add(village);

  // --- Ice floes on the frozen sea: tilted slabs with blue edges. ---
  const floeMat = new THREE.MeshStandardMaterial({ color: 0xcfe4f8, roughness: 0.6 });
  const floeEdge = new THREE.MeshStandardMaterial({ color: 0x5fa8d8, roughness: 0.4, emissive: 0x0a2a44, emissiveIntensity: 0.6 });
  for (let i = 0; i < 46; i += 1) {
    const fx = (rng() - 0.5) * 3000;
    const fz = WORLD.seaLine - 60 - rng() * 900;
    const floe = new THREE.Group();
    floe.position.set(fx, 0.5, fz);
    floe.rotation.y = rng() * Math.PI;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(14 + rng() * 26, 12 + rng() * 22, 2.2, 7), floeMat);
    top.position.y = 0.4;
    floe.add(top);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(15 + rng() * 24, 15 + rng() * 24, 0.5, 7), floeEdge);
    rim.position.y = -0.4;
    floe.add(rim);
    floe.rotation.z = (rng() - 0.5) * 0.06;
    scene.add(floe);
  }

  // --- Runways: dark ice strips with flare lights down both edges. ---
  for (const key of ['home', 'lake']) {
    const rw = RUNWAYS[key];
    const gy = groundHeight(rw.x, rw.z);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(rw.length, rw.width),
      new THREE.MeshStandardMaterial({ color: 0x1a2a3c, roughness: 0.35, metalness: 0.3 }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = -rw.heading + Math.PI / 2;
    strip.position.set(rw.x, gy + 0.15, rw.z);
    scene.add(strip);
    // Centreline dashes.
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0 });
    for (let d = -rw.length / 2 + 20; d < rw.length / 2; d += 40) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(14, 2), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.rotation.z = -rw.heading + Math.PI / 2;
      const lx = rw.x + Math.sin(rw.heading) * d;
      const lz = rw.z - Math.cos(rw.heading) * d;
      dash.position.set(lx, gy + 0.3, lz);
      scene.add(dash);
    }
    // Flare lights: bright orange orbs on both edges.
    const flareMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff7a00, emissiveIntensity: 6 });
    for (let d = -rw.length / 2; d <= rw.length / 2; d += 42) {
      for (const side of [-1, 1]) {
        const lx = rw.x + Math.sin(rw.heading) * d + Math.cos(rw.heading) * side * (rw.width / 2 + 3);
        const lz = rw.z - Math.cos(rw.heading) * d + Math.sin(rw.heading) * side * (rw.width / 2 + 3);
        const flare = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 10), flareMat);
        flare.position.set(lx, gy + 1.2, lz);
        scene.add(flare);
        handles.flares.push(flare);
      }
    }
    // Threshold lights (green) and a windsock.
    for (const end of [-1, 1]) {
      const tx = rw.x + Math.sin(rw.heading) * end * (rw.length / 2);
      const tz = rw.z - Math.cos(rw.heading) * end * (rw.length / 2);
      const th = new THREE.Mesh(
        new THREE.SphereGeometry(1.4, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x22ff66, emissiveIntensity: 6 }),
      );
      th.position.set(tx, gy + 1.2, tz);
      scene.add(th);
    }
    const sockPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 12, 6),
      new THREE.MeshStandardMaterial({ color: 0xdddddd }),
    );
    sockPole.position.set(rw.x + 40, gy + 6, rw.z + 40);
    scene.add(sockPole);
    const sock = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0x661100, emissiveIntensity: 1 }),
    );
    sock.rotation.z = -Math.PI / 2;
    sock.position.set(rw.x + 44, gy + 11, rw.z + 40);
    scene.add(sock);
  }

  // --- Researcher camps: orange tent, flag, warm lamp, supply crate. ---
  const tentMat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.8, emissive: 0x331100, emissiveIntensity: 0.7 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc040, emissiveIntensity: 5 });
  for (const camp of CAMPS) {
    const g = new THREE.Group();
    const gy = groundHeight(camp.x, camp.z);
    g.position.set(camp.x, gy, camp.z);
    const tent = new THREE.Mesh(new THREE.ConeGeometry(5, 5.5, 6), tentMat);
    tent.position.y = 2.7;
    g.add(tent);
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
    flagPole.position.set(6, 4.5, 0);
    g.add(flagPole);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 2),
      new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x0a5522, emissiveIntensity: 1.2, side: THREE.DoubleSide }),
    );
    flag.position.set(7.8, 7.6, 0);
    g.add(flag);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 10), lampMat);
    lamp.position.set(-6, 2.5, 3);
    g.add(lamp);
    const lampLight = new THREE.PointLight(0xffb040, 90, 60, 1.8);
    lampLight.position.set(-6, 4, 3);
    g.add(lampLight);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.4, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.9 }),
    );
    crate.position.set(4, 1.2, -4);
    g.add(crate);
    scene.add(g);
    handles.campMarkers.push(g);
  }

  // --- Tour rings: glowing torus + translucent disc, bright cyan-green.
  // Each ring gets its own material so a flown ring can turn gold.
  const discMat = new THREE.MeshBasicMaterial({
    color: 0x00ffcc, transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false,
  });
  for (const ring of RINGS) {
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x00ccaa, emissive: 0x00e5c7, emissiveIntensity: 1.7, roughness: 0.3,
    });
    const g = new THREE.Group();
    g.position.set(ring.x, ring.y, ring.z);
    g.userData.mat = ringMat;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(22, 2.1, 12, 40), ringMat);
    g.add(torus);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(22, 32), discMat);
    g.add(disc);
    // A small beacon light on top so rings are visible from far away.
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x00ffcc, emissiveIntensity: 5 }),
    );
    beacon.position.y = 26;
    g.add(beacon);
    scene.add(g);
    handles.rings.push(g);
  }

  // --- Drifting snow: 1200 points in a shell 25–250 m around the plane,
  // so no flake ever sits right on the camera lens as a giant square.
  const snowCount = 1200;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 25 + rng() * 225;
    snowPos[i * 3] = Math.cos(a) * r;
    snowPos[i * 3 + 1] = rng() * 160;
    snowPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    color: 0xffffff, size: 1.6, transparent: true, opacity: 0.75, sizeAttenuation: true,
  }));
  scene.add(snowPts);
  handles.snow = snowPts;

  return handles;
}
