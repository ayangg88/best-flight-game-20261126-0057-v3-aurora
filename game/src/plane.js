// Aurora Night Rescue — the STOL bush plane: built from boxes, cylinders and
// cones into a high-wing ski plane with a searchlight, so it reads as a real
// aircraft against the snow instead of a drawn icon.
import * as THREE from '../vendor/three.module.min.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...opts });
}

/** Build the plane. Returns { group, prop, searchlight, cone, beacon }. */
export function buildPlane() {
  const group = new THREE.Group();
  const orange = mat(0xff5a1f, { emissive: 0x301006 });
  const cream = mat(0xf2ead8, { emissive: 0x181008 });
  const dark = mat(0x2a2f38, { roughness: 0.4, metalness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fd8ff, roughness: 0.08, metalness: 0.7, emissive: 0x1a3a55, emissiveIntensity: 0.9,
  });

  // Fuselage: tapered cylinder nose-to-tail plus a belly box.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 6.4, 12), orange);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.set(0, 0, 0.2);
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 12), cream);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0, -4.2);
  group.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 10), orange);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.15, 4.3);
  group.add(tailCone);

  // Cabin with glowing windows — the warm heart of the plane at night.
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 2.4), cream);
  cabin.position.set(0, 0.55, -0.9);
  group.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 0.12), glass);
  windshield.position.set(0, 0.62, -2.12);
  windshield.rotation.x = -0.25;
  group.add(windshield);
  for (const side of [-1, 1]) {
    const window = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.9), glass);
    window.position.set(side * 0.78, 0.6, -0.9);
    group.add(window);
  }

  // High wing with struts, plus a bright stripe so the wing reads in the dark.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 1.9), orange);
  wing.position.set(0, 1.25, -0.9);
  group.add(wing);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.06, 0.5), cream);
  stripe.position.set(0, 1.38, -1.5);
  group.add(stripe);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), dark);
    strut.position.set(side * 2.6, 0.55, -0.9);
    strut.rotation.z = side * 0.5;
    group.add(strut);
  }

  // Tail: horizontal stabiliser and fin with a glowing tip light.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 1.1), orange);
  stab.position.set(0, 0.35, 4.9);
  group.add(stab);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 1.4), orange);
  fin.position.set(0, 1.0, 4.9);
  group.add(fin);
  const tailLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff2222, emissiveIntensity: 4 }),
  );
  tailLight.position.set(0, 0.4, 5.6);
  group.add(tailLight);

  // Skis (bush plane on snow) with spreader bars.
  for (const side of [-1, 1]) {
    const ski = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 3.4), dark);
    ski.position.set(side * 0.95, -1.25, -0.4);
    group.add(ski);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.8), dark);
    tip.position.set(side * 0.95, -1.15, -2.2);
    tip.rotation.x = -0.4;
    group.add(tip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), dark);
    leg.position.set(side * 0.95, -0.7, -0.4);
    group.add(leg);
  }

  // Propeller: spinner plus two blades that spin with throttle.
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 10), dark);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.set(0, 0, -5.0);
  group.add(spinner);
  const prop = new THREE.Group();
  prop.position.set(0, 0, -4.9);
  for (const angle of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.08), dark);
    blade.rotation.z = angle;
    prop.add(blade);
  }
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.35, 24),
    new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.12, side: THREE.DoubleSide }),
  );
  prop.add(disc);
  group.add(prop);

  // Wingtip navigation lights: red left, green right — bright at night.
  for (const [side, color] of [[-1, 0xff2222], [1, 0x22ff66]]) {
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: color, emissiveIntensity: 5 }),
    );
    light.position.set(side * 5.7, 1.25, -0.9);
    group.add(light);
  }

  // Searchlight under the nose: a real spotlight plus a visible cone of light.
  const searchlight = new THREE.SpotLight(0xfff2c0, 900, 260, 0.42, 0.5, 1.2);
  searchlight.position.set(0, -0.9, -2.5);
  const lightTarget = new THREE.Object3D();
  lightTarget.position.set(0, -40, -90);
  group.add(lightTarget);
  searchlight.target = lightTarget;
  group.add(searchlight);
  const coneGeo = new THREE.ConeGeometry(5, 48, 20, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe9a8, transparent: true, opacity: 0.045,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.rotation.x = Math.PI / 2 + 0.42;
  cone.position.set(0, -8, -28);
  group.add(cone);

  // A soft white rim light so the plane never disappears into the night sky.
  const rim = new THREE.PointLight(0xcfe8ff, 60, 30, 1.5);
  rim.position.set(0, 4, -2);
  group.add(rim);

  // The plane faces -z in local space (nose forward); the flight model moves
  // it along heading, so the group is rotated -heading around y by main.js.
  return { group, prop, searchlight, cone, beacon: tailLight };
}
