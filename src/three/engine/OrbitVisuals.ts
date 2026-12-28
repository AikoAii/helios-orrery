import * as THREE from 'three';
import { computeHabitableZoneAU } from '../../simulation/orbitalMath';
import type {
  AsteroidBeltConfig,
  HabitableZoneMode,
  StarSystemDefinition,
} from '../../types/orrery';
import { createHabitableZoneMaterial } from '../shaders';
import { createOrreryCompassTexture } from '../textures';
import { TWO_PI, type TrackDisposable } from './types';

// Scratch transforms for zero-GC instanced asteroid belt generation
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyEuler = new THREE.Euler();
const _dummyScale = new THREE.Vector3();
const _dummyColor = new THREE.Color();

/** Builds a radial-UV annulus geometry so ring textures map 0 (inner) -> 1 (outer) cleanly. */
export function createRadialRingGeometry(
  innerRadius: number,
  outerRadius: number,
  segments = 96,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * TWO_PI;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const uCoord = i / segments;

    positions.push(cos * innerRadius, 0, sin * innerRadius);
    uvs.push(0, uCoord);

    positions.push(cos * outerRadius, 0, sin * outerRadius);
    uvs.push(1, uCoord);
  }

  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a radial-UV geometry for the habitable zone shader where vUv.y goes 0 (inner) -> 1 (outer). */
export function createHabitableZoneGeometry(
  innerRadius: number,
  outerRadius: number,
  segments = 128,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * TWO_PI;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const u = i / segments;

    positions.push(cos * innerRadius, 0, sin * innerRadius);
    uvs.push(u, 0);

    positions.push(cos * outerRadius, 0, sin * outerRadius);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Updates an existing habitable zone annulus geometry's radii in-place with zero allocations. */
export function updateHabitableZoneGeometry(
  geo: THREE.BufferGeometry,
  innerRadius: number,
  outerRadius: number,
): void {
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!posAttr) return;
  const vertexCount = posAttr.count;
  const segments = Math.max(1, Math.floor(vertexCount / 2) - 1);
  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * TWO_PI;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const innerIdx = i * 2;
    const outerIdx = innerIdx + 1;
    posAttr.setXYZ(innerIdx, cos * innerRadius, 0, sin * innerRadius);
    posAttr.setXYZ(outerIdx, cos * outerRadius, 0, sin * outerRadius);
  }
  posAttr.needsUpdate = true;
  geo.computeBoundingSphere();
}

/** Populates the astrometric compass dial, brass bezel ring, and cardinal crosshairs. */
export function buildOrreryFrame(
  frameGroup: THREE.Group,
  system: StarSystemDefinition,
  maxAnisotropy: number,
  track: TrackDisposable,
): THREE.MeshStandardMaterial {
  const compassOuter = system.eclipticRadius;
  const compassInner = system.eclipticRadius - 7.8;
  const compassTex = createOrreryCompassTexture(maxAnisotropy);
  const compassGeo = track(new THREE.PlaneGeometry(compassOuter * 2.1, compassOuter * 2.1));
  const compassMat = track(
    new THREE.MeshBasicMaterial({
      map: compassTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const compassMesh = new THREE.Mesh(compassGeo, compassMat);
  compassMesh.rotation.x = -Math.PI / 2;
  compassMesh.position.y = -0.35;
  frameGroup.add(compassMesh);

  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#b89452',
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.25,
    }),
  );
  const outerRingGeo = track(new THREE.TorusGeometry(compassInner + 3.2, 0.22, 12, 128));
  const outerRingMesh = new THREE.Mesh(outerRingGeo, brassMat);
  outerRingMesh.rotation.x = Math.PI / 2;
  outerRingMesh.position.y = -0.38;
  frameGroup.add(outerRingMesh);

  const axisMat = track(
    new THREE.LineBasicMaterial({
      color: '#536885',
      transparent: true,
      opacity: 0.24,
    }),
  );
  for (const angleDeg of [0, 90]) {
    const rad = (angleDeg * Math.PI) / 180;
    const pts = [
      new THREE.Vector3(
        Math.cos(rad) * system.star.visualRadius * 1.8,
        -0.34,
        Math.sin(rad) * system.star.visualRadius * 1.8,
      ),
      new THREE.Vector3(
        Math.cos(rad) * (compassInner + 3.0),
        -0.34,
        Math.sin(rad) * (compassInner + 3.0),
      ),
    ];
    const lineGeo = track(new THREE.BufferGeometry().setFromPoints(pts));
    frameGroup.add(new THREE.Line(lineGeo, axisMat));
    const ptsOpp = [
      new THREE.Vector3(
        -Math.cos(rad) * system.star.visualRadius * 1.8,
        -0.34,
        -Math.sin(rad) * system.star.visualRadius * 1.8,
      ),
      new THREE.Vector3(
        -Math.cos(rad) * (compassInner + 3.0),
        -0.34,
        -Math.sin(rad) * (compassInner + 3.0),
      ),
    ];
    const lineGeoOpp = track(new THREE.BufferGeometry().setFromPoints(ptsOpp));
    frameGroup.add(new THREE.Line(lineGeoOpp, axisMat));
  }

  return brassMat;
}

