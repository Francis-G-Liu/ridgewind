// Ridgewind — the valley: a procedural heightmap, a flattened airfield
// with a marked runway, a lake, scattered pines and drifting clouds.
// Everything is built from code at load time; no image or model files.

import * as THREE from 'three';
import { WORLD, RUNWAY, COLORS } from './config.js';
import { fbm, seededPick } from './noise.js';

const SEED = 20261126;

/** Distance from (x, z) to the runway centreline, in metres. */
function runwayDistance(x, z) {
  const along = Math.abs(z - RUNWAY.z);
  const across = Math.abs(x - RUNWAY.x);
  return { along, across };
}

/** Ground height at world (x, z): hills, a flat airfield, a valley floor. */
export function groundHeight(x, z) {
  // Airfield apron: dead flat over the whole strip plus a 60 m margin,
  // easing back to the hills beyond it — the runway never pokes through.
  const u = Math.max(
    Math.abs(z - RUNWAY.z) / (RUNWAY.length / 2 + 60),
    Math.abs(x - RUNWAY.x) / (RUNWAY.width / 2 + 60),
  );
  const apron = u <= 1 ? 1 : u >= 2 ? 0 : 1 - smooth01(u - 1);
  let h = WORLD.baseHeight + (fbm(x, z, SEED) * 0.5 + 0.5) * WORLD.maxHill;
  // Carve the valley the rings thread through: lower ground near the
  // course line so the flight path stays readable from the air.
  const valley = valleyDepth(x, z);
  h -= valley * 26;
  // Blend toward the flat airfield height inside the apron.
  return h * (1 - apron) + WORLD.runwayHeight * apron;
}

function smooth01(t) {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

// The valley follows a lazy S down the map; rings hang above it.
function valleyDepth(x, z) {
  const centre = 260 * Math.sin(z * 0.0011) + 120 * Math.sin(z * 0.0027 + 1.3);
  const d = Math.abs(x - centre);
  return Math.max(0, 1 - d / 420);
}

function heightColor(h, slope) {
  const c = new THREE.Color();
  if (h < WORLD.waterLevel + 1.2) c.setHex(COLORS.sand);
  else if (h < 34) c.setHex(COLORS.grassLow).lerp(new THREE.Color(COLORS.grassHigh), (h - 6) / 28);
  else if (h < 62) c.setHex(COLORS.grassHigh).lerp(new THREE.Color(COLORS.rock), (h - 34) / 28);
  else if (h < 78) c.setHex(COLORS.rock);
  else c.setHex(COLORS.rock).lerp(new THREE.Color(COLORS.snow), Math.min(1, (h - 78) / 10));
  if (slope > 0.55) c.lerp(new THREE.Color(COLORS.rock), Math.min(1, (slope - 0.55) * 2));
  // Slight variation so the ground does not read as flat paint.
  const v = 0.94 + 0.06 * ((Math.sin(h * 12.9898) * 43758.5453) % 1 + 1) % 1;
  c.multiplyScalar(v);
  return c;
}

/** Build the terrain mesh with per-vertex colours. */
function buildTerrainMesh() {
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, WORLD.segments, WORLD.segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = groundHeight(x, z);
    pos.setY(i, h);
    // Slope from neighbours, for rock on steep faces.
    const e = 6;
    const sx = (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e);
    const sz = (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e);
    const slope = Math.hypot(sx, sz);
    tmp.copy(heightColor(h, slope));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'terrain';
  return mesh;
}

/** The runway: dark strip, centre dashes, threshold bars and numbers. */
function buildRunway() {
  const group = new THREE.Group();
  group.name = 'runway';
  const y = WORLD.runwayHeight + 0.15;
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY.width, RUNWAY.length),
    new THREE.MeshLambertMaterial({ color: COLORS.runway }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(RUNWAY.x, y, RUNWAY.z);
  group.add(strip);
  // Centre dashes.
  const dashMat = new THREE.MeshBasicMaterial({ color: COLORS.runwayMark });
  for (let z = -RUNWAY.length / 2 + 24; z < RUNWAY.length / 2 - 12; z += 36) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 14), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, y + 0.05, RUNWAY.z + z);
    group.add(dash);
  }
  // Threshold bars at both ends.
  for (const end of [-1, 1]) {
    for (let k = -2; k <= 2; k++) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(3, 10), dashMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(RUNWAY.x + k * 4.4, y + 0.05, RUNWAY.z + end * (RUNWAY.length / 2 - 12));
      group.add(bar);
    }
  }
  // Edge lights: small amber posts along both sides.
  const lightGeo = new THREE.SphereGeometry(0.55, 6, 6);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffc861 });
  for (let z = -RUNWAY.length / 2; z <= RUNWAY.length / 2; z += 30) {
    for (const side of [-1, 1]) {
      const light = new THREE.Mesh(lightGeo, lightMat);
      light.position.set(RUNWAY.x + side * (RUNWAY.width / 2 + 2), y + 0.6, RUNWAY.z + z);
      group.add(light);
    }
  }
  return group;
}

