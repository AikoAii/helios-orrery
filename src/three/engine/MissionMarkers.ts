import * as THREE from 'three';
import { resolveMissionPhase } from '../../simulation/missionTimeline';
import type { MissionPhase } from '../../types/orrery';
import type { PlanetRuntime, TrackDisposable } from './types';

type SpacecraftKind =
  | 'iss'
  | 'jwst'
  | 'juno'
  | 'voyager'
  | 'cassini'
  | 'telescope'
  | 'mercury-orbiter'
  | 'orbiter';

interface VariantNode {
  kind: SpacecraftKind;
  group: THREE.Group;
  beaconMaterial: THREE.MeshBasicMaterial;
}

interface MissionMarkerSlot {
  planetId: string;
  missionIds: string[];
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  variants: Map<SpacecraftKind, VariantNode>;
  activeMissionId: string | null;
  worldPos: THREE.Vector3;
  prevWorldPos: THREE.Vector3;
  hasPrevPos: boolean;
  orbitOffset: number;
  baseYOffset: number;
  baseScale: number;
  phaseSeed: number;
}

const PHASE_COLORS: Record<MissionPhase, string> = {
  'pre-launch': '#475569',
  launch: '#f59e0b',
  cruise: '#fbbf24',
  flyby: '#fb923c',
  orbit: '#34d399',
  surface: '#10b981',
  extended: '#38bdf8',
  completed: '#64748b',
};

const PHASE_PRIORITY: Record<MissionPhase, number> = {
  surface: 6,
  orbit: 5,
  flyby: 4,
  cruise: 3,
  launch: 2,
  extended: 1,
  completed: 0,
  'pre-launch': -1,
};

/** Maps mission IDs to procedural spacecraft silhouettes. Ground observatories return null. */
function resolveSpacecraftKind(missionId: string): SpacecraftKind | null {
  switch (missionId) {
    case 'vlt-espresso':
      return null;
    case 'iss':
      return 'iss';
    case 'jwst':
      return 'jwst';
    case 'juno':
      return 'juno';
    case 'voyager2':
      return 'voyager';
    case 'cassini':
      return 'cassini';
    case 'hubble':
    case 'kepler':
    case 'tess':
    case 'cheops':
    case 'spitzer':
      return 'telescope';
    case 'messenger':
    case 'bepicolombo':
      return 'mercury-orbiter';
    default:
      return 'orbiter';
  }
}

interface SharedCraftAssets {
  whiteMat: THREE.MeshStandardMaterial;
  silverMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  solarBlueMat: THREE.MeshStandardMaterial;
  solarGoldMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
  shieldPurpleMat: THREE.MeshStandardMaterial;
  beaconGeo: THREE.SphereGeometry;
  dishGeo: THREE.LatheGeometry;
  hexBusGeo: THREE.CylinderGeometry;
  cylSmallGeo: THREE.CylinderGeometry;
  panelGeo: THREE.BoxGeometry;
  boxGeo: THREE.BoxGeometry;
  boomGeo: THREE.CylinderGeometry;
}

