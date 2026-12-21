export type PlanetKind =
  | 'terrestrial'
  | 'volcanic'
  | 'arid'
  | 'ocean'
  | 'ice'
  | 'gas-giant'
  | 'ice-giant'
  | 'sub-neptune';

export type StarSpectralClass = 'G2V' | 'M8V' | 'M1V' | 'M5.5Ve';

export type HabitabilityStatus = 'habitable' | 'inner-edge' | 'outer-edge' | 'too-hot' | 'too-cold';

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
  orbitalPeriodDays: number;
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
  /** Visual radius in Three.js units */
  visualRadius: number;
  /** Physical radius relative to Earth radii */
  radiusEarth: number;
  /** Physical mass relative to Earth masses */
  massEarth: number;
  /** Equilibrium or mean surface temperature in Kelvin */
  temperatureK: number;
  /** Axial tilt (obliquity) in degrees */
  axialTiltDeg: number;
  /** Sidereal rotation period in hours (negative = retrograde) */
  rotationPeriodHours: number;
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
  /** Optional planetary ring system */
  rings?: RingDefinition;
  /** Keplerian orbital elements */
  orbit: OrbitalElements;
  /** Orbiting natural satellites */
  moons: MoonDefinition[];
  /** Habitability assessment relative to host star */
  habitability: HabitabilityStatus;
  /** Concise scientific summary for telemetry card */
  summary: string;
  /** Discovery year or note */
  discovery: string;
  /** Notable physical/orbital feature */
  notable: string;
}

export interface StarDefinition {
  id: string;
  name: string;
  spectralClass: StarSpectralClass;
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
