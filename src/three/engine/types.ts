import type * as THREE from 'three';
import type {
  LiveTelemetrySnapshot,
  MoonDefinition,
  PlanetDefinition,
} from '../../types/orrery';
import type { QualityTier } from '../qualityPresets';

export const TWO_PI = Math.PI * 2;

export interface DisposableResource {
  dispose: () => void;
}

export type TrackDisposable = <T extends DisposableResource>(item: T) => T;

export interface LabelDescriptor {
  id: string;
  name: string;
  isStar?: boolean;
  isMoon?: boolean;
  parentId?: string;
}

export interface CaptureWatermark {
  title: string;
  subtitle: string;
  dateLabel: string;
}

export interface OrreryCallbacks {
  onSelectBody: (bodyId: string | null) => void;
  onSelectMission?: (planetId: string, missionId: string | null) => void;
  onTelemetryUpdate: (snapshot: LiveTelemetrySnapshot) => void;
  onContextLost: (lost: boolean) => void;
  onLabelsReady: (labels: LabelDescriptor[]) => void;
  onQualityTierChange?: (tier: QualityTier) => void;
}

export interface MoonRuntime {
  def: MoonDefinition;
  group: THREE.Group;
  mesh: THREE.Mesh;
  orbitLine: THREE.LineLoop;
  orbitMat: THREE.LineBasicMaterial;
  orbitOpacity: number;
}

export interface PlanetRuntime {
  def: PlanetDefinition;
  rootGroup: THREE.Group;
  tiltGroup: THREE.Group;
  surfaceMesh: THREE.Mesh;
  cloudMesh?: THREE.Mesh;
  nightLightsMat?: THREE.ShaderMaterial;
  ringShadowMat?: THREE.ShaderMaterial;
  hitMesh: THREE.Mesh;
  orbitLine: THREE.LineLoop;
  orbitWakeMaterial: THREE.ShaderMaterial;
  selectionRing: THREE.Mesh;
  moons: MoonRuntime[];
  worldPos: THREE.Vector3;
  prevWorldPos: THREE.Vector3;
  lastDistanceAU: number;
  lastVelocityKmS: number;
  lastTrueAnomalyRad: number;
  lastPhase: number;
}

export function normalizeAngleRad(rad: number): number {
  const m = rad % TWO_PI;
  return m < 0 ? m + TWO_PI : m;
}

export function getGpuRendererString(): string {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return 'Software';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return gpu;
  } catch {
    return '';
  }
}