function createSharedAssets(track: TrackDisposable): SharedCraftAssets {
  // Subtle emissive lift keeps silhouettes readable on planet night sides without neon glow
  const whiteMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e6ebf2',
      emissive: '#334155',
      emissiveIntensity: 0.25,
      metalness: 0.25,
      roughness: 0.38,
    }),
  );
  const silverMat = track(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: '#1e293b',
      emissiveIntensity: 0.22,
      metalness: 0.72,
      roughness: 0.28,
    }),
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: '#e2b54c',
      emissive: '#593d08',
      emissiveIntensity: 0.32,
      metalness: 0.85,
      roughness: 0.24,
    }),
  );
  const solarBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e4b8f',
      emissive: '#0c234a',
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.22,
    }),
  );
  const solarGoldMat = track(
    new THREE.MeshStandardMaterial({
      color: '#c98838',
      emissive: '#472a09',
      emissiveIntensity: 0.38,
      metalness: 0.75,
      roughness: 0.26,
    }),
  );
  const darkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#334155',
      emissive: '#0f172a',
      emissiveIntensity: 0.2,
      metalness: 0.55,
      roughness: 0.5,
    }),
  );
  const shieldPurpleMat = track(
    new THREE.MeshStandardMaterial({
      color: '#9e97b8',
      emissive: '#292242',
      emissiveIntensity: 0.3,
      metalness: 0.78,
      roughness: 0.22,
      side: THREE.DoubleSide,
    }),
  );

  // Parabolic high-gain dish profile
  const dishPoints = [
    new THREE.Vector2(0.0, -0.02),
    new THREE.Vector2(0.09, -0.015),
    new THREE.Vector2(0.18, 0.02),
    new THREE.Vector2(0.24, 0.08),
  ];
  const dishGeo = track(new THREE.LatheGeometry(dishPoints, 14));
  const hexBusGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 6));
  const cylSmallGeo = track(new THREE.CylinderGeometry(0.09, 0.09, 0.46, 10));
  const panelGeo = track(new THREE.BoxGeometry(0.44, 0.02, 0.16));
  const boxGeo = track(new THREE.BoxGeometry(0.22, 0.16, 0.22));
  const boomGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.58, 5));
  const beaconGeo = track(new THREE.SphereGeometry(0.048, 8, 6));

  return {
    whiteMat,
    silverMat,
    goldMat,
    solarBlueMat,
    solarGoldMat,
    darkMat,
    shieldPurpleMat,
    beaconGeo,
    dishGeo,
    hexBusGeo,
    cylSmallGeo,
    panelGeo,
    boxGeo,
    boomGeo,
  };
}

