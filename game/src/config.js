// Aurora Night Rescue — shared constants and world layout.
// Every position is in metres, y is up, north is -z. All terrain maths here is
// pure and deterministic, so the flight model can use it without Three.js.
export const WORLD = {
  size: 4200,
  seaLine: -620, // z below this is frozen sea ice
  auroraSeed: 7,
};

export const PLANE = {
  maxSpeed: 78, // m/s, about 150 kt
  cruiseSpeed: 52,
  stallSpeed: 23, // m/s, about 45 kt
  climbRate: 9,
  turnRate: 0.55, // rad/s at full bank
  maxBank: 0.78, // rad, about 45 deg
  maxPitch: 0.45,
  throttleRate: 0.55, // per second
  fuelCapacity: 100,
  fuelBurn: 0.55, // units per second at full throttle
  brakeDecel: 14,
  drag: 0.12,
};

export const KT = 1.94384; // m/s to knots
export const FT = 3.28084; // m to feet

// Smoothstep helper used by the terrain flattening.
export function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function dist2(x, z, cx, cz) {
  const dx = x - cx;
  const dz = z - cz;
  return Math.sqrt(dx * dx + dz * dz);
}

/** Height of the snow / ice surface at (x, z). Flat at every named site. */
export function groundHeight(x, z) {
  let h = 5.5 * Math.sin(x * 0.0021) * Math.cos(z * 0.0017)
    + 3.0 * Math.sin(x * 0.0051 + 1.3) * Math.sin(z * 0.0042 + 0.6)
    + 1.5 * Math.sin(x * 0.011 + z * 0.007);
  if (z < WORLD.seaLine) h = h * 0.12; // frozen sea is nearly flat
  // Flatten the home lake, the landing lake, the village and each camp.
  const sites = [
    [RUNWAYS.home.x, RUNWAYS.home.z, 420],
    [RUNWAYS.lake.x, RUNWAYS.lake.z, 380],
    [VILLAGE.x, VILLAGE.z, 260],
    ...CAMPS.map((c) => [c.x, c.z, 130]),
  ];
  for (const [sx, sz, r] of sites) {
    const f = smoothstep(r, r * 0.45, dist2(x, z, sx, sz));
    h *= 1 - f;
  }
  return h;
}

// Two frozen-lake runways. heading is the runway direction in radians.
export const RUNWAYS = {
  home: { name: 'Kestrel Lake Home Strip', x: 0, z: 0, heading: Math.PI / 2, length: 620, width: 46 },
  lake: { name: 'North Ice Runway', x: 950, z: -950, heading: Math.PI / 2 + 0.35, length: 560, width: 40 },
};

export const VILLAGE = { name: 'Skjoldvik Fishing Village', x: -850, z: 620 };

export const CAMPS = [
  { name: 'Camp Aurora', x: -420, z: -1050, id: 0 },
  { name: 'Camp Fjord', x: 620, z: -1250, id: 1 },
  { name: 'Camp Glacier', x: 1150, z: 350, id: 2 },
];

export const RINGS = [
  { x: -260, z: -420, y: 150 },
  { x: -560, z: -780, y: 180 },
  { x: -120, z: -1080, y: 160 },
  { x: 320, z: -1150, y: 190 },
  { x: 720, z: -900, y: 150 },
  { x: 980, z: -520, y: 170 },
  { x: 900, z: -120, y: 140 },
  { x: 480, z: 240, y: 160 },
];

export const MISSIONS = [
  {
    id: 0,
    key: '1',
    name: 'Aurora Rescue',
    brief: 'Drop supplies to 3 stranded researcher camps. Slow pass below 80 kt, under 150 m, searchlight on.',
    target: 3,
  },
  {
    id: 1,
    key: '2',
    name: 'Northern Lights Tour',
    brief: 'Fly all 8 glowing rings under the aurora, in order. Mind your fuel.',
    target: 8,
  },
  {
    id: 2,
    key: '3',
    name: 'Ice Runway Landing',
    brief: 'Land on the flare-lit North Ice Runway in a crosswind. Gentle touchdown, on the strip, under 70 kt.',
    target: 1,
  },
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

/** Crosswind at the lake runway: a steady westerly plus slow gusts. */
export function windAt(time) {
  const gust = Math.sin(time * 0.21) * 2.2 + Math.sin(time * 0.043 + 1.7) * 1.8;
  return { x: 6.5 + gust, z: 1.5 + Math.sin(time * 0.11) * 1.2 };
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function headingDegrees(heading) {
  let d = (heading * 180) / Math.PI % 360;
  if (d < 0) d += 360;
  return Math.round(d);
}
