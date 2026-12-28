import * as THREE from 'three';
import { generateOrbitCurvePoints } from '../../simulation/orbitalMath';
import type { PlanetDefinition, StarSystemDefinition } from '../../types/orrery';
import type { QualityConfig } from '../qualityPresets';
import {
  createAtmosphereMaterial,
  createEarthNightLightsMaterial,
  createOrbitalWakeMaterial,
  createRingShadowMaterial,
  createStarSurfaceMaterial,
} from '../shaders';
import {
  getOrCreateCloudTexture,
  getOrCreateEarthNightLightsTexture,
  getOrCreatePlanetTextures,
  getOrCreateRingTexture,
  getOrCreateStarGlowTexture,
} from '../textures';
import { createRadialRingGeometry } from './OrbitVisuals';
import {
  normalizeAngleRad,
  TWO_PI,
  type MoonRuntime,
  type PlanetRuntime,
  type TrackDisposable,
} from './types';

export interface HostStarBuildResult {
  starGroup: THREE.Group;
  starMaterial: THREE.ShaderMaterial;
  hitMesh: THREE.Mesh;
}

export function buildHostStar(
  system: StarSystemDefinition,
  qualityConfig: QualityConfig,
  brassMat: THREE.MeshStandardMaterial,
  hasBloom: boolean,
  track: TrackDisposable,
): HostStarBuildResult {
  const isRedDwarf = system.star.spectralClass.trim().startsWith('M');
  const bloomBoost = hasBloom ? 1.24 : 1.0;

  const starGroup = new THREE.Group();
  const starSegs = Math.max(32, qualityConfig.sphereSegments);
  const starGeo = track(
    new THREE.SphereGeometry(system.star.visualRadius, starSegs, Math.round(starSegs * 0.75)),
  );
  const starMaterial = track(
    createStarSurfaceMaterial(system.star.color, system.star.coronaColor, isRedDwarf, bloomBoost),
  );
  const starMesh = new THREE.Mesh(starGeo, starMaterial);
  starMesh.userData = { bodyId: system.star.id };
  starGroup.add(starMesh);

  const starAtmoGeo = track(new THREE.SphereGeometry(system.star.visualRadius * 1.12, 32, 24));
  const starAtmoMat = track(
    createAtmosphereMaterial(system.star.coronaColor, isRedDwarf ? 0.92 : 0.85),
  );
  starGroup.add(new THREE.Mesh(starAtmoGeo, starAtmoMat));

  const glowTex = getOrCreateStarGlowTexture(system.star.coronaColor);
  const glowMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#ffffff',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: hasBloom ? 0.72 : 0.88,
    }),
  );
  const glowSprite = new THREE.Sprite(glowMat);
  const glowSize = system.star.visualRadius * 4.8;
  glowSprite.scale.set(glowSize, glowSize, 1);
  starGroup.add(glowSprite);

  const collarGeo = track(new THREE.TorusGeometry(system.star.visualRadius * 1.38, 0.08, 10, 64));
  const collarMesh = new THREE.Mesh(collarGeo, brassMat);
  collarMesh.rotation.x = Math.PI / 2;
  starGroup.add(collarMesh);

  return { starGroup, starMaterial, hitMesh: starMesh };
}

export interface BuildPlanetParams {
  def: PlanetDefinition;
  qualityConfig: QualityConfig;
  maxAnisotropy: number;
  showOrbits: boolean;
  track: TrackDisposable;
}

