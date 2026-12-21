import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computeApsidesAU,
  computeHabitableZoneAU,
  computeLightTimeMinutes,
  computeOrbitalPosition,
  formatEpochDate,
  generateOrbitCurvePoints,
  MAX_EPOCH_DAYS,
  MIN_EPOCH_DAYS,
} from '../simulation/orbitalMath';
import type {
  HabitableZoneMode,
  LiveTelemetrySnapshot,
  MoonDefinition,
  PlanetDefinition,
  StarSystemDefinition,
} from '../types/orrery';
import {
  layoutLabels,
  smoothLabelPosition,
  type LabelAnchorInput,
  type Rect,
} from '../utils/labelLayout';
import {
  createAtmosphereMaterial,
  createHabitableZoneMaterial,
  createStarSurfaceMaterial,
} from './shaders';
import {
  createCloudTexture,
  createOrreryCompassTexture,
  createPlanetTextures,
  createRingTexture,
  createStarGlowTexture,
} from './textures';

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
  onTelemetryUpdate: (snapshot: LiveTelemetrySnapshot) => void;
  onContextLost: (lost: boolean) => void;
  onLabelsReady: (labels: LabelDescriptor[]) => void;
}

interface MoonRuntime {
  def: MoonDefinition;
  group: THREE.Group;
  mesh: THREE.Mesh;
}

interface PlanetRuntime {
  def: PlanetDefinition;
  rootGroup: THREE.Group;
  tiltGroup: THREE.Group;
  surfaceMesh: THREE.Mesh;
  cloudMesh?: THREE.Mesh;
  hitMesh: THREE.Mesh;
  orbitLine: THREE.Line;
  orbitBaseMaterial: THREE.LineBasicMaterial;
  selectionRing: THREE.Mesh;
  moons: MoonRuntime[];
  worldPos: THREE.Vector3;
  prevWorldPos: THREE.Vector3;
  lastDistanceAU: number;
  lastVelocityKmS: number;
  lastTrueAnomalyRad: number;
  lastPhase: number;
}

