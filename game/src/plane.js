// Ridgewind — the Kestrel RW-1, a low-poly bush plane built from
// Three.js primitives: no model file, no borrowed art. Cream fuselage,
// teal wings, orange trim, a spinning prop and a glass canopy.

import * as THREE from 'three';
import { COLORS } from './config.js';

/** Build the aircraft; returns { group, propeller }. Forward is -z. */
export function buildPlane() {
  const group = new THREE.Group();
  group.name = 'kestrel-rw1';

  const bodyMat = new THREE.MeshLambertMaterial({ color: COLORS.planeBody });
  const wingMat = new THREE.MeshLambertMaterial({ color: COLORS.planeWing });
  const accentMat = new THREE.MeshLambertMaterial({ color: COLORS.planeAccent });
  const glassMat = new THREE.MeshLambertMaterial({ color: COLORS.planeGlass });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x2b2b2b });

  // Fuselage: a tapered cylinder pointing forward (-z) with a nose cone.
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 4.6, 10), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = 0.4;
  group.add(fuselage);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 10), accentMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -2.6;
  group.add(nose);
  // Tail cone tapering back.
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 8), bodyMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = 3.6;
  group.add(tail);

  // Main wings: one wide, thin box, slightly swept.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.22, 1.7), wingMat);
  wing.position.set(0, 0.15, -0.2);
  group.add(wing);
  // Orange wingtip caps.
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 1.7), accentMat);
    tip.position.set(side * 4.45, 0.15, -0.2);
    group.add(tip);
  }
  // Tailplane and fin.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 1.0), wingMat);
  tailplane.position.set(0, 0.25, 4.3);
  group.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.2), accentMat);
  fin.position.set(0, 0.9, 4.3);
  group.add(fin);

  // Canopy: a dark glass half-sphere over the cockpit.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
  canopy.position.set(0, 0.55, -0.7);
  canopy.scale.set(1, 0.75, 1.5);
  group.add(canopy);

  // Fixed landing gear: two wheels on struts, plus a tail wheel.
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), darkMat);
    strut.position.set(side * 0.9, -0.75, -0.3);
    strut.rotation.z = side * 0.25;
    group.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.05, -1.25, -0.3);
    group.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), darkMat);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.85, 4.2);
  group.add(tailWheel);

  // Propeller: a hub with two blades, spun by the flight model.
  const propeller = new THREE.Group();
  propeller.name = 'propeller';
  propeller.position.set(0, 0, -3.35);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 8), darkMat);
  hub.rotation.x = -Math.PI / 2;
  propeller.add(hub);
  for (const angle of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.9, 0.1), darkMat);
    blade.rotation.z = angle;
    propeller.add(blade);
  }
  // A faint disc shows the prop arc at speed.
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, side: THREE.DoubleSide }),
  );
  propeller.add(disc);
  group.add(propeller);

  // Navigation lights: red port, green starboard, white tail.
  const lightGeo = new THREE.SphereGeometry(0.12, 6, 6);
  const port = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  port.position.set(-4.6, 0.15, -0.2);
  group.add(port);
  const starboard = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0x2aff5a }));
  starboard.position.set(4.6, 0.15, -0.2);
  group.add(starboard);

  group.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = false;
  });
  return { group, propeller };
}
