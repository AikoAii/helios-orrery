export type PlanetKind =
  | 'terrestrial'
  | 'volcanic'
  | 'arid'
  | 'ocean'
  | 'ice'
  | 'gas-giant'
  | 'ice-giant'
  | 'sub-neptune';

export type StarSpectralClass = 'G2V' | 'K0V' | 'M1V' | 'M4.5V' | 'M5.5Ve' | 'M8V';

export type HabitabilityStatus = 'habitable' | 'inner-edge' | 'outer-edge' | 'too-hot' | 'too-cold';

export type HabitableZoneMode = 'conservative' | 'optimistic';

export type DistanceScaleMode = 'compressed' | 'log-au';

export type CameraPreset = 'ecliptic' | 'polar' | 'side';

export type MissionPhase =
  | 'pre-launch'
  | 'launch'
  | 'cruise'
  | 'flyby'
  | 'orbit'
  | 'surface'
  | 'extended'
  | 'completed';

export type TransitEventKind =
  | 'none'
  | 'transit'
  | 'occultation'
  | 'ascending-node'
  | 'descending-node';

export type VerificationStatus = 'confirmed' | 'candidate' | 'estimated';

export type DetectionMethod =
  | 'antiquity'
  | 'reference'
  | 'visual'
  | 'prediction'
  | 'transit'
  | 'radial-velocity';

export type InteriorLayerId =
  | 'inner-core'
  | 'outer-core'
  | 'core'
  | 'mantle'
  | 'metallic-hydrogen'
  | 'liquid-hydrogen'
  | 'ice-mantle'
  | 'crust'
  | 'ocean'
  | 'atmosphere';

export interface SourceReference {
  sourceName: string;
  sourceUrl: string;
  catalogYear: string;
  verifiedDate: string;
}

export interface AtmosphereGasEntry {
  gas: string;
  pct: number;
  trace?: boolean;
}

export interface InteriorLayer {
  layerId: InteriorLayerId;
  /** Fractional radius from center [0..1] (outer boundary of layer) */
  radiusFraction: number;
  color: string;
}

export interface MissionReference {
  id: string;
  name: string;
  agency: string;
  year: string;
}

export interface OrbitalElements {
  /** Semi-major axis in AU */
  semiMajorAxisAU: number;
  /** Visual semi-major axis radius in Three.js scene units (compressed for readability) */
  visualRadius: number;
  /** Orbital eccentricity (0 = circle, < 1 = ellipse) */
  eccentricity: number;
  /** Orbital inclination in degrees relative to reference plane */
  inclinationDeg: number;
  /** Longitude of ascending node in degrees */
  longitudeOfAscendingNodeDeg: number;
  /** Argument of periapsis in degrees */
  argumentOfPeriapsisDeg: number;
  /** Mean anomaly at epoch (J2026 / base epoch) in degrees */
  meanAnomalyAtEpochDeg: number;
  /** Sidereal orbital period in Earth days */
  orbitalPeriodDays: number;
}

export interface MoonDefinition {
  id: string;
  name: string;
  radius: number;
  visualDistance: number;
  /** True physical sidereal orbital period in Earth days (negative = retrograde) */
  orbitalPeriodDays: number;
  /** Visually compressed period used only by the 3D renderer for readable motion */
  visualOrbitPeriodDays: number;
  inclinationDeg: number;
  initialAngleDeg: number;
  color: string;
  accentColor: string;
}

export interface RingDefinition {
  innerScale: number;
  outerScale: number;
  tint: string;
  opacity: number;
  tiltDeg?: number;
  style: 'saturn' | 'uranus';
}

