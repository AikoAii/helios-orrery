import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computeApsidesAU,
  computeHabitableZoneAU,
  computeLightTimeMinutes,
  computeOrbitalPosition,
  createLogAuVisualMapper,
  formatEpochDate,
  mapVisualRadiusForBlend,
  MAX_EPOCH_DAYS,
  MIN_EPOCH_DAYS,
} from '../simulation/orbitalMath';
import type {
  CameraPreset,
  DistanceScaleMode,
  HabitableZoneMode,
  StarSystemDefinition,
} from '../types/orrery';
import {
  layoutLabels,
  smoothLabelPosition,
  type LabelAnchorInput,
  type Rect,
} from '../utils/labelLayout';
import {
  computeDeterministicAxialAngleRad,
  getQualityConfig,
  isSoftwareRendererString,
  resolveQualityTier,
  type QualityConfig,
  type QualityPreference,
  type QualityTier,
} from './qualityPresets';
import {
  disposeAllCachedTextures,
  disposeTexturesNotMatchingResolution,
  getTextureCacheSize,
} from './textures';
import { buildHostStar, buildPlanet } from './engine/BodyFactory';
import { CameraRig } from './engine/CameraRig';
import { MissionMarkers } from './engine/MissionMarkers';
import {
  buildAsteroidBeltMesh,
  buildHabitableZoneMesh,
  buildOrreryFrame,
  updateHabitableZoneGeometry,
} from './engine/OrbitVisuals';
import { PostPipeline } from './engine/PostPipeline';
import { SceneBackdrop } from './engine/SceneBackdrop';
import {
  getGpuRendererString,
  TWO_PI,
  type CaptureWatermark,
  type DisposableResource,
  type LabelDescriptor,
  type OrreryCallbacks,
  type PlanetRuntime,
} from './engine/types';

export type { CaptureWatermark, LabelDescriptor, OrreryCallbacks };

export interface GpuDiagnosticsSnapshot {
  fps: number;
  drawCalls: number;
  triangles: number;
  tier: QualityTier;
  textureCacheSize: number;
}

// Module-scope reusable scratch math objects (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _pointer = new THREE.Vector2();

export class OrreryEngine {
  private container: HTMLElement;
  private callbacks: OrreryCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private cameraRig: CameraRig;
  private backdrop: SceneBackdrop;
  private postPipeline: PostPipeline;

  private gpuRendererString: string;
  private isSoftwareGl: boolean;
  private qualityPreference: QualityPreference;
  private qualityTier: QualityTier;
  private qualityConfig: QualityConfig;
  private hardwareMaxAnisotropy: number;

  private systemGroup: THREE.Group;
  private orreryFrameGroup: THREE.Group;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private hzMesh: THREE.Mesh | null = null;
  private starMaterial: THREE.ShaderMaterial | null = null;
  private starLight: THREE.PointLight;
  private asteroidBeltMesh: THREE.InstancedMesh | null = null;
  private missionMarkers = new MissionMarkers();
  private planetRuntimes: PlanetRuntime[] = [];
  private hitTargets: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();

  private currentSystem: StarSystemDefinition;
  private logAuMapper: (au: number) => number;
  private focusedBodyId: string | null = null;
  private focusedMissionPlanetId: string | null = null;
  private hoveredBodyId: string | null = null;
  private epochDays = 0;
  private timeScale = 12;
  private isPlaying = true;
  private showOrbits = true;
  private showLabels = true;
  private showHabitableZone = true;
  private showMissions = true;
  private hzMode: HabitableZoneMode = 'conservative';
  private scaleMode: DistanceScaleMode = 'compressed';
  private scaleBlend = 0;
  private scaleTarget = 0;
  private reduceMotion = false;

  // Pointer drag detection to distinguish click vs orbit drag
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastHoverCheck = 0;

  // Label & SVG leader-line element maps populated by React overlay once per system switch
  private labelRefs = new Map<string, HTMLButtonElement | null>();
  private leaderLineRefs = new Map<string, SVGLineElement | null>();
  private labelSizes = new Map<string, { width: number; height: number }>();
  private labelSmoothState = new Map<string, { x: number; y: number }>();
  private safeObstacles: Rect[] = [];

  // Animation loop management
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private lastTelemetryEmitMs = 0;
  private diagFrameCount = 0;
  private diagAccumSec = 0;
  private diagFps = 0;
  private lastDrawCalls = 0;
  private lastTriangles = 0;
  private diagnosticsEnabled = false;

  // Resource tracking for clean disposal on system switch (cached textures are managed by textures.ts)
  private disposableResources: DisposableResource[] = [];
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialSystem: StarSystemDefinition,
    callbacks: OrreryCallbacks,
    initialQualityPreference: QualityPreference = 'auto',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentSystem = initialSystem;
    this.logAuMapper = createLogAuVisualMapper(initialSystem);
    this.timeScale = initialSystem.defaultTimeScale;