function buildSpacecraftMesh(
  kind: SpacecraftKind,
  assets: SharedCraftAssets,
  track: TrackDisposable,
): VariantNode {
  const group = new THREE.Group();
  const beaconMaterial = track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.95,
    }),
  );
  const beacon = new THREE.Mesh(assets.beaconGeo, beaconMaterial);

  switch (kind) {
    case 'iss': {
      // Main truss beam
      const truss = new THREE.Mesh(assets.boomGeo, assets.silverMat);
      truss.rotation.z = Math.PI / 2;
      truss.scale.set(1.3, 1.9, 1.3);
      group.add(truss);

      // Pressurized central habitat spine
      const spine = new THREE.Mesh(assets.cylSmallGeo, assets.whiteMat);
      spine.rotation.x = Math.PI / 2;
      spine.scale.set(0.75, 1.15, 0.75);
      group.add(spine);

      // Cross module (Columbus / Kibo)
      const cross = new THREE.Mesh(assets.cylSmallGeo, assets.whiteMat);
      cross.rotation.z = Math.PI / 2;
      cross.scale.set(0.55, 0.55, 0.55);
      cross.position.set(0, 0, 0.08);
      group.add(cross);

      // 4 pairs of signature golden solar wing arrays
      for (const xPos of [-0.46, -0.32, 0.32, 0.46]) {
        for (const zDir of [-1, 1]) {
          const wing = new THREE.Mesh(assets.panelGeo, assets.solarGoldMat);
          wing.rotation.y = Math.PI / 2;
          wing.scale.set(0.76, 1.0, 0.55);
          wing.position.set(xPos, 0, zDir * 0.24);
          group.add(wing);
        }
      }
      beacon.position.set(0, 0.14, 0);
      break;
    }

    case 'jwst': {
      // Iconic diamond kite sunshield (double-layered feel)
      const shieldLower = new THREE.Mesh(assets.boxGeo, assets.shieldPurpleMat);
      shieldLower.scale.set(2.45, 0.12, 1.55);
      shieldLower.rotation.y = Math.PI / 4;
      group.add(shieldLower);

      const shieldUpper = new THREE.Mesh(assets.boxGeo, assets.silverMat);
      shieldUpper.scale.set(2.2, 0.1, 1.38);
      shieldUpper.rotation.y = Math.PI / 4;
      shieldUpper.position.y = 0.03;
      group.add(shieldUpper);

      // Golden hexagonal primary mirror
      const mirror = new THREE.Mesh(assets.hexBusGeo, assets.goldMat);
      mirror.scale.set(1.4, 0.2, 1.4);
      mirror.rotation.x = Math.PI / 2;
      mirror.position.set(0, 0.26, -0.05);
      group.add(mirror);

      // Dark backing frame behind mirror
      const backplane = new THREE.Mesh(assets.hexBusGeo, assets.darkMat);
      backplane.scale.set(1.46, 0.16, 1.46);
      backplane.rotation.x = Math.PI / 2;
      backplane.position.set(0, 0.26, -0.08);
      group.add(backplane);

      // Secondary mirror tripod boom
      const secondaryBoom = new THREE.Mesh(assets.boomGeo, assets.darkMat);
      secondaryBoom.scale.set(0.8, 0.58, 0.8);
      secondaryBoom.rotation.x = Math.PI / 2 - 0.15;
      secondaryBoom.position.set(0, 0.26, 0.12);
      group.add(secondaryBoom);

      const secondary = new THREE.Mesh(assets.hexBusGeo, assets.goldMat);
      secondary.scale.set(0.28, 0.15, 0.28);
      secondary.rotation.x = Math.PI / 2;
      secondary.position.set(0, 0.29, 0.28);
      group.add(secondary);

      beacon.position.set(0, 0.45, -0.08);
      break;
    }

    case 'juno': {
      // Hexagonal armored bus
      const bus = new THREE.Mesh(assets.hexBusGeo, assets.goldMat);
      bus.scale.set(1.05, 0.8, 1.05);
      group.add(bus);

      // Top white high-gain antenna dish
      const dish = new THREE.Mesh(assets.dishGeo, assets.whiteMat);
      dish.scale.set(0.82, 0.82, 0.82);
      dish.position.set(0, 0.1, 0);
      group.add(dish);

      // Iconic 3-blade pinwheel solar wings spaced 120 deg apart
      for (let i = 0; i < 3; i += 1) {
        const arm = new THREE.Group();
        arm.rotation.y = (i * Math.PI * 2) / 3;
        const wing = new THREE.Mesh(assets.panelGeo, assets.solarBlueMat);
        wing.scale.set(1.38, 1.0, 0.96);
        wing.position.set(0.42, 0, 0);
        arm.add(wing);

        const frame = new THREE.Mesh(assets.panelGeo, assets.silverMat);
        frame.scale.set(1.4, 0.5, 1.02);
        frame.position.set(0.42, -0.012, 0);
        arm.add(frame);

        group.add(arm);
      }
      beacon.position.set(0, 0.24, 0);
      break;
    }

    case 'voyager': {
      // Signature large white parabolic high-gain dish
      const dish = new THREE.Mesh(assets.dishGeo, assets.whiteMat);
      dish.scale.set(1.35, 1.35, 1.35);
      dish.rotation.x = Math.PI / 2;
      dish.position.set(0, 0.05, 0.05);
      group.add(dish);

      // Decagonal instrument bus behind dish
      const bus = new THREE.Mesh(assets.hexBusGeo, assets.darkMat);
      bus.rotation.x = Math.PI / 2;
      bus.scale.set(1.1, 0.72, 1.1);
      bus.position.set(0, 0.05, -0.08);
      group.add(bus);

      // Gold Voyager record plaque hint
      const record = new THREE.Mesh(assets.hexBusGeo, assets.goldMat);
      record.rotation.z = Math.PI / 2;
      record.scale.set(0.42, 0.1, 0.42);
      record.position.set(0.16, 0.05, -0.08);
      group.add(record);

      // RTG power boom (left)
      const rtg = new THREE.Mesh(assets.boomGeo, assets.darkMat);
      rtg.rotation.z = Math.PI / 2 + 0.35;
      rtg.scale.set(2.1, 0.7, 2.1);
      rtg.position.set(-0.28, -0.06, -0.1);
      group.add(rtg);

      // Long magnetometer boom (right/up)
      const magBoom = new THREE.Mesh(assets.boomGeo, assets.silverMat);
      magBoom.rotation.z = -Math.PI / 3;
      magBoom.scale.set(0.75, 1.25, 0.75);
      magBoom.position.set(0.32, 0.24, -0.12);
      group.add(magBoom);

      beacon.position.set(0, 0.2, 0.16);
      break;
    }

    case 'cassini': {
      // Tall cylindrical gold-foil body
      const body = new THREE.Mesh(assets.cylSmallGeo, assets.goldMat);
      body.scale.set(1.3, 0.85, 1.3);
      group.add(body);

      // Large white high-gain dish atop stack
      const dish = new THREE.Mesh(assets.dishGeo, assets.whiteMat);
      dish.scale.set(1.25, 1.25, 1.25);
      dish.position.set(0, 0.2, 0);
      group.add(dish);

      // Huygens saucer probe mounted on the side
      const huygens = new THREE.Mesh(assets.dishGeo, assets.goldMat);
      huygens.rotation.z = -Math.PI / 2;
      huygens.scale.set(0.72, 0.9, 0.72);
      huygens.position.set(0.15, -0.02, 0);
      group.add(huygens);

      // Magnetometer boom
      const boom = new THREE.Mesh(assets.boomGeo, assets.silverMat);
      boom.rotation.z = Math.PI / 2 + 0.15;
      boom.scale.set(0.85, 1.15, 0.85);
      boom.position.set(-0.36, -0.06, 0);
      group.add(boom);

      beacon.position.set(0, 0.36, 0);
      break;
    }

    case 'telescope': {
      // Silver/white cylindrical optical tube (Hubble / Kepler / TESS / CHEOPS style)
      const tube = new THREE.Mesh(assets.cylSmallGeo, assets.silverMat);
      tube.rotation.x = Math.PI / 2;
      tube.scale.set(1.25, 1.1, 1.25);
      group.add(tube);

      // White aft shroud
      const aft = new THREE.Mesh(assets.cylSmallGeo, assets.whiteMat);
      aft.rotation.x = Math.PI / 2;
      aft.scale.set(1.42, 0.45, 1.42);
      aft.position.set(0, 0, -0.18);
      group.add(aft);

      // Aperture door cap tilted slightly open
      const door = new THREE.Mesh(assets.boxGeo, assets.whiteMat);
      door.scale.set(0.82, 0.12, 0.82);
      door.rotation.x = -0.65;
      door.position.set(0, 0.12, 0.28);
      group.add(door);

      // Twin solar wings
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(assets.panelGeo, assets.solarBlueMat);
        wing.scale.set(1.05, 1.0, 1.12);
        wing.position.set(side * 0.34, 0, -0.04);
        group.add(wing);
      }

      beacon.position.set(0, 0.22, -0.12);
      break;
    }

    case 'mercury-orbiter': {
      // Gold/white bus behind protective white ceramic sunshield
      const bus = new THREE.Mesh(assets.boxGeo, assets.goldMat);
      bus.scale.set(1.05, 0.9, 1.0);
      group.add(bus);

      const shield = new THREE.Mesh(assets.boxGeo, assets.whiteMat);
      shield.scale.set(1.75, 1.35, 0.16);
      shield.position.set(0, 0.02, 0.16);
      group.add(shield);

      const dish = new THREE.Mesh(assets.dishGeo, assets.whiteMat);
      dish.scale.set(0.68, 0.68, 0.68);
      dish.rotation.x = -Math.PI / 2;
      dish.position.set(0, 0.02, -0.14);
      group.add(dish);

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(assets.panelGeo, assets.solarBlueMat);
        wing.scale.set(0.95, 1.0, 0.82);
        wing.position.set(side * 0.34, 0, -0.02);
        group.add(wing);
      }
      beacon.position.set(0, 0.2, 0);
      break;
    }

    case 'orbiter':
    default: {
      // Classic planetary orbiter: gold-foil bus + parabolic dish + twin blue solar arrays
      const bus = new THREE.Mesh(assets.boxGeo, assets.goldMat);
      bus.scale.set(1.0, 0.9, 1.0);
      group.add(bus);

      const dish = new THREE.Mesh(assets.dishGeo, assets.whiteMat);
      dish.scale.set(0.85, 0.85, 0.85);
      dish.position.set(0, 0.1, 0);
      group.add(dish);

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(assets.panelGeo, assets.solarBlueMat);
        wing.scale.set(1.02, 1.0, 1.0);
        wing.position.set(side * 0.34, 0, 0);
        group.add(wing);

        const strut = new THREE.Mesh(assets.boomGeo, assets.silverMat);
        strut.rotation.z = Math.PI / 2;
        strut.scale.set(0.9, 0.25, 0.9);
        strut.position.set(side * 0.14, 0, 0);
        group.add(strut);
      }
      beacon.position.set(0, 0.24, 0);
      break;
    }
  }

  group.add(beacon);
  group.visible = false;
  return { kind, group, beaconMaterial };
}