export interface PlanetDefinition {
  id: string;
  name: string;
  classification: string;
  kind: PlanetKind;
  status: VerificationStatus;
  massStatus?: VerificationStatus;
  /** Visual radius in Three.js units */
  visualRadius: number;
  /** Physical radius relative to Earth radii */
  radiusEarth: number;
  /** Physical mass relative to Earth masses */
  massEarth: number;
  /** Surface or 1-bar reference gravity in m/s² */
  gravityMS2: number;
  /** Mean surface pressure in bar (null for gas/ice giants with no solid surface) */
  surfacePressureBar: number | null;
  /** Equilibrium or mean surface temperature in Kelvin */
  temperatureK: number;
  /** Mean surface or 1-bar temperature in Celsius (when available) */
  surfaceTempMeanC?: number;
  /** Observed surface or upper-cloud temperature range [minC, maxC] */
  surfaceTempRangeC?: [number, number];
  /** Axial tilt (obliquity) in degrees */
  axialTiltDeg: number;
  /** Sidereal rotation period in hours (negative = retrograde) */
  rotationPeriodHours: number;
  /** Solar day length in hours (null when tidally locked or unmeasured) */
  solarDayHours: number | null;
  /** Visual palette for procedural canvas textures */
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    atmosphere?: string;
    clouds?: boolean;
  };
  /** Color used for the orbit line */
  orbitColor: string;
  /** Atmospheric rim scattering intensity (0 = none) */
  atmosphereIntensity: number;
  /** Atmospheric composition by volume (empty array = airless/unknown) */
  atmosphereComposition: AtmosphereGasEntry[];
  /** Approximate internal structure for 2D cutaway diagrams */
  interiorLayers: InteriorLayer[];
  /** Optional planetary ring system */
  rings?: RingDefinition;
  /** Keplerian orbital elements */
  orbit: OrbitalElements;
  /** Orbiting natural satellites */
  moons: MoonDefinition[];
  /** Habitability assessment relative to host star */
  habitability: HabitabilityStatus;
  /** Detection or discovery method */
  detectionMethod: DetectionMethod;
  /** Discovery year (null for antiquity / Earth reference) */
  discoveryYear: number | null;
  /** Discoverer credit */
  discoverer: string;
  /** Concise scientific summary (English baseline) */
  summary: string;
  /** Discovery year or note (English baseline) */
  discovery: string;
  /** Notable physical/orbital feature (English baseline) */
  notable: string;
  /** Real spacecraft/telescope missions associated with this world */
  missions: MissionReference[];
  /** Verified primary source references */
  sources: SourceReference[];
}

export interface StarDefinition {
  id: string;
  name: string;
  spectralClass: StarSpectralClass;
  status: VerificationStatus;
  /** Mass relative to Sun (used in vis-viva equation) */
  massSolar: number;
  /** Luminosity relative to Sun (used for habitable zone) */
  luminositySolar: number;
  /** Effective photosphere temperature in Kelvin */
  temperatureK: number;
  /** Physical radius in solar radii */
  radiusSolar: number;
  /** Visual radius in scene units */
  visualRadius: number;
  color: string;
  coronaColor: string;
  distanceLightYears: number;
  summary: string;
  sources: SourceReference[];
}

export interface AsteroidBeltConfig {
  innerVisualRadius: number;
  outerVisualRadius: number;
  count: number;
  thickness: number;
  color: string;
}

export interface StarSystemDefinition {
  id: string;
  name: string;
  shortName: string;
  constellation: string;
  distanceLabel: string;
  description: string;
  /** Visual mapping range in AU for rendering the habitable zone annulus */
  hzVisualMapper: (au: number) => number;
  star: StarDefinition;
  planets: PlanetDefinition[];
  asteroidBelt?: AsteroidBeltConfig;
  defaultCameraPos: [number, number, number];
  defaultTimeScale: number; // Earth days per real second
  maxTimeScale: number;
  eclipticRadius: number;
}

export interface OrbitalStatePoint {
  x: number;
  y: number;
  z: number;
  /** True anomaly in radians */
  trueAnomalyRad: number;
  /** Eccentric anomaly in radians */
  eccentricAnomalyRad: number;
  /** Current heliocentric distance in AU */
  distanceAU: number;
  /** Current orbital velocity in km/s (vis-viva) */
  velocityKmS: number;
  /** Fraction of orbit completed since periapsis [0..1) */
  phase: number;
}

export interface LiveTelemetrySnapshot {
  epochDays: number;
  epochDateLabel: string;
  bodyId: string;
  distanceAU: number;
  velocityKmS: number;
  trueAnomalyDeg: number;
  phasePct: number;
  perihelionAU: number;
  aphelionAU: number;
  lightTimeMinutes: number;
}

export interface TransitGeometryResult {
  kind: TransitEventKind;
  /** Projected perpendicular separation normalized by (R_star + R_planet) */
  impactParameter: number;
  /** True when planet lies on the observer side of the star plane */
  isFrontSide: boolean;
  /** Smallest angular distance to either orbital node in degrees [0..90] */
  nodeOffsetDeg: number;
  /** Nearest orbital node when within threshold */
  nearNode: 'ascending' | 'descending' | null;
}