export function buildPlanet(params: BuildPlanetParams): PlanetRuntime {
  const { def, qualityConfig, maxAnisotropy, showOrbits, track } = params;
  const texRes = qualityConfig.textureSize;
  const orbitSegs = qualityConfig.orbitSegments;
  const sphereSegs = qualityConfig.sphereSegments;

  // 1. Orbit LineLoop with exact true-anomaly angle attribute (zero extra draw calls for wake)
  const rawPts = generateOrbitCurvePoints(def.orbit, orbitSegs);
  const loopCount = orbitSegs;
  const positions = new Float32Array(loopCount * 3);
  const angles = new Float32Array(loopCount);
  const e = Math.max(0, Math.min(0.98, def.orbit.eccentricity));
  const sqrtOneMinusE2 = Math.sqrt(1 - e * e);

  for (let s = 0; s < loopCount; s += 1) {
    const [x, y, z] = rawPts[s];
    positions[s * 3] = x;
    positions[s * 3 + 1] = y;
    positions[s * 3 + 2] = z;

    const E = (s / loopCount) * TWO_PI;
    angles[s] = normalizeAngleRad(Math.atan2(sqrtOneMinusE2 * Math.sin(E), Math.cos(E) - e));
  }

  const orbitGeo = track(new THREE.BufferGeometry());
  orbitGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  orbitGeo.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));

  const orbitWakeMaterial = track(
    createOrbitalWakeMaterial(def.orbitColor, def.habitability === 'habitable' ? 0.52 : 0.3),
  );
  const orbitLine = new THREE.LineLoop(orbitGeo, orbitWakeMaterial);
  orbitLine.visible = showOrbits;

  // 2. Root & axial tilt frame
  const rootGroup = new THREE.Group();
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = THREE.MathUtils.degToRad(def.axialTiltDeg);
  rootGroup.add(tiltGroup);

  // 3. Cached procedural PBR textures (owned by textures.ts cache)
  const { map, bumpMap } = getOrCreatePlanetTextures(def, texRes, maxAnisotropy);

  const surfaceGeo = track(
    new THREE.SphereGeometry(def.visualRadius, sphereSegs, Math.round(sphereSegs * 0.7)),
  );
  const isGas =
    def.kind === 'gas-giant' || def.kind === 'ice-giant' || def.kind === 'sub-neptune';
  const surfaceMat = track(
    new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: isGas ? 0.01 : 0.06,
      roughness: isGas ? 0.88 : def.kind === 'ocean' ? 0.58 : 0.84,
      metalness: 0.02,
      envMapIntensity: 0.04,
    }),
  );
  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  tiltGroup.add(surfaceMesh);

  // 4. Optional Earth procedural night city lights (terminator-masked additive layer)
  let nightLightsMat: THREE.ShaderMaterial | undefined;
  if (def.id === 'earth') {
    const nightTex = getOrCreateEarthNightLightsTexture(texRes, maxAnisotropy);
    const nightGeo = track(
      new THREE.SphereGeometry(def.visualRadius * 1.005, sphereSegs, Math.round(sphereSegs * 0.7)),
    );
    nightLightsMat = track(createEarthNightLightsMaterial(nightTex));
    const nightMesh = new THREE.Mesh(nightGeo, nightLightsMat);
    nightMesh.renderOrder = 1;
    // Attached to surfaceMesh so city lights stay locked to continents during axial rotation
    surfaceMesh.add(nightMesh);
  }

  // 5. Optional cloud layer
  let cloudMesh: THREE.Mesh | undefined;
  if (def.palette.clouds) {
    const cloudTex = getOrCreateCloudTexture(def.id, texRes);
    const cloudGeo = track(
      new THREE.SphereGeometry(
        def.visualRadius * 1.028,
        Math.max(24, Math.round(sphereSegs * 0.8)),
        Math.max(18, Math.round(sphereSegs * 0.55)),
      ),
    );
    const cloudMat = track(
      new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: def.id === 'venus' ? 0.65 : 0.55,
        roughness: 0.92,
        envMapIntensity: 0.03,
        depthWrite: false,
      }),
    );
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    tiltGroup.add(cloudMesh);
  }

  // 6. Optional Fresnel atmospheric rim shell
  if (def.atmosphereIntensity > 0 && def.palette.atmosphere) {
    const atmoGeo = track(
      new THREE.SphereGeometry(
        def.visualRadius * 1.09,
        Math.max(24, Math.round(sphereSegs * 0.8)),
        Math.max(18, Math.round(sphereSegs * 0.55)),
      ),
    );
    const atmoMat = track(
      createAtmosphereMaterial(def.palette.atmosphere, def.atmosphereIntensity),
    );
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    atmoMesh.renderOrder = 2;
    tiltGroup.add(atmoMesh);
  }

  // 7. Optional planetary rings with analytic ray-sphere shadow occlusion
  let ringShadowMat: THREE.ShaderMaterial | undefined;
  if (def.rings) {
    const ringTex = getOrCreateRingTexture(def.id, def.rings, texRes, maxAnisotropy);
    const ringSegs = qualityConfig.sphereSegments >= 64 ? 160 : 108;
    const ringGeo = track(
      createRadialRingGeometry(
        def.visualRadius * def.rings.innerScale,
        def.visualRadius * def.rings.outerScale,
        ringSegs,
      ),
    );
    ringShadowMat = track(createRingShadowMaterial(ringTex, def.visualRadius, 0.95));
    const ringMesh = new THREE.Mesh(ringGeo, ringShadowMat);
    ringMesh.renderOrder = 3;
    tiltGroup.add(ringMesh);
  }

  // 8. Hover reticle ring — kept hidden when idle to avoid extra draw calls in Overview
  const selGeo = track(
    new THREE.RingGeometry(def.visualRadius * 1.32, def.visualRadius * 1.37, 64),
  );
  const selMat = track(
    new THREE.MeshBasicMaterial({
      color: '#e6c373',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const selectionRing = new THREE.Mesh(selGeo, selMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = -def.visualRadius * 0.9;
  selectionRing.visible = false;
  rootGroup.add(selectionRing);

  // 9. Invisible slightly padded hit sphere for forgiving raycasting
  const hitGeo = track(
    new THREE.SphereGeometry(Math.max(def.visualRadius * 1.65, 1.8), 16, 12),
  );
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.userData = { bodyId: def.id };
  rootGroup.add(hitMesh);

  // 10. Moons — orbit lines start hidden in Overview and fade in on parent focus
  const moons: MoonRuntime[] = [];
  for (const mDef of def.moons) {
    const mGroup = new THREE.Group();
    const mOrbitPts: THREE.Vector3[] = [];
    const segs = 64;
    const incRad = THREE.MathUtils.degToRad(mDef.inclinationDeg);
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * TWO_PI;
      const mx = Math.cos(a) * mDef.visualDistance;
      const mz = Math.sin(a) * mDef.visualDistance;
      const my = mz * Math.sin(incRad);
      mOrbitPts.push(new THREE.Vector3(mx, my, mz * Math.cos(incRad)));
    }
    const mLineGeo = track(new THREE.BufferGeometry().setFromPoints(mOrbitPts));
    const mLineMat = track(
      new THREE.LineBasicMaterial({
        color: '#8ca1bd',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );
    const mOrbitLine = new THREE.LineLoop(mLineGeo, mLineMat);
    mOrbitLine.visible = false;
    mGroup.add(mOrbitLine);

    const moonSegs = qualityConfig.sphereSegments >= 64 ? 28 : 18;
    const mGeo = track(new THREE.SphereGeometry(mDef.radius, moonSegs, Math.round(moonSegs * 0.75)));
    const mMat = track(
      new THREE.MeshStandardMaterial({
        color: mDef.color,
        roughness: 0.88,
        metalness: 0.04,
        envMapIntensity: 0.04,
      }),
    );
    const mMesh = new THREE.Mesh(mGeo, mMat);
    mGroup.add(mMesh);
    rootGroup.add(mGroup);
    moons.push({
      def: mDef,
      group: mGroup,
      mesh: mMesh,
      orbitLine: mOrbitLine,
      orbitMat: mLineMat,
      orbitOpacity: 0,
    });
  }

  return {
    def,
    rootGroup,
    tiltGroup,
    surfaceMesh,
    cloudMesh,
    nightLightsMat,
    ringShadowMat,
    hitMesh,
    orbitLine,
    orbitWakeMaterial,
    selectionRing,
    moons,
    worldPos: new THREE.Vector3(),
    prevWorldPos: new THREE.Vector3(),
    lastDistanceAU: def.orbit.semiMajorAxisAU,
    lastVelocityKmS: 0,
    lastTrueAnomalyRad: 0,
    lastPhase: 0,
  };
}
