import * as THREE from 'three';
import type { QualityConfig, QualityTier } from '../qualityPresets';
import {
  createEclipticDustMaterial,
  createMilkyWayBandMaterial,
  createTwinkleStarfieldMaterial,
} from '../shaders';
import { TWO_PI } from './types';

/**
 * Manages procedural deep-space backdrop visuals (twinkling starfield,
 * tilted Milky Way band sphere, and ecliptic stardust). Zero external assets.
 */
export class SceneBackdrop {
  public readonly group = new THREE.Group();
  private starFieldMat: THREE.ShaderMaterial | null = null;
  private eclipticDustPoints: THREE.Points | null = null;
  private eclipticDustMat: THREE.ShaderMaterial | null = null;

  public rebuild(
    qualityConfig: QualityConfig,
    qualityTier: QualityTier,
    pixelRatio: number,
    reduceMotion: boolean,
  ): void {
    this.dispose();

    // 1. Twinkling parallax starfield (Points custom shader)
    const count = qualityConfig.starCount;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const spectralPalette = [
      new THREE.Color('#c8dcff'),
      new THREE.Color('#f4f7ff'),
      new THREE.Color('#fff2d6'),
      new THREE.Color('#ffd3a8'),
      new THREE.Color('#ffb394'),
    ];

    for (let i = 0; i < count; i += 1) {
      const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
      const s2 = Math.sin(i * 78.233 + 1.5432) * 23421.631;
      const s3 = Math.sin(i * 39.425 + 9.281) * 52913.124;
      const s4 = Math.sin(i * 63.726 + 5.712) * 31942.517;
      const u = s1 - Math.floor(s1);
      const v = s2 - Math.floor(s2);
      const w = s3 - Math.floor(s3);
      const q = s4 - Math.floor(s4);

      const theta = u * TWO_PI;
      const isBand = i < count * 0.36;
      const phi = isBand ? Math.PI / 2 + (v - 0.5) * 0.42 : Math.acos(2 * v - 1);
      const r = 340 + w * 260;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = spectralPalette[i % spectralPalette.length];
      const brightness = 0.46 + 0.54 * q;
      colors[i * 3] = tint.r * brightness;
      colors[i * 3 + 1] = tint.g * brightness;
      colors[i * 3 + 2] = tint.b * brightness;

      sizes[i] = 1.2 + Math.pow(q, 2.2) * 2.8;
      phases[i] = q;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.starFieldMat = createTwinkleStarfieldMaterial(pixelRatio);
    this.starFieldMat.uniforms.uMotionScale.value = reduceMotion ? 0.0 : 1.0;

    const starPoints = new THREE.Points(starGeo, this.starFieldMat);
    starPoints.rotation.z = 0.42;
    this.group.add(starPoints);

    // 2. Procedural tilted Milky Way band (1 BackSide sphere, zero external textures)
    const milkyGeo = new THREE.SphereGeometry(680, 32, 20);
    const milkyMat = createMilkyWayBandMaterial();
    milkyMat.uniforms.uIntensity.value = qualityTier === 'low' ? 0.16 : 0.24;
    const milkyMesh = new THREE.Mesh(milkyGeo, milkyMat);
    milkyMesh.rotation.z = 0.42;
    milkyMesh.rotation.y = 0.85;
    this.group.add(milkyMesh);

    // 3. Ecliptic stardust (0 on Low tier to save draw calls & fillrate)
    const dustCount = qualityConfig.dustCount;
    if (dustCount > 0) {
      const dPos = new Float32Array(dustCount * 3);
      const dPhase = new Float32Array(dustCount);
      const dSize = new Float32Array(dustCount);
      for (let i = 0; i < dustCount; i += 1) {
        const s1 = Math.sin(i * 51.13 + 2.71) * 43758.5453;
        const s2 = Math.sin(i * 29.77 + 6.13) * 29431.213;
        const s3 = Math.sin(i * 83.19 + 0.91) * 18371.931;
        const u = s1 - Math.floor(s1);
        const v = s2 - Math.floor(s2);
        const w = s3 - Math.floor(s3);
        const rad = 18 + u * 118;
        const ang = v * TWO_PI;
        dPos[i * 3] = Math.cos(ang) * rad;
        dPos[i * 3 + 1] = (w - 0.5) * 12;
        dPos[i * 3 + 2] = Math.sin(ang) * rad;
        dPhase[i] = w;
        dSize[i] = 0.9 + u * 1.4;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dPhase, 1));
      dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1));
      this.eclipticDustMat = createEclipticDustMaterial(pixelRatio);
      this.eclipticDustPoints = new THREE.Points(dustGeo, this.eclipticDustMat);
      this.group.add(this.eclipticDustPoints);
    }
  }

  public update(animTime: number, deltaSec: number, reduceMotion: boolean): void {
    if (this.starFieldMat) {
      this.starFieldMat.uniforms.uTime.value = animTime;
    }
    if (this.eclipticDustMat) {
      this.eclipticDustMat.uniforms.uTime.value = animTime;
    }
    if (this.eclipticDustPoints && !reduceMotion) {
      this.eclipticDustPoints.rotation.y += deltaSec * 0.008;
    }
  }

  public setReduceMotion(reduced: boolean): void {
    if (this.starFieldMat) {
      this.starFieldMat.uniforms.uMotionScale.value = reduced ? 0.0 : 1.0;
    }
  }

  public setPixelRatio(pixelRatio: number): void {
    if (this.starFieldMat) {
      this.starFieldMat.uniforms.uPixelRatio.value = pixelRatio;
    }
    if (this.eclipticDustMat) {
      this.eclipticDustMat.uniforms.uPixelRatio.value = pixelRatio;
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Points || obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          for (const mat of obj.material) mat.dispose();
        } else {
          obj.material.dispose();
        }
      }
    });
    this.group.clear();
    this.starFieldMat = null;
    this.eclipticDustPoints = null;
    this.eclipticDustMat = null;
  }
}