// Module-scope reusable scratch math objects (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyEuler = new THREE.Euler();
const _dummyScale = new THREE.Vector3();
const _dummyColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/** Builds a radial-UV annulus geometry so ring textures map 0 (inner) -> 1 (outer) cleanly. */
function createRadialRingGeometry(
  innerRadius: number,
  outerRadius: number,
  segments = 96,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const uCoord = i / segments;

    // Inner vertex
    positions.push(cos * innerRadius, 0, sin * innerRadius);
    uvs.push(0, uCoord);

    // Outer vertex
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
function createHabitableZoneGeometry(
  innerRadius: number,
  outerRadius: number,
  segments = 128,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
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

export class OrreryEngine {
  private container: HTMLElement;
  private callbacks: OrreryCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private starFieldGroup: THREE.Group;
  private systemGroup: THREE.Group;
  private orreryFrameGroup: THREE.Group;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private hzMesh: THREE.Mesh | null = null;
  private starMaterial: THREE.ShaderMaterial | null = null;
  private starLight: THREE.PointLight;
  private asteroidBeltMesh: THREE.InstancedMesh | null = null;
  private planetRuntimes: PlanetRuntime[] = [];
  private hitTargets: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();

  private currentSystem: StarSystemDefinition;
  private focusedBodyId: string | null = null;
  private hoveredBodyId: string | null = null;
  private epochDays = 0;
  private timeScale = 12;
  private isPlaying = true;
  private showOrbits = true;
  private showLabels = true;
  private showHabitableZone = true;
  private hzMode: HabitableZoneMode = 'conservative';
  private reduceMotion = false;

  // Camera transition state
  private transitionActive = false;
  private desiredCamOffset = new THREE.Vector3();
  private desiredTarget = new THREE.Vector3();
  private desiredCamPos = new THREE.Vector3();
  private followTrackingBody = false;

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

  // Resource tracking for clean disposal on system switch
  private disposableResources: Array<{ dispose: () => void }> = [];
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialSystem: StarSystemDefinition,
    callbacks: OrreryCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentSystem = initialSystem;
    this.timeScale = initialSystem.defaultTimeScale;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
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

    this.maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05070c');
    this.scene.fog = new THREE.FogExp2('#05070c', 0.0014);

    // Studio environment reflection for metallic brass orrery rings & specular highlights
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 1600);
    this.camera.position.set(...initialSystem.defaultCameraPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 260;
    this.controls.enablePan = true;

    this.controls.addEventListener('start', () => {
      // User took manual control — immediately cancel scripted fly-to so camera never fights drag
      this.transitionActive = false;
    });

    // Warm/Cool astronomical lighting rig
    const hemiLight = new THREE.HemisphereLight('#8eaad9', '#1e1926', 0.36);
    this.scene.add(hemiLight);

    // Soft cool rim directional fill for night-side relief reading
    const rimLight = new THREE.DirectionalLight('#6488b3', 0.32);
    rimLight.position.set(-80, 60, -100);
    this.scene.add(rimLight);

    // Central star point light (updated tint per system)
    this.starLight = new THREE.PointLight('#ffe4b5', 2.8, 0, 0.14);
    this.starLight.position.set(0, 0, 0);
    this.scene.add(this.starLight);

    this.starFieldGroup = this.buildStarfield();
    this.scene.add(this.starFieldGroup);

    this.orreryFrameGroup = new THREE.Group();
    this.scene.add(this.orreryFrameGroup);

    this.systemGroup = new THREE.Group();
    this.scene.add(this.systemGroup);

    this.loadSystem(initialSystem, false);

    // Pre-warm shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastTimeMs = performance.now();
    this.emitTelemetry(true);
    this.tick();
  }

  private buildStarfield(): THREE.Group {
    const group = new THREE.Group();
    const count = 2400;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const spectralPalette = [
      new THREE.Color('#c8dcff'), // B/A blue-white
      new THREE.Color('#f4f7ff'), // F white
      new THREE.Color('#fff2d6'), // G pale yellow
      new THREE.Color('#ffd3a8'), // K pale orange
      new THREE.Color('#ffb394'), // M soft amber-red
    ];

    for (let i = 0; i < count; i += 1) {
      // Deterministic pseudo-random distribution on outer sphere
      const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
      const s2 = Math.sin(i * 78.233 + 1.5432) * 23421.631;
      const s3 = Math.sin(i * 39.425 + 9.281) * 52913.124;
      const u = s1 - Math.floor(s1);
      const v = s2 - Math.floor(s2);
      const w = s3 - Math.floor(s3);

      const theta = u * Math.PI * 2;
      // Slightly concentrate some stars near a tilted galactic plane band
      const isBand = i < 800;
      const phi = isBand
        ? Math.PI / 2 + (v - 0.5) * 0.42
        : Math.acos(2 * v - 1);
      const r = 340 + w * 260;

      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.cos(phi);
      const z = r * Math.sin(phi) * Math.sin(theta);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const tint = spectralPalette[i % spectralPalette.length];
      const brightness = 0.5 + 0.5 * (Math.sin(i * 3.17) * 0.5 + 0.5);
      colors[i * 3] = tint.r * brightness;
      colors[i * 3 + 1] = tint.g * brightness;
      colors[i * 3 + 2] = tint.b * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.55,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    const points = new THREE.Points(geo, mat);
    points.rotation.z = 0.42; // Galactic tilt
    group.add(points);
    return group;
  }

  private clearCurrentSystem() {
    this.systemGroup.clear();
    this.orreryFrameGroup.clear();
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

  private trackDisposable<T extends { dispose: () => void }>(item: T): T {
    this.disposableResources.push(item);
    return item;
  }

  public loadSystem(system: StarSystemDefinition, animateCamera = true) {
    this.clearCurrentSystem();
    this.currentSystem = system;
    this.epochDays = 0;
    this.timeScale = system.defaultTimeScale;
    this.focusedBodyId = null;
    this.hoveredBodyId = null;
    this.followTrackingBody = false;

    this.starLight.color.set(system.star.color);
    this.starLight.intensity = system.id === 'solar-system' ? 2.9 : 2.5;

    // 1. Precision Orrery Astrometric Ecliptic Frame (metallic brass + compass dial)
    const compassOuter = system.eclipticRadius;
    const compassInner = system.eclipticRadius - 7.8;
    const compassTex = this.trackDisposable(createOrreryCompassTexture(this.maxAnisotropy));
    const compassGeo = this.trackDisposable(
      new THREE.PlaneGeometry(compassOuter * 2.1, compassOuter * 2.1),
    );
    const compassMat = this.trackDisposable(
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
    this.orreryFrameGroup.add(compassMesh);

    // Subtle metallic brushed brass outer bezel torus
    const brassMat = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#b89452',
        metalness: 0.88,
        roughness: 0.28,
      }),
    );
    const outerRingGeo = this.trackDisposable(new THREE.TorusGeometry(compassInner + 3.2, 0.22, 12, 128));
    const outerRingMesh = new THREE.Mesh(outerRingGeo, brassMat);
    outerRingMesh.rotation.x = Math.PI / 2;
    outerRingMesh.position.y = -0.38;
    this.orreryFrameGroup.add(outerRingMesh);

    // Subtle dark titanium vernal-equinox cross-hairs (0° / 90° / 180° / 270°)
    const axisMat = this.trackDisposable(
      new THREE.LineBasicMaterial({
        color: '#536885',
        transparent: true,
        opacity: 0.24,
      }),
    );
    for (const angleDeg of [0, 90]) {
      const rad = (angleDeg * Math.PI) / 180;
      const pts = [
        new THREE.Vector3(Math.cos(rad) * system.star.visualRadius * 1.8, -0.34, Math.sin(rad) * system.star.visualRadius * 1.8),
        new THREE.Vector3(Math.cos(rad) * (compassInner + 3.0), -0.34, Math.sin(rad) * (compassInner + 3.0)),
      ];
      const lineGeo = this.trackDisposable(new THREE.BufferGeometry().setFromPoints(pts));
      this.orreryFrameGroup.add(new THREE.Line(lineGeo, axisMat));
      const ptsOpp = [
        new THREE.Vector3(-Math.cos(rad) * system.star.visualRadius * 1.8, -0.34, -Math.sin(rad) * system.star.visualRadius * 1.8),
        new THREE.Vector3(-Math.cos(rad) * (compassInner + 3.0), -0.34, -Math.sin(rad) * (compassInner + 3.0)),
      ];
      const lineGeoOpp = this.trackDisposable(new THREE.BufferGeometry().setFromPoints(ptsOpp));
      this.orreryFrameGroup.add(new THREE.Line(lineGeoOpp, axisMat));
    }

    // 2. Multi-part Host Star Group
    const starGroup = new THREE.Group();
    const starGeo = this.trackDisposable(new THREE.SphereGeometry(system.star.visualRadius, 48, 36));
    this.starMaterial = this.trackDisposable(
      createStarSurfaceMaterial(system.star.color, system.star.coronaColor),
    );
    const starMesh = new THREE.Mesh(starGeo, this.starMaterial);
    starMesh.userData = { bodyId: system.star.id };
    starGroup.add(starMesh);
    this.hitTargets.push(starMesh);

    // Inner Fresnel chromosphere halo
    const starAtmoGeo = this.trackDisposable(
      new THREE.SphereGeometry(system.star.visualRadius * 1.12, 36, 28),
    );
    const starAtmoMat = this.trackDisposable(
      createAtmosphereMaterial(system.star.coronaColor, 0.85),
    );
    starGroup.add(new THREE.Mesh(starAtmoGeo, starAtmoMat));

    // Outer additive corona glow sprite
    const glowTex = this.trackDisposable(createStarGlowTexture(system.star.coronaColor));
    const glowMat = this.trackDisposable(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffffff',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9,
      }),
    );
    const glowSprite = new THREE.Sprite(glowMat);
    const glowSize = system.star.visualRadius * 4.8;
    glowSprite.scale.set(glowSize, glowSize, 1);
    starGroup.add(glowSprite);

    // Precision brass equatorial gimbal collar around the star
    const collarGeo = this.trackDisposable(
      new THREE.TorusGeometry(system.star.visualRadius * 1.38, 0.08, 10, 64),
    );
    const collarMesh = new THREE.Mesh(collarGeo, brassMat);
    collarMesh.rotation.x = Math.PI / 2;
    starGroup.add(collarMesh);

    this.systemGroup.add(starGroup);

    // 3. Habitable Zone Annulus (Kopparapu 2013/2014)
    const hzAU = computeHabitableZoneAU(
      system.star.luminositySolar,
      system.star.temperatureK,
      this.hzMode,
    );
    const hzInner = Math.max(system.star.visualRadius * 1.55, system.hzVisualMapper(hzAU.innerAU));
    const hzOuter = Math.max(hzInner + 2.5, system.hzVisualMapper(hzAU.outerAU));
    const hzGeo = this.trackDisposable(createHabitableZoneGeometry(hzInner, hzOuter, 128));
    const hzMat = this.trackDisposable(createHabitableZoneMaterial());
    this.hzMesh = new THREE.Mesh(hzGeo, hzMat);
    this.hzMesh.position.y = -0.18;
    this.hzMesh.visible = this.showHabitableZone;
    this.systemGroup.add(this.hzMesh);

    // 4. Optional Asteroid Belt (Solar System)
    if (system.asteroidBelt) {
      const belt = system.asteroidBelt;
      const rockGeo = this.trackDisposable(new THREE.DodecahedronGeometry(0.18, 0));
      const rockMat = this.trackDisposable(
        new THREE.MeshStandardMaterial({
          color: '#b8b0a3',
          roughness: 0.92,
          metalness: 0.06,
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

        const radius = belt.innerVisualRadius + rRand * (belt.outerVisualRadius - belt.innerVisualRadius);
        const angle = aRand * Math.PI * 2;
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
      this.asteroidBeltMesh = inst;
      this.systemGroup.add(inst);
    }

    // 5. Build Planets, Orbits, Rings, Atmospheres, and Moons
    for (const pDef of system.planets) {
      const runtime = this.buildPlanet(pDef);
      this.planetRuntimes.push(runtime);
      this.systemGroup.add(runtime.orbitLine);
      this.systemGroup.add(runtime.rootGroup);
    }

    // Position everything initially at epoch 0
    this.updateOrbits(0);
    for (const p of this.planetRuntimes) {
      p.prevWorldPos.copy(p.worldPos);
    }

    // Reset camera framing
    const [cx, cy, cz] = system.defaultCameraPos;
    if (animateCamera) {
      this.desiredCamPos.set(cx, cy, cz);
      this.desiredTarget.set(0, 0, 0);
      this.transitionActive = true;
    } else {
      this.camera.position.set(cx, cy, cz);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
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
    this.callbacks.onSelectBody(null);
    this.emitTelemetry(true);
  }

  private buildPlanet(def: PlanetDefinition): PlanetRuntime {
    // Orbit curve line
    const curvePts = generateOrbitCurvePoints(def.orbit, 160).map(
      ([x, y, z]) => new THREE.Vector3(x, y, z),
    );
    const orbitGeo = this.trackDisposable(new THREE.BufferGeometry().setFromPoints(curvePts));
    const orbitMat = this.trackDisposable(
      new THREE.LineBasicMaterial({
        color: def.orbitColor,
        transparent: true,
        opacity: def.habitability === 'habitable' ? 0.52 : 0.3,
      }),
    );
    const orbitLine = new THREE.Line(orbitGeo, orbitMat);
    orbitLine.visible = this.showOrbits;

    // Root positioned along orbit
    const rootGroup = new THREE.Group();

    // Tilted axial frame
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = THREE.MathUtils.degToRad(def.axialTiltDeg);
    rootGroup.add(tiltGroup);

    // Procedural PBR textures
    const { map, bumpMap } = createPlanetTextures(def, this.maxAnisotropy);
    this.trackDisposable(map);
    this.trackDisposable(bumpMap);

    const surfaceGeo = this.trackDisposable(new THREE.SphereGeometry(def.visualRadius, 40, 28));
    const isGas = def.kind === 'gas-giant' || def.kind === 'ice-giant' || def.kind === 'sub-neptune';
    const surfaceMat = this.trackDisposable(
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: isGas ? 0.01 : 0.06,
        roughness: isGas ? 0.88 : def.kind === 'ocean' ? 0.58 : 0.84,
        metalness: 0.02,
        envMapIntensity: 0.24,
      }),
    );
    const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
    tiltGroup.add(surfaceMesh);

    // Optional cloud layer
    let cloudMesh: THREE.Mesh | undefined;
    if (def.palette.clouds) {
      const cloudTex = this.trackDisposable(createCloudTexture(def.id));
      const cloudGeo = this.trackDisposable(
        new THREE.SphereGeometry(def.visualRadius * 1.028, 32, 22),
      );
      const cloudMat = this.trackDisposable(
        new THREE.MeshStandardMaterial({
          map: cloudTex,
          transparent: true,
          opacity: def.id === 'venus' ? 0.65 : 0.55,
          roughness: 0.92,
          envMapIntensity: 0.2,
          depthWrite: false,
        }),
      );
      cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
      tiltGroup.add(cloudMesh);
    }

    // Optional Fresnel atmospheric rim shell
    if (def.atmosphereIntensity > 0 && def.palette.atmosphere) {
      const atmoGeo = this.trackDisposable(
        new THREE.SphereGeometry(def.visualRadius * 1.09, 32, 22),
      );
      const atmoMat = this.trackDisposable(
        createAtmosphereMaterial(def.palette.atmosphere, def.atmosphereIntensity),
      );
      const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
      atmoMesh.renderOrder = 2;
      tiltGroup.add(atmoMesh);
    }

    // Optional Planetary Rings (Saturn, Uranus, Proxima c)
    if (def.rings) {
      const ringTex = this.trackDisposable(createRingTexture(def.rings, this.maxAnisotropy));
      const ringGeo = this.trackDisposable(
        createRadialRingGeometry(
          def.visualRadius * def.rings.innerScale,
          def.visualRadius * def.rings.outerScale,
          108,
        ),
      );
      const ringMat = this.trackDisposable(
        new THREE.MeshStandardMaterial({
          map: ringTex,
          transparent: true,
          opacity: 0.95,
          roughness: 0.88,
          metalness: 0.02,
          envMapIntensity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.renderOrder = 3;
      tiltGroup.add(ringMesh);
    }

    // Subtle hover reticle ring (hidden during close-up focus so planetary rings stay unobstructed)
    const selGeo = this.trackDisposable(
      new THREE.RingGeometry(def.visualRadius * 1.32, def.visualRadius * 1.37, 64),
    );
    const selMat = this.trackDisposable(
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
    rootGroup.add(selectionRing);

    // Invisible slightly padded hit sphere for forgiving raycasting
    const hitGeo = this.trackDisposable(
      new THREE.SphereGeometry(Math.max(def.visualRadius * 1.65, 1.8), 16, 12),
    );
    const hitMat = this.trackDisposable(
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData = { bodyId: def.id };
    rootGroup.add(hitMesh);
    this.hitTargets.push(hitMesh);

    // Moons
    const moons: MoonRuntime[] = [];
    for (const mDef of def.moons) {
      const mGroup = new THREE.Group();
      const mOrbitPts: THREE.Vector3[] = [];
      const segs = 64;
      const incRad = THREE.MathUtils.degToRad(mDef.inclinationDeg);
      for (let i = 0; i <= segs; i += 1) {
        const a = (i / segs) * Math.PI * 2;
        const mx = Math.cos(a) * mDef.visualDistance;
        const mz = Math.sin(a) * mDef.visualDistance;
        const my = mz * Math.sin(incRad);
        mOrbitPts.push(new THREE.Vector3(mx, my, mz * Math.cos(incRad)));
      }
      const mLineGeo = this.trackDisposable(new THREE.BufferGeometry().setFromPoints(mOrbitPts));
      const mLineMat = this.trackDisposable(
        new THREE.LineBasicMaterial({
          color: '#8ca1bd',
          transparent: true,
          opacity: 0.2,
        }),
      );
      mGroup.add(new THREE.Line(mLineGeo, mLineMat));

      const mGeo = this.trackDisposable(new THREE.SphereGeometry(mDef.radius, 18, 14));
      const mMat = this.trackDisposable(
        new THREE.MeshStandardMaterial({
          color: mDef.color,
          roughness: 0.88,
          metalness: 0.04,
        }),
      );
      const mMesh = new THREE.Mesh(mGeo, mMat);
      mGroup.add(mMesh);
      rootGroup.add(mGroup);
      moons.push({ def: mDef, group: mGroup, mesh: mMesh });
    }

    return {
      def,
      rootGroup,
      tiltGroup,
      surfaceMesh,
      cloudMesh,
      hitMesh,
      orbitLine,
      orbitBaseMaterial: orbitMat,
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
    this.controls.enableDamping = !this.isSoftwareGl && !reduced;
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

  public setHabitableZoneMode(mode: HabitableZoneMode) {
    if (this.hzMode === mode) return;
    this.hzMode = mode;
    if (!this.hzMesh) return;
    const system = this.currentSystem;
    const hzAU = computeHabitableZoneAU(
      system.star.luminositySolar,
      system.star.temperatureK,
      this.hzMode,
    );
    const hzInner = Math.max(system.star.visualRadius * 1.55, system.hzVisualMapper(hzAU.innerAU));
    const hzOuter = Math.max(hzInner + 2.5, system.hzVisualMapper(hzAU.outerAU));
    const nextGeo = this.trackDisposable(createHabitableZoneGeometry(hzInner, hzOuter, 128));
    this.hzMesh.geometry.dispose();
    this.hzMesh.geometry = nextGeo;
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
   * Renders synchronously and immediately copies pixels onto a temporary 2D canvas
   * inside the same synchronous turn so async toBlob() never reads a cleared WebGL buffer.
   */
  public captureFrame(watermark?: CaptureWatermark): Promise<Blob | null> {
    if (this.disposed) return Promise.resolve(null);
    const srcCanvas = this.renderer.domElement;
    const width = srcCanvas.width;
    const height = srcCanvas.height;
    if (width <= 0 || height <= 0) return Promise.resolve(null);

    // Synchronous render + immediate 2D copy before returning control to the event loop
    this.renderer.render(this.scene, this.camera);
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

      // Subtle dark scrim for guaranteed readability over bright stars or rings
      const boxW = Math.round(270 * scale);
      const boxH = Math.round(58 * scale);
      ctx.fillStyle = 'rgba(5, 7, 12, 0.72)';
      ctx.fillRect(width - padX - boxW, height - padY - boxH, boxW, boxH);

      // Brass accent hairline along bottom edge of badge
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

    // Update orbit highlight emphasis (hide thick selection ring during focus so rings stay clean)
    for (const p of this.planetRuntimes) {
      const isActive = p.def.id === bodyId;
      p.orbitBaseMaterial.opacity = isActive
        ? 0.42
        : p.def.habitability === 'habitable'
          ? 0.52
          : 0.28;
      (p.selectionRing.material as THREE.MeshBasicMaterial).opacity = 0.0;
    }

    if (!bodyId) {
      this.followTrackingBody = false;
      this.desiredTarget.set(0, 0, 0);
      this.desiredCamPos.set(...this.currentSystem.defaultCameraPos);
      this.transitionActive = true;
      this.callbacks.onSelectBody(null);
      this.emitTelemetry(true);
      return;
    }

    if (bodyId === this.currentSystem.star.id) {
      this.followTrackingBody = false;
      const sr = this.currentSystem.star.visualRadius;
      this.desiredTarget.set(0, 0, 0);
      this.desiredCamPos.set(0, sr * 2.2, sr * 5.2);
      this.transitionActive = true;
      this.callbacks.onSelectBody(bodyId);
      this.emitTelemetry(true);
      return;
    }

    const runtime = this.planetRuntimes.find((p) => p.def.id === bodyId);
    if (!runtime) return;

    this.followTrackingBody = true;
    const r = runtime.def.visualRadius;
    const dist = runtime.def.rings ? r * 8.6 : Math.max(r * 6.0, 6.4);
    // Approach from sunlit side oblique angle so planet shows crisp crescent/gibbous phase
    _vec3A.copy(runtime.worldPos).normalize();
    if (_vec3A.lengthSq() < 0.001) _vec3A.set(1, 0, 0);
    // Perpendicular tangent offset
    _vec3B.set(-_vec3A.z, 0, _vec3A.x).normalize();

    this.desiredCamOffset
      .copy(_vec3A)
      .multiplyScalar(-dist * 0.48)
      .addScaledVector(_vec3B, dist * 0.82);
    this.desiredCamOffset.y = dist * 0.36;

    this.desiredTarget.copy(runtime.worldPos);
    this.desiredCamPos.copy(runtime.worldPos).add(this.desiredCamOffset);
    this.transitionActive = true;
    this.callbacks.onSelectBody(bodyId);
    this.emitTelemetry(true);
  }

  private updateOrbits(deltaSec: number) {
    const starMass = this.currentSystem.star.massSolar;

    for (const p of this.planetRuntimes) {
      p.prevWorldPos.copy(p.worldPos);

      const state = computeOrbitalPosition(p.def.orbit, this.epochDays, starMass);
      p.worldPos.set(state.x, state.y, state.z);
      p.rootGroup.position.copy(p.worldPos);

      p.lastDistanceAU = state.distanceAU;
      p.lastVelocityKmS = state.velocityKmS;
      p.lastTrueAnomalyRad = state.trueAnomalyRad;
      p.lastPhase = state.phase;

      // Spin planet along tilted axis (clamped readable visual rate)
      const spinDir = p.def.rotationPeriodHours >= 0 ? 1 : -1;
      const spinRate = 0.25 + (24 / Math.max(Math.abs(p.def.rotationPeriodHours), 8)) * 0.25;
      p.surfaceMesh.rotation.y += spinDir * spinRate * deltaSec;
      if (p.cloudMesh) {
        p.cloudMesh.rotation.y += spinDir * (spinRate * 1.18) * deltaSec;
      }

      // Orbit moons around parent planet using visually compressed period
      for (const m of p.moons) {
        const period = m.def.visualOrbitPeriodDays;
        const incRad = THREE.MathUtils.degToRad(m.def.inclinationDeg);
        const angle =
          THREE.MathUtils.degToRad(m.def.initialAngleDeg) +
          (this.epochDays / period) * Math.PI * 2;
        const mx = Math.cos(angle) * m.def.visualDistance;
        const mz = Math.sin(angle) * m.def.visualDistance;
        m.mesh.position.set(mx, mz * Math.sin(incRad), mz * Math.cos(incRad));
      }
    }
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

    const compact = width < 640;
    const anchors: LabelAnchorInput[] = [];
    const targetOpacity = new Map<string, string>();
    const activeIds = new Set<string>();

    // Star anchor
    const starId = this.currentSystem.star.id;
    const starEl = this.labelRefs.get(starId);
    if (starEl) {
      _projVec.set(0, this.currentSystem.star.visualRadius + 1.4, 0).project(this.camera);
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

    // Planet anchors (plus moon anchors ONLY when focused on their parent planet)
    for (const p of this.planetRuntimes) {
      const pId = p.def.id;
      const isFocused = pId === this.focusedBodyId;
      const isHovered = pId === this.hoveredBodyId;
      const el = this.labelRefs.get(pId);

      if (el) {
        _projVec.copy(p.worldPos);
        _projVec.y += p.def.visualRadius + 0.85;
        _projVec.project(this.camera);

        const inFrustum =
          _projVec.z >= -1 &&
          _projVec.z <= 1 &&
          Math.abs(_projVec.x) <= 1.05 &&
          Math.abs(_projVec.y) <= 1.05;

        if (inFrustum) {
          const sx = (_projVec.x * 0.5 + 0.5) * width;
          const sy = (-_projVec.y * 0.5 + 0.5) * height;
          const size = this.labelSizes.get(pId) ?? { width: compact ? 52 : 68, height: compact ? 18 : 20 };
          anchors.push({
            id: pId,
            anchorX: sx,
            anchorY: sy,
            width: size.width,
            height: size.height,
            priority: isFocused ? 100 : isHovered ? 92 : p.def.habitability === 'habitable' ? 70 : 50,
            preferredOffsetY: compact ? -14 : -18,
          });
          targetOpacity.set(pId, isFocused || isHovered ? '1' : compact ? '0.86' : '0.84');
          activeIds.add(pId);
        } else {
          this.hideLabelAndLeader(pId);
        }
      }

      // Moon labels strictly hidden in Overview and unfocused planets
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
        _projVec.copy(_vec3A).project(this.camera);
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

    // Hide any stray registered label elements not active this frame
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

    // Advance orbital clock
    if (this.isPlaying) {
      this.epochDays += this.timeScale * delta;
    }

    // Update animated star shader (subtle under reduceMotion)
    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = this.reduceMotion
        ? this.elapsedSec * 0.15
        : this.elapsedSec;
    }

    // Slow ambient rotation on asteroid belt
    if (this.asteroidBeltMesh && this.isPlaying && !this.reduceMotion) {
      this.asteroidBeltMesh.rotation.y += delta * 0.015 * Math.sign(this.timeScale || 1);
    }

    // Update planetary & lunar Keplerian positions
    this.updateOrbits(this.isPlaying ? delta : 0);

    // Track focused planet by adding its orbital displacement delta to both camera & target
    if (this.followTrackingBody && this.focusedBodyId) {
      const runtime = this.planetRuntimes.find((p) => p.def.id === this.focusedBodyId);
      if (runtime) {
        _vec3A.subVectors(runtime.worldPos, runtime.prevWorldPos);
        this.controls.target.add(_vec3A);
        this.camera.position.add(_vec3A);

        if (this.transitionActive) {
          this.desiredTarget.copy(runtime.worldPos);
          this.desiredCamPos.copy(runtime.worldPos).add(this.desiredCamOffset);
        }
      }
    }

    // Smooth exponential damping (or instant snap when reduceMotion is active)
    if (this.transitionActive) {
      if (this.reduceMotion) {
        this.controls.target.copy(this.desiredTarget);
        this.camera.position.copy(this.desiredCamPos);
        this.transitionActive = false;
      } else {
        const lambda = 4.6;
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.desiredTarget.x, lambda, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.desiredTarget.y, lambda, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.desiredTarget.z, lambda, delta);

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.desiredCamPos.x, lambda, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.desiredCamPos.y, lambda, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desiredCamPos.z, lambda, delta);

        const posDist = this.camera.position.distanceTo(this.desiredCamPos);
        const tgtDist = this.controls.target.distanceTo(this.desiredTarget);
        if (posDist < 0.08 && tgtDist < 0.05) {
          this.transitionActive = false;
        }
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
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
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.labelSmoothState.clear();
  }

  private getRaycastHit(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (hits.length > 0) {
      return (hits[0].object.userData?.bodyId as string) ?? null;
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

    const hitId = this.getRaycastHit(e.clientX, e.clientY);
    if (hitId !== this.hoveredBodyId) {
      this.hoveredBodyId = hitId;
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';

      for (const p of this.planetRuntimes) {
        if (p.def.id !== this.focusedBodyId) {
          (p.selectionRing.material as THREE.MeshBasicMaterial).opacity =
            p.def.id === hitId ? 0.55 : 0.0;
        }
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    if (Math.hypot(dx, dy) > 6) return; // Drag gesture, not click

    const hitId = this.getRaycastHit(e.clientX, e.clientY);
    if (hitId) {
      this.focusBody(hitId);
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

    this.clearCurrentSystem();
    this.starFieldGroup.traverse((obj) => {
      if (obj instanceof THREE.Points || obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          for (const mat of obj.material) mat.dispose();
        } else {
          obj.material.dispose();
        }
      }
    });
    this.starFieldGroup.clear();
    if (this.envTarget) {
      this.envTarget.dispose();
      this.envTarget = null;
    }
    this.scene.environment = null;
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