/**
 * Procedural miniature spacecraft fleet tied to the mission phase solver.
 * Builds recognizable spacecraft silhouettes (ISS, JWST, Juno, Voyager, Cassini,
 * space telescopes, and planetary orbiters) using shared geometries/materials
 * with zero external assets. Ground observatories are omitted from orbit.
 */
export class MissionMarkers {
  public readonly group = new THREE.Group();
  private slots: MissionMarkerSlot[] = [];
  private visible = true;

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.group.visible = visible;
  }

  public getHitTargets(): THREE.Object3D[] {
    if (!this.visible) return [];
    const targets: THREE.Object3D[] = [];
    for (const slot of this.slots) {
      if (slot.root.visible && slot.activeMissionId) {
        targets.push(slot.hitMesh);
      }
    }
    return targets;
  }

  public getSlotTracking(
    planetId: string,
  ): {
    worldPos: THREE.Vector3;
    prevWorldPos: THREE.Vector3;
    baseScale: number;
    missionId: string | null;
  } | null {
    const slot = this.slots.find((s) => s.planetId === planetId);
    if (!slot || !this.visible || !slot.root.visible) return null;
    return {
      worldPos: slot.worldPos,
      prevWorldPos: slot.hasPrevPos ? slot.prevWorldPos : slot.worldPos,
      baseScale: slot.baseScale,
      missionId: slot.activeMissionId,
    };
  }

  public build(planets: PlanetRuntime[], track: TrackDisposable): void {
    this.clear();
    const assets = createSharedAssets(track);
    const hitGeo = track(new THREE.SphereGeometry(0.68, 8, 6));
    const hitMat = track(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );

    planets.forEach((runtime, index) => {
      if (runtime.def.missions.length === 0) return;

      const variants = new Map<SpacecraftKind, VariantNode>();
      const root = new THREE.Group();
      root.visible = false;

      for (const mission of runtime.def.missions) {
        const kind = resolveSpacecraftKind(mission.id);
        if (!kind || variants.has(kind)) continue;
        const variant = buildSpacecraftMesh(kind, assets, track);
        variants.set(kind, variant);
        root.add(variant.group);
      }

      if (variants.size === 0) return;

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData = {
        bodyId: runtime.def.id,
        missionId: null,
        isMissionMarker: true,
      };
      root.add(hitMesh);

      this.group.add(root);

      const baseScale = Math.min(Math.max(runtime.def.visualRadius * 0.42, 0.58), 1.25);

      this.slots.push({
        planetId: runtime.def.id,
        missionIds: runtime.def.missions.map((m) => m.id),
        root,
        hitMesh,
        variants,
        activeMissionId: null,
        worldPos: new THREE.Vector3(),
        prevWorldPos: new THREE.Vector3(),
        hasPrevPos: false,
        orbitOffset: runtime.def.visualRadius + 0.85 + baseScale * 0.48,
        baseYOffset: runtime.def.visualRadius * 0.68 + 0.45,
        baseScale,
        phaseSeed: index * 1.7,
      });
    });
    this.group.visible = this.visible;
  }

  public update(
    planets: PlanetRuntime[],
    epochDays: number,
    elapsedSec: number,
    focusedBodyId: string | null,
    reduceMotion: boolean,
  ): void {
    if (this.slots.length === 0) return;

    const planetById = new Map<string, PlanetRuntime>();
    for (const p of planets) planetById.set(p.def.id, p);

    for (const slot of this.slots) {
      const runtime = planetById.get(slot.planetId);
      if (!runtime) {
        slot.root.visible = false;
        slot.activeMissionId = null;
        slot.hasPrevPos = false;
        continue;
      }

      let bestPhase: MissionPhase | null = null;
      let bestActiveKind: SpacecraftKind | null = null;
      let bestActiveMissionId: string | null = null;
      let bestHistoricalKind: SpacecraftKind | null = null;
      let bestHistoricalMissionId: string | null = null;
      let anyActive = false;
      let anyHistorical = false;

      for (const mId of slot.missionIds) {
        const kind = resolveSpacecraftKind(mId);
        if (!kind) continue;
        const state = resolveMissionPhase(mId, epochDays);
        if (state.isActive) {
          anyActive = true;
          if (!bestPhase || PHASE_PRIORITY[state.phase] > PHASE_PRIORITY[bestPhase]) {
            bestPhase = state.phase;
            bestActiveKind = kind;
            bestActiveMissionId = mId;
          }
        } else if (state.phase === 'completed') {
          anyHistorical = true;
          if (!bestHistoricalKind) {
            bestHistoricalKind = kind;
            bestHistoricalMissionId = mId;
          }
        }
      }

      const isFocused = focusedBodyId === slot.planetId;
      if (!anyActive && !(isFocused && anyHistorical)) {
        slot.root.visible = false;
        slot.activeMissionId = null;
        slot.hasPrevPos = false;
        continue;
      }

      const activeKind = anyActive ? bestActiveKind : bestHistoricalKind;
      const activeMissionId = anyActive ? bestActiveMissionId : bestHistoricalMissionId;
      if (!activeKind || !activeMissionId) {
        slot.root.visible = false;
        slot.activeMissionId = null;
        slot.hasPrevPos = false;
        continue;
      }

      const activePhase: MissionPhase = anyActive && bestPhase ? bestPhase : 'completed';
      slot.root.visible = true;
      slot.activeMissionId = activeMissionId;
      slot.hitMesh.userData.missionId = activeMissionId;

      for (const [kind, variant] of slot.variants) {
        const selected = kind === activeKind;
        variant.group.visible = selected;
        if (selected) {
          variant.beaconMaterial.color.set(PHASE_COLORS[activePhase]);
          variant.beaconMaterial.opacity = anyActive ? 0.95 : 0.45;
        }
      }

      const angle = reduceMotion ? slot.phaseSeed : slot.phaseSeed + elapsedSec * 0.72;
      const ox = Math.cos(angle) * slot.orbitOffset;
      const oz = Math.sin(angle) * slot.orbitOffset;
      const bob = reduceMotion ? 0 : Math.sin(elapsedSec * 1.6 + slot.phaseSeed) * 0.1;

      if (slot.hasPrevPos) {
        slot.prevWorldPos.copy(slot.worldPos);
      }
      slot.worldPos.set(
        runtime.worldPos.x + ox,
        runtime.worldPos.y + slot.baseYOffset + bob,
        runtime.worldPos.z + oz,
      );
      if (!slot.hasPrevPos) {
        slot.prevWorldPos.copy(slot.worldPos);
        slot.hasPrevPos = true;
      }

      slot.root.position.copy(slot.worldPos);

      // Orient spacecraft tangentially along its circular flight path with slight banking tilt
      slot.root.rotation.set(0.14, -angle, 0.08);

      const scale = slot.baseScale * (isFocused ? 1.2 : 0.95);
      slot.root.scale.setScalar(scale);
    }
  }

  public clear(): void {
    this.group.clear();
    this.slots = [];
  }
}