    this.gpuRendererString = getGpuRendererString();
    this.isSoftwareGl = isSoftwareRendererString(this.gpuRendererString);
    this.qualityPreference = initialQualityPreference;
    this.qualityTier = resolveQualityTier(this.qualityPreference, this.gpuRendererString);
    this.qualityConfig = getQualityConfig(this.qualityTier);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.getEffectivePixelRatio());
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'orrery-canvas');
    container.appendChild(this.renderer.domElement);

    this.hardwareMaxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 16);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05070c');
    this.scene.fog = new THREE.FogExp2('#05070c', 0.0014);

    // Studio environment reflection kept bright for metallic brass orrery bezel (planets use low envMapIntensity)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    pmremGenerator.dispose();

    this.cameraRig = new CameraRig(
      this.renderer.domElement,
      width,
      height,
      initialSystem.defaultCameraPos,
      this.isSoftwareGl,
    );

    // Crisp astronomical terminator lighting rig with subtle cool night-side relief fill
    const hemiLight = new THREE.HemisphereLight('#8eaad9', '#191522', 0.26);
    this.scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight('#6488b3', 0.22);
    rimLight.position.set(-80, 60, -100);
    this.scene.add(rimLight);

    this.starLight = new THREE.PointLight('#ffe4b5', 3.05, 0, 0.14);
    this.starLight.position.set(0, 0, 0);
    this.scene.add(this.starLight);

    this.backdrop = new SceneBackdrop();
    this.scene.add(this.backdrop.group);
    this.backdrop.rebuild(
      this.qualityConfig,
      this.qualityTier,
      this.getEffectivePixelRatio(),
      this.reduceMotion,
    );

    this.orreryFrameGroup = new THREE.Group();
    this.scene.add(this.orreryFrameGroup);

    this.systemGroup = new THREE.Group();
    this.scene.add(this.systemGroup);
    this.scene.add(this.missionMarkers.group);

    this.postPipeline = new PostPipeline();
    this.postPipeline.configure(
      this.renderer,
      this.scene,
      this.cameraRig.camera,
      width,
      height,
      this.getEffectivePixelRatio(),
      this.qualityConfig.enableBloom && !this.isSoftwareGl,
    );

    this.loadSystem(initialSystem, false);
    this.callbacks.onQualityTierChange?.(this.qualityTier);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraRig.camera);
    }

    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTimeMs = performance.now();
    this.emitTelemetry(true);
    this.tick();
  }

  private getEffectivePixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    return Math.min(window.devicePixelRatio || 1, this.qualityConfig.pixelRatioCap);
  }

  private getEffectiveAnisotropy(): number {
    return Math.max(1, Math.min(this.hardwareMaxAnisotropy, this.qualityConfig.maxAnisotropyCap));
  }

  private renderActivePath() {
    if (this.diagnosticsEnabled && this.postPipeline.hasBloom) {
      const prevAutoReset = this.renderer.info.autoReset;
      this.renderer.info.autoReset = false;
      this.renderer.info.reset();
      this.postPipeline.render(this.renderer, this.scene, this.cameraRig.camera);
      this.lastDrawCalls = this.renderer.info.render.calls;
      this.lastTriangles = this.renderer.info.render.triangles;
      this.renderer.info.autoReset = prevAutoReset;
      return;
    }
    this.postPipeline.render(this.renderer, this.scene, this.cameraRig.camera);
    if (this.diagnosticsEnabled) {
      this.lastDrawCalls = this.renderer.info.render.calls;
      this.lastTriangles = this.renderer.info.render.triangles;
    }
  }

  public setDiagnosticsEnabled(enabled: boolean): void {
    this.diagnosticsEnabled = enabled;
    if (enabled) {
      this.diagFrameCount = 0;
      this.diagAccumSec = 0;
      this.lastDrawCalls = this.renderer.info.render.calls;
      this.lastTriangles = this.renderer.info.render.triangles;
    }
  }

  public getDiagnostics(): GpuDiagnosticsSnapshot {
    return {
      fps: this.diagFps,
      drawCalls: this.lastDrawCalls,
      triangles: this.lastTriangles,
      tier: this.qualityTier,
      textureCacheSize: getTextureCacheSize(),
    };
  }

  public getQualityTier(): QualityTier {
    return this.qualityTier;
  }

  public getQualityPreference(): QualityPreference {
    return this.qualityPreference;
  }

  /**
   * Switches GPU quality preset seamlessly without resetting simulation epoch,
   * time scale, active focus, or camera angle. Old resolution textures are freed
   * from the cache immediately after the new tier finishes mounting.
   */
  public setQualityPreference(pref: QualityPreference) {
    this.qualityPreference = pref;
    const nextTier = resolveQualityTier(pref, this.gpuRendererString);
    if (nextTier === this.qualityTier) {
      this.callbacks.onQualityTierChange?.(this.qualityTier);
      return;
    }

    this.qualityTier = nextTier;
    this.qualityConfig = getQualityConfig(nextTier);

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const pr = this.getEffectivePixelRatio();
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);

    this.backdrop.rebuild(this.qualityConfig, this.qualityTier, pr, this.reduceMotion);
    this.postPipeline.configure(
      this.renderer,
      this.scene,
      this.cameraRig.camera,
      width,
      height,
      pr,
      this.qualityConfig.enableBloom && !this.isSoftwareGl,
    );
    this.loadSystem(this.currentSystem, false, { preserveState: true });
    disposeTexturesNotMatchingResolution(this.qualityConfig.textureSize);
    this.callbacks.onQualityTierChange?.(this.qualityTier);
  }

  private clearCurrentSystem() {
    this.systemGroup.clear();
    this.orreryFrameGroup.clear();
    this.missionMarkers.clear();
    this.planetRuntimes = [];
    this.hitTargets = [];
    this.hzMesh = null;
    this.starMaterial = null;
    this.asteroidBeltMesh = null;

    for (const res of this.disposableResources) {
      res.dispose();
    }
    this.disposableResources = [];
    this.labelRefs.clear();
  }

  private trackDisposable = <T extends DisposableResource>(item: T): T => {
    this.disposableResources.push(item);
    return item;
  };

  public loadSystem(
    system: StarSystemDefinition,
    animateCamera = true,
    options?: { preserveState?: boolean },
  ) {
    const preserve = Boolean(options?.preserveState);
    const prevEpochDays = this.epochDays;
    const prevTimeScale = this.timeScale;
    const prevFocusedBodyId = this.focusedBodyId;
    const prevFollowTracking = this.cameraRig.followTrackingBody;
    const prevCamPos = _vec3A.copy(this.cameraRig.camera.position);
    const prevTarget = _vec3B.copy(this.cameraRig.controls.target);

    this.clearCurrentSystem();
    this.currentSystem = system;
    this.logAuMapper = createLogAuVisualMapper(system);

    if (preserve) {
      this.epochDays = prevEpochDays;
      this.timeScale = prevTimeScale;
      this.focusedBodyId = prevFocusedBodyId;
      this.cameraRig.followTrackingBody = prevFollowTracking;
      this.hoveredBodyId = null;
    } else {
      this.epochDays = 0;
      this.timeScale = system.defaultTimeScale;
      this.focusedBodyId = null;
      this.focusedMissionPlanetId = null;
      this.hoveredBodyId = null;
      this.cameraRig.followTrackingBody = false;
      this.cameraRig.warpProgress =
        this.qualityConfig.enableWarpTransition && !this.reduceMotion && animateCamera ? 0 : 1;
    }

    this.starLight.color.set(system.star.color);
    this.starLight.intensity = system.id === 'solar-system' ? 3.1 : 2.65;

    const maxAniso = this.getEffectiveAnisotropy();

    // 1. Astrometric ecliptic compass frame & brass bezel
    const brassMat = buildOrreryFrame(
      this.orreryFrameGroup,
      system,
      maxAniso,
      this.trackDisposable,
    );

    // 2. Host star assembly
    const starBuild = buildHostStar(
      system,
      this.qualityConfig,
      brassMat,
      this.postPipeline.hasBloom,
      this.trackDisposable,
    );
    this.starMaterial = starBuild.starMaterial;
    this.hitTargets.push(starBuild.hitMesh);
    this.systemGroup.add(starBuild.starGroup);

    // 3. Habitable zone annulus (Kopparapu 2013/2014)
    this.hzMesh = buildHabitableZoneMesh(
      system,
      this.hzMode,
      this.showHabitableZone,
      this.trackDisposable,
    );
    this.systemGroup.add(this.hzMesh);

    // 4. Optional asteroid belt
    if (system.asteroidBelt) {
      this.asteroidBeltMesh = buildAsteroidBeltMesh(system.asteroidBelt, this.trackDisposable);
      this.systemGroup.add(this.asteroidBeltMesh);
    }

    // 5. Planets, orbital wakes, rings, night lights, and moons
    for (const pDef of system.planets) {
      const runtime = buildPlanet({
        def: pDef,
        qualityConfig: this.qualityConfig,
        maxAnisotropy: maxAniso,
        showOrbits: this.showOrbits,
        track: this.trackDisposable,
      });
      this.planetRuntimes.push(runtime);
      this.hitTargets.push(runtime.hitMesh);
      this.systemGroup.add(runtime.orbitLine);
      this.systemGroup.add(runtime.rootGroup);
    }

    // 6. Procedural miniature spacecraft fleet (tied to mission phase solver)
    this.missionMarkers.build(this.planetRuntimes, this.trackDisposable);
    this.missionMarkers.setVisible(this.showMissions);
    this.syncHabitableZoneGeometry();

    if (preserve && this.focusedBodyId) {
      for (const p of this.planetRuntimes) {
        const isActive = p.def.id === this.focusedBodyId;
        p.orbitWakeMaterial.uniforms.uBaseOpacity.value = isActive
          ? 0.52
          : p.def.habitability === 'habitable'
            ? 0.48
            : 0.28;
        p.orbitWakeMaterial.uniforms.uTrailBoost.value = isActive ? 0.58 : 0.38;
        for (const m of p.moons) {
          m.orbitOpacity = isActive && this.showOrbits ? 0.28 : 0;
          m.orbitMat.opacity = m.orbitOpacity;
          m.orbitLine.visible = m.orbitOpacity > 0.01;
        }
      }
    }

    this.updateOrbits(0);
    for (const p of this.planetRuntimes) {
      p.prevWorldPos.copy(p.worldPos);
    }

    if (preserve) {
      this.cameraRig.restorePose(prevCamPos, prevTarget);
    } else {
      this.cameraRig.resetToOverview(system.defaultCameraPos, animateCamera);
    }

    this.labelSmoothState.clear();
    const descriptors: LabelDescriptor[] = [
      { id: system.star.id, name: system.star.name, isStar: true },
    ];
    for (const p of system.planets) {
      descriptors.push({ id: p.id, name: p.name });
      for (const m of p.moons) {
        descriptors.push({ id: m.id, name: m.name, isMoon: true, parentId: p.id });
      }
    }
    this.callbacks.onLabelsReady(descriptors);
    if (!preserve) {
      this.callbacks.onSelectBody(null);
    }
    this.emitTelemetry(true);
  }

  public registerLabelElement(id: string, el: HTMLButtonElement | null) {
    this.labelRefs.set(id, el);
    if (el) {
      this.labelSizes.set(id, {
        width: Math.max(el.offsetWidth, 34),
        height: Math.max(el.offsetHeight, 18),
      });
    } else {
      this.labelSizes.delete(id);
      this.labelSmoothState.delete(id);
    }
  }

  public registerLeaderLineElement(id: string, el: SVGLineElement | null) {
    this.leaderLineRefs.set(id, el);
  }

  public refreshLabelSizes() {
    this.labelRefs.forEach((el, id) => {
      if (el) {
        this.labelSizes.set(id, {
          width: Math.max(el.offsetWidth, 34),
          height: Math.max(el.offsetHeight, 18),
        });
      }
    });
  }

  public setSafeObstacles(obstacles: Rect[]) {
    this.safeObstacles = obstacles;
  }

  public setReduceMotion(reduced: boolean) {
    this.reduceMotion = reduced;
    this.cameraRig.setReduceMotion(reduced);
    this.backdrop.setReduceMotion(reduced);
  }

  public setPlaying(playing: boolean) {
    this.isPlaying = playing;
  }

  public setTimeScale(daysPerSecond: number) {
    this.timeScale = daysPerSecond;
  }

  public setShowOrbits(visible: boolean) {
    this.showOrbits = visible;
    for (const p of this.planetRuntimes) {
      p.orbitLine.visible = visible;
      if (!visible) {
        for (const m of p.moons) {
          m.orbitOpacity = 0;
          m.orbitMat.opacity = 0;
          m.orbitLine.visible = false;
        }
      }
    }
  }

  public setShowLabels(visible: boolean) {
    this.showLabels = visible;
    if (!visible) {
      this.labelRefs.forEach((el) => {
        if (el) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        }
      });
      this.leaderLineRefs.forEach((line) => {
        if (line) line.style.opacity = '0';
      });
    }
  }

  public setShowHabitableZone(visible: boolean) {
    this.showHabitableZone = visible;
    if (this.hzMesh) {
      this.hzMesh.visible = visible;
    }
  }

  public setShowMissions(visible: boolean) {
    this.showMissions = visible;
    this.missionMarkers.setVisible(visible);
    if (!visible && this.focusedMissionPlanetId) {
      const planetId = this.focusedMissionPlanetId;
      this.focusedMissionPlanetId = null;
      const runtime = this.planetRuntimes.find((p) => p.def.id === planetId);
      if (runtime) {
        this.cameraRig.focusPlanet(runtime);
      }
      this.callbacks.onSelectMission?.(planetId, null);
    }
  }

  public setHabitableZoneMode(mode: HabitableZoneMode) {
    if (this.hzMode === mode) return;
    this.hzMode = mode;
    this.syncHabitableZoneGeometry();
  }

  public getScaleMode(): DistanceScaleMode {
    return this.scaleMode;
  }

  public setScaleMode(mode: DistanceScaleMode) {
    if (this.scaleMode === mode) return;
    this.scaleMode = mode;
    this.scaleTarget = mode === 'log-au' ? 1 : 0;
    if (this.reduceMotion) {
      this.scaleBlend = this.scaleTarget;
      this.syncHabitableZoneGeometry();
      this.updateOrbits(0);
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    const trackedRuntime = this.focusedBodyId
      ? this.planetRuntimes.find((p) => p.def.id === this.focusedBodyId)
      : undefined;
    this.cameraRig.applyPreset(preset, this.currentSystem, trackedRuntime);
  }

  private syncHabitableZoneGeometry() {
    if (!this.hzMesh) return;
    const system = this.currentSystem;
    const hzAU = computeHabitableZoneAU(
      system.star.luminositySolar,
      system.star.temperatureK,
      this.hzMode,
    );
    const compressedInner = Math.max(
      system.star.visualRadius * 1.55,
      system.hzVisualMapper(hzAU.innerAU),
    );
    const compressedOuter = Math.max(
      compressedInner + 2.5,
      system.hzVisualMapper(hzAU.outerAU),
    );
    const inner = Math.max(
      system.star.visualRadius * 1.55,
      mapVisualRadiusForBlend(hzAU.innerAU, compressedInner, this.logAuMapper, this.scaleBlend),
    );
    const outer = Math.max(
      inner + 2.0,
      mapVisualRadiusForBlend(hzAU.outerAU, compressedOuter, this.logAuMapper, this.scaleBlend),
    );
    updateHabitableZoneGeometry(this.hzMesh.geometry, inner, outer);
  }

  public getEpochDays(): number {
    return this.epochDays;
  }

  public setEpochDays(days: number) {
    if (!Number.isFinite(days)) return;
    this.epochDays = Math.max(MIN_EPOCH_DAYS, Math.min(MAX_EPOCH_DAYS, days));
    this.updateOrbits(0);
    this.emitTelemetry(true);
  }

  public resetEpoch() {
    this.setEpochDays(0);
  }

  /**
   * Captures the current 3D view into a PNG Blob.
   * Renders synchronously through the active path (`composer.render()` when Bloom is active on High,
   * else `renderer.render()`) and immediately copies pixels onto a temporary 2D canvas before
   * drawing any watermark and calling `toBlob()`.
   */
  public captureFrame(watermark?: CaptureWatermark): Promise<Blob | null> {
    if (this.disposed) return Promise.resolve(null);
    const srcCanvas = this.renderer.domElement;
    const width = srcCanvas.width;
    const height = srcCanvas.height;
    if (width <= 0 || height <= 0) return Promise.resolve(null);

    this.renderActivePath();
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = width;
    tempCanvas.height = height;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);

    ctx.drawImage(srcCanvas, 0, 0, width, height);

    if (watermark) {
      const scale = Math.max(1, Math.min(2, width / 1280));
      const padX = Math.round(24 * scale);
      const padY = Math.round(20 * scale);
      const titlePx = Math.round(18 * scale);
      const subPx = Math.round(12 * scale);

      ctx.save();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';

      const boxW = Math.round(270 * scale);
      const boxH = Math.round(58 * scale);
      ctx.fillStyle = 'rgba(5, 7, 12, 0.72)';
      ctx.fillRect(width - padX - boxW, height - padY - boxH, boxW, boxH);

      ctx.fillStyle = '#e2b866';
      ctx.fillRect(width - padX - boxW, height - padY - 2 * scale, boxW, 2 * scale);

      const textX = width - padX - Math.round(12 * scale);
      ctx.font = `600 ${titlePx}px "Outfit", system-ui, sans-serif`;
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(watermark.title, textX, height - padY - Math.round(27 * scale));

      ctx.font = `500 ${subPx}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(
        `${watermark.subtitle} · ${watermark.dateLabel}`,
        textX,
        height - padY - Math.round(10 * scale),
      );
      ctx.restore();
    }

    return new Promise<Blob | null>((resolve) => {
      try {
        tempCanvas.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });
  }

  public focusBody(bodyId: string | null) {
    this.focusedBodyId = bodyId;
    this.focusedMissionPlanetId = null;

    for (const p of this.planetRuntimes) {
      const isActive = p.def.id === bodyId;
      p.orbitWakeMaterial.uniforms.uBaseOpacity.value = isActive
        ? 0.52
        : p.def.habitability === 'habitable'
          ? 0.48
          : 0.28;
      p.orbitWakeMaterial.uniforms.uTrailBoost.value = isActive ? 0.58 : 0.38;
      (p.selectionRing.material as THREE.MeshBasicMaterial).opacity = 0.0;
      p.selectionRing.visible = false;
    }

    if (!bodyId) {
      this.cameraRig.resetToOverview(this.currentSystem.defaultCameraPos, true);
      this.callbacks.onSelectBody(null);
      this.callbacks.onSelectMission?.('', null);
      this.emitTelemetry(true);
      return;
    }

    if (bodyId === this.currentSystem.star.id) {
      this.cameraRig.focusStar(this.currentSystem.star.visualRadius);
      this.callbacks.onSelectBody(bodyId);
      this.callbacks.onSelectMission?.(bodyId, null);
      this.emitTelemetry(true);
      return;
    }

    const runtime = this.planetRuntimes.find((p) => p.def.id === bodyId);
    if (!runtime) return;

    this.cameraRig.focusPlanet(runtime);
    this.callbacks.onSelectBody(bodyId);
    this.callbacks.onSelectMission?.(bodyId, null);
    this.emitTelemetry(true);
  }

  public focusSpacecraft(planetId: string) {
    const tracking = this.missionMarkers.getSlotTracking(planetId);
    const runtime = this.planetRuntimes.find((p) => p.def.id === planetId);
    if (!tracking || !runtime) {
      this.focusBody(planetId);
      return;
    }

    this.focusedBodyId = planetId;
    this.focusedMissionPlanetId = planetId;

    for (const p of this.planetRuntimes) {
      const isActive = p.def.id === planetId;
      p.orbitWakeMaterial.uniforms.uBaseOpacity.value = isActive
        ? 0.52
        : p.def.habitability === 'habitable'
          ? 0.48
          : 0.28;
      p.orbitWakeMaterial.uniforms.uTrailBoost.value = isActive ? 0.58 : 0.38;
      (p.selectionRing.material as THREE.MeshBasicMaterial).opacity = 0.0;
      p.selectionRing.visible = false;
    }

    this.cameraRig.focusSpacecraft(tracking.worldPos, tracking.baseScale);
    this.callbacks.onSelectBody(planetId);
    this.callbacks.onSelectMission?.(planetId, tracking.missionId);
    this.emitTelemetry(true);
  }

  private updateOrbits(deltaSec: number) {
    const starMass = this.currentSystem.star.massSolar;
    const wakeDirection = this.timeScale < 0 ? -1.0 : 1.0;

    for (const p of this.planetRuntimes) {
      p.prevWorldPos.copy(p.worldPos);

      const state = computeOrbitalPosition(p.def.orbit, this.epochDays, starMass);
      const targetVisualRadius = mapVisualRadiusForBlend(
        p.def.orbit.semiMajorAxisAU,
        p.def.orbit.visualRadius,
        this.logAuMapper,
        this.scaleBlend,
      );
      const radiusScale = targetVisualRadius / Math.max(p.def.orbit.visualRadius, 1e-6);

      // Uniformly scaling the orbit curve and world position keeps planets pinned to their exact ellipse
      p.orbitLine.scale.setScalar(radiusScale);
      p.worldPos.set(state.x * radiusScale, state.y * radiusScale, state.z * radiusScale);
      p.rootGroup.position.copy(p.worldPos);

      p.lastDistanceAU = state.distanceAU;
      p.lastVelocityKmS = state.velocityKmS;
      p.lastTrueAnomalyRad = state.trueAnomalyRad;
      p.lastPhase = state.phase;

      p.orbitWakeMaterial.uniforms.uPlanetAnomaly.value = state.trueAnomalyRad;
      p.orbitWakeMaterial.uniforms.uDirection.value = wakeDirection;

      if (p.nightLightsMat) {
        p.nightLightsMat.uniforms.uPlanetWorldPos.value.copy(p.worldPos);
      }
      if (p.ringShadowMat) {
        p.ringShadowMat.uniforms.uPlanetWorldPos.value.copy(p.worldPos);
      }

      p.surfaceMesh.rotation.y = computeDeterministicAxialAngleRad(
        this.epochDays,
        p.def.rotationPeriodHours,
      );
      if (p.cloudMesh) {
        p.cloudMesh.rotation.y = computeDeterministicAxialAngleRad(
          this.epochDays,
          p.def.rotationPeriodHours / 1.12,
          0.35,
        );
      }

      const showParentMoonOrbits = this.showOrbits && p.def.id === this.focusedBodyId;
      const targetMoonOpacity = showParentMoonOrbits ? 0.28 : 0.0;
      for (const m of p.moons) {
        const period = m.def.visualOrbitPeriodDays;
        const incRad = THREE.MathUtils.degToRad(m.def.inclinationDeg);
        const angle =
          THREE.MathUtils.degToRad(m.def.initialAngleDeg) +
          (this.epochDays / period) * TWO_PI;
        const mx = Math.cos(angle) * m.def.visualDistance;
        const mz = Math.sin(angle) * m.def.visualDistance;
        m.mesh.position.set(mx, mz * Math.sin(incRad), mz * Math.cos(incRad));

        if (this.reduceMotion || deltaSec <= 0) {
          if (Math.abs(m.orbitOpacity - targetMoonOpacity) > 0.005) {
            m.orbitOpacity = targetMoonOpacity;
            m.orbitMat.opacity = m.orbitOpacity;
            m.orbitLine.visible = m.orbitOpacity > 0.01;
          }
        } else if (Math.abs(m.orbitOpacity - targetMoonOpacity) > 0.005) {
          m.orbitOpacity = THREE.MathUtils.damp(m.orbitOpacity, targetMoonOpacity, 8.0, deltaSec);
          if (Math.abs(m.orbitOpacity - targetMoonOpacity) < 0.008) {
            m.orbitOpacity = targetMoonOpacity;
          }
          m.orbitMat.opacity = m.orbitOpacity;
          m.orbitLine.visible = m.orbitOpacity > 0.01;
        }
      }
    }

    this.missionMarkers.update(
      this.planetRuntimes,
      this.epochDays,
      this.elapsedSec,
      this.focusedBodyId,
      this.reduceMotion,
    );
  }

  private hideLabelAndLeader(id: string) {
    const el = this.labelRefs.get(id);
    if (el) {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    }
    const line = this.leaderLineRefs.get(id);
    if (line) {
      line.style.opacity = '0';
    }
    this.labelSmoothState.delete(id);
  }

  private updateLabels() {
    if (!this.showLabels) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;

    const camera = this.cameraRig.camera;
    const compact = width < 640;
    const anchors: LabelAnchorInput[] = [];
    const targetOpacity = new Map<string, string>();
    const activeIds = new Set<string>();

    const starId = this.currentSystem.star.id;
    const starEl = this.labelRefs.get(starId);
    if (starEl) {
      _projVec.set(0, this.currentSystem.star.visualRadius + 1.4, 0).project(camera);
      const visible =
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        Math.abs(_projVec.x) <= 1.04 &&
        Math.abs(_projVec.y) <= 1.04;
      if (visible) {
        const sx = (_projVec.x * 0.5 + 0.5) * width;
        const sy = (-_projVec.y * 0.5 + 0.5) * height;
        const size = this.labelSizes.get(starId) ?? { width: 64, height: 20 };
        anchors.push({
          id: starId,
          anchorX: sx,
          anchorY: sy,
          width: size.width,
          height: size.height,
          priority: this.focusedBodyId === starId ? 100 : 85,
          preferredOffsetY: compact ? -14 : -18,
        });
        targetOpacity.set(starId, this.focusedBodyId === starId ? '1' : '0.88');
        activeIds.add(starId);
      } else {
        this.hideLabelAndLeader(starId);
      }
    }

    for (const p of this.planetRuntimes) {
      const pId = p.def.id;
      const isFocused = pId === this.focusedBodyId;
      const isHovered = pId === this.hoveredBodyId;
      const el = this.labelRefs.get(pId);

      if (el) {
        _projVec.copy(p.worldPos);
        _projVec.y += p.def.visualRadius + 0.85;
        _projVec.project(camera);

        const inFrustum =
          _projVec.z >= -1 &&
          _projVec.z <= 1 &&
          Math.abs(_projVec.x) <= 1.05 &&
          Math.abs(_projVec.y) <= 1.05;

        if (inFrustum) {
          const sx = (_projVec.x * 0.5 + 0.5) * width;
          const sy = (-_projVec.y * 0.5 + 0.5) * height;
          const size =
            this.labelSizes.get(pId) ?? { width: compact ? 52 : 68, height: compact ? 18 : 20 };
          anchors.push({
            id: pId,
            anchorX: sx,
            anchorY: sy,
            width: size.width,
            height: size.height,
            priority: isFocused
              ? 100
              : isHovered
                ? 92
                : p.def.habitability === 'habitable'
                  ? 70
                  : 50,
            preferredOffsetY: compact ? -14 : -18,
          });
          targetOpacity.set(pId, isFocused || isHovered ? '1' : compact ? '0.86' : '0.84');
          activeIds.add(pId);
        } else {
          this.hideLabelAndLeader(pId);
        }
      }

      for (const m of p.moons) {
        const mId = m.def.id;
        if (!isFocused) {
          this.hideLabelAndLeader(mId);
          continue;
        }
        const mEl = this.labelRefs.get(mId);
        if (!mEl) continue;

        m.mesh.getWorldPosition(_vec3A);
        _vec3A.y += m.def.radius + 0.45;
        _projVec.copy(_vec3A).project(camera);
        const inFrustum =
          _projVec.z >= -1 &&
          _projVec.z <= 1 &&
          Math.abs(_projVec.x) <= 1.02 &&
          Math.abs(_projVec.y) <= 1.02;

        if (inFrustum) {
          const sx = (_projVec.x * 0.5 + 0.5) * width;
          const sy = (-_projVec.y * 0.5 + 0.5) * height;
          const size = this.labelSizes.get(mId) ?? { width: 48, height: 17 };
          anchors.push({
            id: mId,
            anchorX: sx,
            anchorY: sy,
            width: size.width,
            height: size.height,
            priority: 30,
            preferredOffsetY: -12,
          });
          targetOpacity.set(mId, '0.78');
          activeIds.add(mId);
        } else {
          this.hideLabelAndLeader(mId);
        }
      }
    }

    const placed = layoutLabels(anchors, {
      viewportWidth: width,
      viewportHeight: height,
      obstacles: this.safeObstacles,
      padding: compact ? 6 : 10,
      compact,
    });

    for (const item of placed) {
      const el = this.labelRefs.get(item.id);
      if (!el) continue;

      const smoothed = this.reduceMotion
        ? { x: item.x, y: item.y }
        : smoothLabelPosition(
            this.labelSmoothState.get(item.id),
            item.x,
            item.y,
            compact ? 0.34 : 0.28,
            0.7,
            96,
          );
      this.labelSmoothState.set(item.id, smoothed);

      el.style.transform = `translate3d(${smoothed.x.toFixed(1)}px, ${smoothed.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.style.opacity = targetOpacity.get(item.id) ?? '0.82';
      el.style.pointerEvents = 'auto';

      const line = this.leaderLineRefs.get(item.id);
      if (line) {
        const dist = Math.hypot(smoothed.x - item.anchorX, smoothed.y - item.anchorY);
        if (dist > (compact ? 17 : 22)) {
          line.setAttribute('x1', item.anchorX.toFixed(1));
          line.setAttribute('y1', item.anchorY.toFixed(1));
          line.setAttribute('x2', smoothed.x.toFixed(1));
          line.setAttribute('y2', smoothed.y.toFixed(1));
          line.style.opacity = item.id === this.focusedBodyId ? '0.68' : '0.38';
        } else {
          line.style.opacity = '0';
        }
      }
    }

    this.labelRefs.forEach((_el, id) => {
      if (!activeIds.has(id)) {
        this.hideLabelAndLeader(id);
      }
    });
  }

  private emitTelemetry(force = false) {
    const now = performance.now();
    if (!force && now - this.lastTelemetryEmitMs < 130) return;
    this.lastTelemetryEmitMs = now;

    const targetId = this.focusedBodyId ?? this.currentSystem.star.id;
    const planetRuntime = this.planetRuntimes.find((p) => p.def.id === targetId);

    if (planetRuntime) {
      const apsides = computeApsidesAU(
        planetRuntime.def.orbit.semiMajorAxisAU,
        planetRuntime.def.orbit.eccentricity,
      );
      this.callbacks.onTelemetryUpdate({
        epochDays: this.epochDays,
        epochDateLabel: formatEpochDate(this.epochDays),
        bodyId: planetRuntime.def.id,
        distanceAU: planetRuntime.lastDistanceAU,
        velocityKmS: planetRuntime.lastVelocityKmS,
        trueAnomalyDeg: THREE.MathUtils.radToDeg(planetRuntime.lastTrueAnomalyRad),
        phasePct: planetRuntime.lastPhase * 100,
        perihelionAU: apsides.perihelionAU,
        aphelionAU: apsides.aphelionAU,
        lightTimeMinutes: computeLightTimeMinutes(planetRuntime.lastDistanceAU),
      });
    } else {
      this.callbacks.onTelemetryUpdate({
        epochDays: this.epochDays,
        epochDateLabel: formatEpochDate(this.epochDays),
        bodyId: this.currentSystem.star.id,
        distanceAU: 0,
        velocityKmS: 0,
        trueAnomalyDeg: 0,
        phasePct: 0,
        perihelionAU: 0,
        aphelionAU: 0,
        lightTimeMinutes: 0,
      });
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDelta = (now - this.lastTimeMs) / 1000;
    const delta = Math.min(Math.max(rawDelta, 0.001), 0.12);
    this.lastTimeMs = now;
    this.elapsedSec += delta;

    if (this.isPlaying) {
      this.epochDays += this.timeScale * delta;
    }

    const animTime = this.reduceMotion ? this.elapsedSec * 0.15 : this.elapsedSec;
    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = animTime;
    }
    this.backdrop.update(animTime, delta, this.reduceMotion);

    if (this.asteroidBeltMesh && this.isPlaying && !this.reduceMotion) {
      this.asteroidBeltMesh.rotation.y += delta * 0.015 * Math.sign(this.timeScale || 1);
    }

    // Smoothly interpolate between compressed and log-AU orbital scaling
    if (Math.abs(this.scaleBlend - this.scaleTarget) > 0.0008) {
      this.scaleBlend = this.reduceMotion
        ? this.scaleTarget
        : THREE.MathUtils.damp(this.scaleBlend, this.scaleTarget, 6.2, delta);
      if (Math.abs(this.scaleBlend - this.scaleTarget) <= 0.001) {
        this.scaleBlend = this.scaleTarget;
      }
      this.syncHabitableZoneGeometry();
    }

    this.updateOrbits(delta);

    const trackedRuntime = this.focusedBodyId
      ? this.planetRuntimes.find((p) => p.def.id === this.focusedBodyId)
      : undefined;
    const missionTracking =
      this.focusedMissionPlanetId && this.showMissions
        ? this.missionMarkers.getSlotTracking(this.focusedMissionPlanetId)
        : null;
    this.cameraRig.update(
      delta,
      this.reduceMotion,
      trackedRuntime,
      this.systemGroup,
      this.backdrop.group,
      missionTracking,
    );

    this.renderActivePath();
    if (this.diagnosticsEnabled) {
      this.diagFrameCount += 1;
      this.diagAccumSec += rawDelta > 0 ? Math.min(rawDelta, 1) : 0;
      if (this.diagAccumSec >= 0.5) {
        this.diagFps = Math.round(this.diagFrameCount / this.diagAccumSec);
        this.diagFrameCount = 0;
        this.diagAccumSec = 0;
      }
    }
    this.updateLabels();
    this.emitTelemetry(false);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const pr = this.getEffectivePixelRatio();
    this.cameraRig.resize(width, height);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);
    this.postPipeline.resize(width, height, pr);
    this.backdrop.setPixelRatio(pr);
    this.labelSmoothState.clear();
  }

  private getRaycastHit(
    clientX: number,
    clientY: number,
  ): { bodyId: string; isMissionMarker: boolean } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_pointer, this.cameraRig.camera);

    const missionTargets = this.missionMarkers.getHitTargets();
    if (missionTargets.length > 0) {
      const mHits = this.raycaster.intersectObjects(missionTargets, false);
      if (mHits.length > 0) {
        const bodyId = mHits[0].object.userData?.bodyId as string | undefined;
        if (bodyId) {
          return { bodyId, isMissionMarker: true };
        }
      }
    }

    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (hits.length > 0) {
      const bodyId = hits[0].object.userData?.bodyId as string | undefined;
      if (bodyId) {
        return { bodyId, isMissionMarker: false };
      }
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 55) return;
    this.lastHoverCheck = now;

    const hit = this.getRaycastHit(e.clientX, e.clientY);
    const hitId = hit?.bodyId ?? null;
    if (hitId !== this.hoveredBodyId) {
      this.hoveredBodyId = hitId;
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';

      for (const p of this.planetRuntimes) {
        if (p.def.id !== this.focusedBodyId) {
          const hovered = p.def.id === hitId;
          (p.selectionRing.material as THREE.MeshBasicMaterial).opacity = hovered ? 0.55 : 0.0;
          p.selectionRing.visible = hovered;
        }
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    if (Math.hypot(dx, dy) > 6) return;

    const hit = this.getRaycastHit(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.isMissionMarker) {
      this.focusSpacecraft(hit.bodyId);
    } else {
      this.focusBody(hit.bodyId);
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    dom.style.cursor = 'grab';
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.postPipeline.dispose();
    this.clearCurrentSystem();
    this.backdrop.dispose();
    disposeAllCachedTextures();

    if (this.envTarget) {
      this.envTarget.dispose();
      this.envTarget = null;
    }
    this.scene.environment = null;
    this.cameraRig.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
