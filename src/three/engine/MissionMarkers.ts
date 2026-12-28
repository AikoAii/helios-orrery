import * as THREE from 'three';
import { resolveMissionPhase } from '../../simulation/missionTimeline';
import type { MissionPhase } from '../../types/orrery';
import type { PlanetRuntime, TrackDisposable } from './types';

interface MissionMarkerSlot {
  planetId: string;
  missionIds: string[];
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  orbitOffset: number;
  baseYOffset: number;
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

/**
 * Lightweight procedural orbital marker pool tied to the mission phase solver.
 * Renders at most one octahedral beacon per planet that hosts missions, hiding
 * inactive/pre-launch markers in Overview so draw calls stay minimal.
 */
export class MissionMarkers {
  public readonly group = new THREE.Group();
  private slots: MissionMarkerSlot[] = [];

  public build(planets: PlanetRuntime[], track: TrackDisposable): void {
    this.clear();
    const sharedGeo = track(new THREE.OctahedronGeometry(0.28, 0));

    planets.forEach((runtime, index) => {
      if (runtime.def.missions.length === 0) return;

      const mat = track(
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(sharedGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);

      this.slots.push({
        planetId: runtime.def.id,
        missionIds: runtime.def.missions.map((m) => m.id),
        mesh,
        material: mat,
        orbitOffset: runtime.def.visualRadius + 0.95,
        baseYOffset: runtime.def.visualRadius * 0.72 + 0.5,
        phaseSeed: index * 1.7,
      });
    });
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
        slot.mesh.visible = false;
        continue;
      }

      let bestPhase: MissionPhase | null = null;
      let anyActive = false;
      let anyHistorical = false;

      for (const mId of slot.missionIds) {
        const state = resolveMissionPhase(mId, epochDays);
        if (state.isActive) {
          anyActive = true;
          if (!bestPhase || PHASE_PRIORITY[state.phase] > PHASE_PRIORITY[bestPhase]) {
            bestPhase = state.phase;
          }
        } else if (state.phase === 'completed') {
          anyHistorical = true;
        }
      }

      const isFocused = focusedBodyId === slot.planetId;
      if (!anyActive && !(isFocused && anyHistorical)) {
        slot.mesh.visible = false;
        continue;
      }

      const activePhase: MissionPhase = anyActive && bestPhase ? bestPhase : 'completed';
      slot.mesh.visible = true;
      slot.material.color.set(PHASE_COLORS[activePhase]);
      slot.material.opacity = anyActive ? (isFocused ? 0.95 : 0.78) : 0.42;

      const angle = reduceMotion ? slot.phaseSeed : slot.phaseSeed + elapsedSec * 0.95;
      const ox = Math.cos(angle) * slot.orbitOffset;
      const oz = Math.sin(angle) * slot.orbitOffset;
      const bob = reduceMotion ? 0 : Math.sin(elapsedSec * 2.0 + slot.phaseSeed) * 0.14;

      slot.mesh.position.set(
        runtime.worldPos.x + ox,
        runtime.worldPos.y + slot.baseYOffset + bob,
        runtime.worldPos.z + oz,
      );
      if (!reduceMotion) {
        slot.mesh.rotation.y = elapsedSec * 1.4 + slot.phaseSeed;
      }
      const scale = isFocused ? 1.15 : 0.9;
      slot.mesh.scale.setScalar(scale);
    }
  }

  public clear(): void {
    this.group.clear();
    this.slots = [];
  }
}
