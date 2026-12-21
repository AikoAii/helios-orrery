import type {
  DetectionMethod,
  HabitabilityStatus,
  HabitableZoneMode,
  InteriorLayerId,
  VerificationStatus,
} from '../types/orrery';

export type Locale = 'id' | 'en';

export interface LocalizedSystemEntry {
  name: string;
  shortName: string;
  constellation: string;
  distanceLabel: string;
  description: string;
}

export interface LocalizedStarEntry {
  name: string;
  summary: string;
}

export interface LocalizedPlanetEntry {
  name: string;
  shortName: string;
  classification: string;
  summary: string;
  discovery: string;
  notable: string;
  sizeAnalogy: string;
  funFact: string;
  ringComposition?: string;
  uncertaintyNote?: string;
}

export interface LocalizedMoonEntry {
  name: string;
}

export interface TranslationDictionary {
  meta: {
    title: string;
    description: string;
  };
  language: {
    switchLabel: string;
    switchToId: string;
    switchToEn: string;
  };
  header: {
    overviewHint: string;
    epochLabel: string;
  };
  onboarding: {
    firstHint: string;
    dismissAria: string;
  };
  settings: {
    buttonLabel: string;
    title: string;
    reduceMotion: string;
    reduceMotionDesc: string;
    closeAria: string;
  };
  search: {
    buttonLabel: string;
    dialogAria: string;
    placeholder: string;
    noResults: string;
    footerHint: string;
    kindLabels: {
      system: string;
      star: string;
      planet: string;
      moon: string;
    };
  };
  share: {
    buttonLabel: string;
    title: string;
    closeAria: string;
    copyLink: string;
    linkCopied: string;
    linkError: string;
    includeWatermark: string;
    capturePng: string;
    captureSuccess: string;
    captureError: string;
  };
  contextLost: {
    title: string;
    message: string;
  };
  dock: {
    showControls: string;
    hideControls: string;
    showControlsAria: string;
    hideControlsAria: string;
    starSystemsAria: string;
    focusBodyAria: string;
    orbits: string;
    orbitsAria: string;
    labels: string;
    labelsAria: string;
    habitableZone: string;
    habitableZoneShort: string;
    habitableZoneAria: string;
    overview: string;
    play: string;
    pause: string;
    playAria: string;
    pauseAria: string;
    reverseAriaForward: string;
    reverseAriaReverse: string;
    reverseTitle: string;
    resetEpochAria: string;
    resetEpochTitle: string;
    timeScale: string;
    timeScaleAria: string;
    speedPresetAria: (mult: string) => string;
    presets: {
      label: string;
      j2000: string;
      j2000Title: string;
      liveSync: string;
      liveSyncTitle: string;
      perihelion: string;
      aphelion: string;
      nearCircularNote: string;
      equinoxSolsticeTitle: string;
      vernal: string;
      summer: string;
      autumn: string;
      winter: string;
    };
  };
  telemetry: {
    cardAria: string;
    planetCardAria: (name: string) => string;
    prevBodyAria: string;
    nextBodyAria: string;
    closeAria: string;
    overviewAria: string;
    expandDrawer: string;
    collapseDrawer: string;
    tabs: {
      explore: string;
      science: string;
    };
    hostStar: string;
    stellarMass: string;
    radius: string;
    luminosity: string;
    effectiveTemp: string;
    hzInnerEdge: string;
    hzOuterEdge: string;
    hzModelLabel: string;
    hzMode: Record<HabitableZoneMode, string>;
    hzClampedNote: string;
    hzComparisonTitle: string;
    constellation: string;
    modeledPlanets: string;
    radialDistance: string;
    orbitalSpeed: string;
    orbitalPhase: string;
    semiMajorAxis: string;
    eccentricity: string;
    orbitalPeriod: string;
    inclination: string;
    radiusMass: string;
    massEstimated: string;
    equilibriumTemp: string;
    tiltLabel: string;
    modeledMoons: string;
    earthComparison: string;
    surfaceGravity: string;
    relativeToEarth: string;
    weightCalculator: string;
    yourEarthWeight: string;
    weightOnWorld: string;
    travelTime: string;
    lightTravel: string;
    voyagerTime: string;
    parkerTime: string;
    parkerDisclaimer: string;
    fromHostStar: string;
    fromEarth: string;
    interiorTitle: string;
    atmosphereTitle: string;
    atmosphereUnknown: string;
    atmosphereTrace: string;
    ringTitle: string;
    ringHypotheticalBadge: string;
    sizeAnalogyTitle: string;
    funFactTitle: string;
    missionsTitle: string;
    uncertaintyTitle: string;
    detectionLabel: string;
    discoveryLabel: string;
    rotationTitle: string;
    siderealRotation: string;
    solarDay: string;
    tidallyLocked: string;
    surfaceTempRange: string;
    surfacePressure: string;
    noSolidSurface: string;
    keplerTitle: string;
    auFullName: string;
    trueAnomaly: string;
    periapsis: string;
    apoapsis: string;
    visVivaFormulaTitle: string;
    sourcesTitle: string;
    verifiedLabel: string;
    modelDisclaimerTitle: string;
    modelDisclaimerBody: string;
    scaleCompressionNote: string;
    units: {
      au: string;
      kmS: string;
      yr: string;
      days: string;
      lightSec: string;
      lightMin: string;
      kelvin: string;
      celsius: string;
      solarMass: string;
      solarRadius: string;
      solarLuminosity: string;
      earthRadius: string;
      earthMass: string;
      deg: string;
    };
    habitability: Record<HabitabilityStatus, string>;
    status: Record<VerificationStatus, string>;
    detectionMethods: Record<DetectionMethod, string>;
    interiorLayers: Record<InteriorLayerId, string>;
  };
  timeScale: {
    paused: string;
    secPerSec: string;
    hrPerSec: string;
    dayPerSec: string;
    yrPerSec: string;
  };
  catalog: {
    systems: Record<string, LocalizedSystemEntry>;
    stars: Record<string, LocalizedStarEntry>;
    planets: Record<string, LocalizedPlanetEntry>;
    moons: Record<string, LocalizedMoonEntry>;
    missions: Record<string, string>;
  };
}