export function buildHabitableZoneMesh(
  system: StarSystemDefinition,
  hzMode: HabitableZoneMode,
  visible: boolean,
  track: TrackDisposable,
): THREE.Mesh {
  const hzAU = computeHabitableZoneAU(
    system.star.luminositySolar,
    system.star.temperatureK,
    hzMode,
  );
  const hzInner = Math.max(system.star.visualRadius * 1.55, system.hzVisualMapper(hzAU.innerAU));
  const hzOuter = Math.max(hzInner + 2.5, system.hzVisualMapper(hzAU.outerAU));
  const hzGeo = track(createHabitableZoneGeometry(hzInner, hzOuter, 128));
  const hzMat = track(createHabitableZoneMaterial());
  const hzMesh = new THREE.Mesh(hzGeo, hzMat);
  hzMesh.position.y = -0.18;
  hzMesh.visible = visible;
  return hzMesh;
}

export function buildAsteroidBeltMesh(
  belt: AsteroidBeltConfig,
  track: TrackDisposable,
): THREE.InstancedMesh {
  const rockGeo = track(new THREE.DodecahedronGeometry(0.18, 0));
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      color: '#b8b0a3',
      roughness: 0.92,
      metalness: 0.05,
      envMapIntensity: 0.06,
    }),
  );
  const inst = new THREE.InstancedMesh(rockGeo, rockMat, belt.count);
  for (let i = 0; i < belt.count; i += 1) {
    const s1 = Math.sin(i * 19.31 + 3.1) * 43758.5453;
    const s2 = Math.sin(i * 47.17 + 8.7) * 24634.6345;
    const s3 = Math.sin(i * 93.71 + 1.9) * 19384.2912;
    const rRand = s1 - Math.floor(s1);
    const aRand = s2 - Math.floor(s2);
    const yRand = s3 - Math.floor(s3);

    const radius =
      belt.innerVisualRadius + rRand * (belt.outerVisualRadius - belt.innerVisualRadius);
    const angle = aRand * TWO_PI;
    const y = (yRand - 0.5) * belt.thickness;

    _dummyPos.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    _dummyEuler.set(rRand * Math.PI, aRand * Math.PI, yRand * Math.PI);
    _dummyQuat.setFromEuler(_dummyEuler);
    const scale = 0.45 + ((i * 37) % 100) / 80;
    _dummyScale.set(scale * (0.85 + rRand * 0.4), scale * 0.72, scale * (0.9 + yRand * 0.35));
    _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
    inst.setMatrixAt(i, _dummyMatrix);

    const tintLum = 0.65 + rRand * 0.35;
    _dummyColor.set(belt.color).multiplyScalar(tintLum);
    inst.setColorAt(i, _dummyColor);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}
