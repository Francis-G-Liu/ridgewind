// Ridgewind — the ring course. Glowing hoops hang over the valley in
// order; the next one is green, the rest amber. Flying through the
// centre of the next ring scores it, with a small time bonus.

import * as THREE from 'three';
import { RING_COURSE, RING_RADIUS, COLORS } from './config.js';

/** Build the ring meshes; returns { group, rings } with per-ring state. */
export function buildRings() {
  const group = new THREE.Group();
  group.name = 'rings';
  const rings = RING_COURSE.map(([x, y, z], i) => {
    // Each ring faces along the course, toward the next ring.
    const next = RING_COURSE[(i + 1) % RING_COURSE.length];
    const dir = new THREE.Vector3(next[0] - x, next[1] - y, next[2] - z).normalize();
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(RING_RADIUS, 0.55, 10, 40),
      new THREE.MeshBasicMaterial({ color: COLORS.ring, transparent: true, opacity: 0.92 }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(new THREE.Vector3(next[0], next[1], next[2]));
    mesh.userData.dir = dir;
    // A soft inner disc so the hole reads at a distance.
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(RING_RADIUS * 0.92, 32),
      new THREE.MeshBasicMaterial({
        color: COLORS.ring,
        transparent: true,
        opacity: 0.07,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    glow.position.copy(mesh.position);
    glow.quaternion.copy(mesh.quaternion);
    group.add(mesh);
    group.add(glow);
    return {
      index: i,
      centre: new THREE.Vector3(x, y, z),
      dir,
      mesh,
      glow,
      passed: false,
    };
  });
  return { group, rings };
}

/** Paint the next ring green and the passed ones dim. */
export function paintRings(rings, nextIndex) {
  for (const ring of rings) {
    if (ring.passed) {
      ring.mesh.material.color.setHex(0x5a6b7a);
      ring.mesh.material.opacity = 0.35;
      ring.glow.material.opacity = 0;
    } else if (ring.index === nextIndex) {
      ring.mesh.material.color.setHex(COLORS.ringNext);
      ring.mesh.material.opacity = 1;
      ring.glow.material.color.setHex(COLORS.ringNext);
      ring.glow.material.opacity = 0.12;
    } else {
      ring.mesh.material.color.setHex(COLORS.ring);
      ring.mesh.material.opacity = 0.92;
      ring.glow.material.color.setHex(COLORS.ring);
      ring.glow.material.opacity = 0.07;
    }
  }
}

/**
 * Check whether the plane just flew through the next ring.
 * Returns the ring when scored, else null.
 */
export function checkRing(rings, nextIndex, position) {
  const ring = rings[nextIndex];
  if (!ring || ring.passed) return null;
  const d = position.distanceTo(ring.centre);
  if (d < RING_RADIUS * 0.85) {
    ring.passed = true;
    return ring;
  }
  return null;
}

/** The next ring's centre, for the HUD arrow and the compass. */
export function nextRing(rings, nextIndex) {
  return rings[nextIndex] ?? null;
}