/** A still lake in the low ground east of the field, with a sandy shore. */
function buildLake() {
  const group = new THREE.Group();
  group.name = 'lake';
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(150, 40),
    new THREE.MeshLambertMaterial({ color: COLORS.water, transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(620, WORLD.waterLevel, 420);
  group.add(water);
  return group;
}

/** Low-poly pines scattered on the hillsides, clear of runway and rings. */
function buildTrees(scene) {
  const trunkGeo = new THREE.CylinderGeometry(0.7, 1.1, 5, 5);
  const topGeo = new THREE.ConeGeometry(4.2, 13, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: COLORS.treeTrunk });
  const topMat = new THREE.MeshLambertMaterial({ color: COLORS.treeTop });
  const count = 170;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const tops = new THREE.InstancedMesh(topGeo, topMat, count);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let tries = 0;
  while (placed < count && tries < 3000) {
    tries++;
    const x = seededPick(tries, 11, -1100, 1100);
    const z = seededPick(tries, 23, -1100, 1100);
    const h = groundHeight(x, z);
    if (h < 8 || h > 58) continue;
    const { along, across } = runwayDistance(x, z);
    if (along < RUNWAY.length * 0.7 && across < 110) continue; // keep the field clear
    const s = 0.8 + seededPick(tries, 37, 0, 0.9);
    dummy.position.set(x, h + 2.2 * s, z);
    dummy.scale.setScalar(s);
    dummy.rotation.y = seededPick(tries, 41, 0, Math.PI * 2);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = h + (5 + 6.5) * s;
    dummy.updateMatrix();
    tops.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  trunks.count = placed;
  tops.count = placed;
  scene.add(trunks);
  scene.add(tops);
}

/** Soft white clouds drifting slowly above the valley. */
function buildClouds(scene) {
  const clouds = [];
  const mat = new THREE.MeshLambertMaterial({ color: COLORS.cloud, transparent: true, opacity: 0.88 });
  for (let i = 0; i < 22; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(seededPick(i, 51, 0, 3));
    for (let p = 0; p < puffs; p++) {
      const r = seededPick(i * 7 + p, 53, 9, 18);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
      puff.position.set(seededPick(i * 7 + p, 59, -16, 16), seededPick(i * 7 + p, 61, -3, 3), seededPick(i * 7 + p, 67, -8, 8));
      puff.scale.y = 0.55;
      cloud.add(puff);
    }
    cloud.position.set(
      seededPick(i, 71, -1100, 1100),
      seededPick(i, 73, 150, 260),
      seededPick(i, 79, -1100, 1100),
    );
    cloud.userData.speed = seededPick(i, 83, 1.2, 3.2);
    scene.add(cloud);
    clouds.push(cloud);
  }
  return clouds;
}

/** Assemble the whole world: sky, lights, terrain, runway, lake, trees, clouds. */
export function buildWorld(scene) {
  scene.background = new THREE.Color(COLORS.sky);
  scene.fog = new THREE.Fog(COLORS.fog, 500, 2100);

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5d7a4a, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(COLORS.sun, 1.9);
  sun.position.set(500, 800, 300);
  scene.add(sun);

  scene.add(buildTerrainMesh());
  scene.add(buildRunway());
  scene.add(buildLake());
  buildTrees(scene);
  const clouds = buildClouds(scene);
  return { clouds };
}

/** Drift the clouds; wrap them around the map edges. */
export function updateClouds(clouds, dt) {
  for (const cloud of clouds) {
    cloud.position.x += cloud.userData.speed * dt;
    if (cloud.position.x > 1200) cloud.position.x = -1200;
  }
}
