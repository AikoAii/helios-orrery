import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CameraPreset, StarSystemDefinition } from '../../types/orrery';
import type { PlanetRuntime } from './types';

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

/**
 * Owns PerspectiveCamera, OrbitControls, damped focus transitions,
 * planet-follow tracking offsets, and system-switch warp scale state.
 */
export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  public transitionActive = false;
  public followTrackingBody = false;
  public warpProgress = 1;

  private readonly desiredCamOffset = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly isSoftwareGl: boolean;
  private readonly defaultMinDistance = 4.5;
  private readonly spacecraftMinDistance = 1.65;

  constructor(
    domElement: HTMLElement,
    width: number,
    height: number,
    initialCameraPos: [number, number, number],
    isSoftwareGl: boolean,
  ) {
    this.isSoftwareGl = isSoftwareGl;
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 1600);
    this.camera.position.set(...initialCameraPos);

    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = this.defaultMinDistance;
    this.controls.maxDistance = 260;
    this.controls.enablePan = true;

    this.controls.addEventListener('start', () => {
      this.transitionActive = false;
    });
  }

  public setReduceMotion(reduced: boolean): void {
    this.controls.enableDamping = !this.isSoftwareGl && !reduced;
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  public resetToOverview(camPos: [number, number, number], animate: boolean): void {
    this.followTrackingBody = false;
    this.controls.minDistance = this.defaultMinDistance;
    if (animate) {
      this.desiredTarget.set(0, 0, 0);
      this.desiredCamPos.set(...camPos);
      this.transitionActive = true;
    } else {
      this.camera.position.set(...camPos);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
    }
  }

  public focusStar(starVisualRadius: number): void {
    this.followTrackingBody = false;
    this.controls.minDistance = this.defaultMinDistance;
    this.desiredTarget.set(0, 0, 0);
    this.desiredCamPos.set(0, starVisualRadius * 2.2, starVisualRadius * 5.2);
    this.transitionActive = true;
  }

  public focusPlanet(runtime: PlanetRuntime): void {
    this.followTrackingBody = true;
    this.controls.minDistance = this.defaultMinDistance;
    const r = runtime.def.visualRadius;
    const dist = runtime.def.rings ? r * 8.6 : Math.max(r * 6.0, 6.4);
    _vecA.copy(runtime.worldPos).normalize();
    if (_vecA.lengthSq() < 0.001) _vecA.set(1, 0, 0);
    _vecB.set(-_vecA.z, 0, _vecA.x).normalize();

    this.desiredCamOffset
      .copy(_vecA)
      .multiplyScalar(-dist * 0.48)
      .addScaledVector(_vecB, dist * 0.82);
    this.desiredCamOffset.y = dist * 0.36;

    this.desiredTarget.copy(runtime.worldPos);
    this.desiredCamPos.copy(runtime.worldPos).add(this.desiredCamOffset);
    this.transitionActive = true;
  }

  public focusSpacecraft(worldPos: THREE.Vector3, baseScale: number): void {
    this.followTrackingBody = true;
    this.controls.minDistance = this.spacecraftMinDistance;
    const dist = Math.max(baseScale * 3.8, 2.5);
    _vecA.copy(worldPos).normalize();
    if (_vecA.lengthSq() < 0.001) _vecA.set(1, 0, 0);
    _vecB.set(-_vecA.z, 0, _vecA.x).normalize();

    this.desiredCamOffset
      .copy(_vecA)
      .multiplyScalar(-dist * 0.35)
      .addScaledVector(_vecB, dist * 0.88);
    this.desiredCamOffset.y = dist * 0.42;

    this.desiredTarget.copy(worldPos);
    this.desiredCamPos.copy(worldPos).add(this.desiredCamOffset);
    this.transitionActive = true;
  }

  public applyPreset(
    preset: CameraPreset,
    system: StarSystemDefinition,
    trackedRuntime?: PlanetRuntime,
  ): void {
    if (trackedRuntime) {
      this.followTrackingBody = true;
      const r = trackedRuntime.def.visualRadius;
      const dist = trackedRuntime.def.rings ? r * 8.6 : Math.max(r * 6.0, 6.4);
      _vecA.copy(trackedRuntime.worldPos).normalize();
      if (_vecA.lengthSq() < 0.001) _vecA.set(1, 0, 0);
      _vecB.set(-_vecA.z, 0, _vecA.x).normalize();

      if (preset === 'polar') {
        this.desiredCamOffset.set(0, dist * 1.15, dist * 0.16);
      } else if (preset === 'side') {
        this.desiredCamOffset.copy(_vecB).multiplyScalar(dist * 1.05);
        this.desiredCamOffset.y = dist * 0.08;
      } else {
        this.desiredCamOffset
          .copy(_vecA)
          .multiplyScalar(-dist * 0.48)
          .addScaledVector(_vecB, dist * 0.82);
        this.desiredCamOffset.y = dist * 0.36;
      }

      this.desiredTarget.copy(trackedRuntime.worldPos);
      this.desiredCamPos.copy(trackedRuntime.worldPos).add(this.desiredCamOffset);
      this.transitionActive = true;
      return;
    }

    this.followTrackingBody = false;
    this.desiredTarget.set(0, 0, 0);
    const baseDist = Math.hypot(...system.defaultCameraPos);
    if (preset === 'polar') {
      // Slight Z tilt prevents OrbitControls gimbal singularity at the zenith
      this.desiredCamPos.set(0, baseDist * 1.12, baseDist * 0.14);
    } else if (preset === 'side') {
      this.desiredCamPos.set(baseDist * 1.02, Math.max(2.5, baseDist * 0.08), baseDist * 0.24);
    } else {
      this.desiredCamPos.set(...system.defaultCameraPos);
    }
    this.transitionActive = true;
  }

  public restorePose(camPos: THREE.Vector3, target: THREE.Vector3): void {
    this.camera.position.copy(camPos);
    this.controls.target.copy(target);
    this.controls.update();
  }

  public update(
    deltaSec: number,
    reduceMotion: boolean,
    trackedRuntime: PlanetRuntime | undefined,
    systemGroup: THREE.Group,
    backdropGroup: THREE.Group,
    trackedOverride?: { worldPos: THREE.Vector3; prevWorldPos: THREE.Vector3 } | null,
  ): void {
    // Brief smooth warp scale-in on system switch (instant under Low or reduceMotion)
    if (this.warpProgress < 1) {
      this.warpProgress = reduceMotion ? 1 : Math.min(1, this.warpProgress + deltaSec * 2.2);
      const eased = 1 - Math.pow(1 - this.warpProgress, 3);
      const s = 0.92 + eased * 0.08;
      systemGroup.scale.setScalar(s);
      backdropGroup.scale.setScalar(1.0 + (1 - eased) * 0.08);
    } else if (systemGroup.scale.x !== 1) {
      systemGroup.scale.setScalar(1);
      backdropGroup.scale.setScalar(1);
    }

    const followTarget = trackedOverride ?? trackedRuntime;
    if (this.followTrackingBody && followTarget) {
      _vecA.subVectors(followTarget.worldPos, followTarget.prevWorldPos);
      this.controls.target.add(_vecA);
      this.camera.position.add(_vecA);

      if (this.transitionActive) {
        this.desiredTarget.copy(followTarget.worldPos);
        this.desiredCamPos.copy(followTarget.worldPos).add(this.desiredCamOffset);
      }
    }

    if (this.transitionActive) {
      if (reduceMotion) {
        this.controls.target.copy(this.desiredTarget);
        this.camera.position.copy(this.desiredCamPos);
        this.transitionActive = false;
      } else {
        const lambda = 4.6;
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.desiredTarget.x,
          lambda,
          deltaSec,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.desiredTarget.y,
          lambda,
          deltaSec,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.desiredTarget.z,
          lambda,
          deltaSec,
        );

        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.desiredCamPos.x,
          lambda,
          deltaSec,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.desiredCamPos.y,
          lambda,
          deltaSec,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.desiredCamPos.z,
          lambda,
          deltaSec,
        );

        const posDist = this.camera.position.distanceTo(this.desiredCamPos);
        const tgtDist = this.controls.target.distanceTo(this.desiredTarget);
        if (posDist < 0.08 && tgtDist < 0.05) {
          this.transitionActive = false;
        }
      }
    }

    this.controls.update();
  }

  public dispose(): void {
    this.controls.dispose();
  }
}
