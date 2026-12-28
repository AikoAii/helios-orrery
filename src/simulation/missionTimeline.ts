import type { MissionPhase } from '../types/orrery';

export interface MissionPhaseState {
  missionId: string;
  phase: MissionPhase;
  /** Normalized progress across the active mission span [0..1] */
  progress: number;
  /** True when mission is operationally active at the queried epoch */
  isActive: boolean;
  /** True when a 3D orbital marker should be shown in overview */
  markerVisible: boolean;
  /** Human-readable active year label (e.g. "2004–2015" or "2018–") */
  yearRange: string;
}

interface MissionMilestone {
  phase: Exclude<MissionPhase, 'pre-launch' | 'completed'>;
  atMs: number;
}

interface MissionTimelineEntry {
  yearRange: string;
  milestones: MissionMilestone[];
  endMs?: number;
}

const BASE_EPOCH_MS = Date.UTC(2026, 11, 20, 0, 0, 0);
const MS_PER_DAY = 86_400_000;

function utc(year: number, month = 1, day = 1): number {
  return Date.UTC(year, month - 1, day, 12, 0, 0);
}

/**
 * Verified approximate milestone timelines for all 19 unique space missions
 * and observatories referenced across the six modeled star systems.
 */
export const MISSION_TIMELINES: Readonly<Record<string, MissionTimelineEntry>> = {
  messenger: {
    yearRange: '2004–2015',
    milestones: [
      { phase: 'launch', atMs: utc(2004, 8, 3) },
      { phase: 'cruise', atMs: utc(2004, 9, 1) },
      { phase: 'flyby', atMs: utc(2008, 1, 14) },
      { phase: 'orbit', atMs: utc(2011, 3, 18) },
      { phase: 'extended', atMs: utc(2012, 3, 18) },
    ],
    endMs: utc(2015, 4, 30),
  },
  bepicolombo: {
    yearRange: '2018–',
    milestones: [
      { phase: 'launch', atMs: utc(2018, 10, 20) },
      { phase: 'cruise', atMs: utc(2018, 11, 1) },
      { phase: 'flyby', atMs: utc(2021, 10, 1) },
      { phase: 'orbit', atMs: utc(2026, 11, 1) },
      { phase: 'extended', atMs: utc(2028, 5, 1) },
    ],
  },
  magellan: {
    yearRange: '1989–1994',
    milestones: [
      { phase: 'launch', atMs: utc(1989, 5, 4) },
      { phase: 'cruise', atMs: utc(1989, 6, 1) },
      { phase: 'orbit', atMs: utc(1990, 8, 10) },
      { phase: 'extended', atMs: utc(1992, 9, 14) },
    ],
    endMs: utc(1994, 10, 12),
  },
  akatsuki: {
    yearRange: '2010–2024',
    milestones: [
      { phase: 'launch', atMs: utc(2010, 5, 20) },
      { phase: 'cruise', atMs: utc(2010, 6, 1) },
      { phase: 'orbit', atMs: utc(2015, 12, 7) },
      { phase: 'extended', atMs: utc(2018, 4, 1) },
    ],
    endMs: utc(2024, 4, 23),
  },
  iss: {
    yearRange: '1998–',
    milestones: [
      { phase: 'launch', atMs: utc(1998, 11, 20) },
      { phase: 'orbit', atMs: utc(2000, 11, 2) },
      { phase: 'extended', atMs: utc(2011, 5, 27) },
    ],
  },
  apollo: {
    yearRange: '1968–1972',
    milestones: [
      { phase: 'launch', atMs: utc(1968, 10, 11) },
      { phase: 'cruise', atMs: utc(1968, 12, 21) },
      { phase: 'surface', atMs: utc(1969, 7, 20) },
    ],
    endMs: utc(1972, 12, 19),
  },
  perseverance: {
    yearRange: '2020–',
    milestones: [
      { phase: 'launch', atMs: utc(2020, 7, 30) },
      { phase: 'cruise', atMs: utc(2020, 8, 15) },
      { phase: 'surface', atMs: utc(2021, 2, 18) },
      { phase: 'extended', atMs: utc(2023, 1, 6) },
    ],
  },
  curiosity: {
    yearRange: '2011–',
    milestones: [
      { phase: 'launch', atMs: utc(2011, 11, 26) },
      { phase: 'cruise', atMs: utc(2011, 12, 15) },
      { phase: 'surface', atMs: utc(2012, 8, 6) },
      { phase: 'extended', atMs: utc(2014, 7, 1) },
    ],
  },
  juno: {
    yearRange: '2011–',
    milestones: [
      { phase: 'launch', atMs: utc(2011, 8, 5) },
      { phase: 'cruise', atMs: utc(2011, 9, 1) },
      { phase: 'orbit', atMs: utc(2016, 7, 4) },
      { phase: 'extended', atMs: utc(2021, 6, 7) },
    ],
  },
  'europa-clipper': {
    yearRange: '2024–',
    milestones: [
      { phase: 'launch', atMs: utc(2024, 10, 14) },
      { phase: 'cruise', atMs: utc(2024, 11, 1) },
      { phase: 'flyby', atMs: utc(2025, 3, 1) },
      { phase: 'orbit', atMs: utc(2030, 4, 11) },
    ],
  },
  cassini: {
    yearRange: '1997–2017',
    milestones: [
      { phase: 'launch', atMs: utc(1997, 10, 15) },
      { phase: 'cruise', atMs: utc(1997, 11, 1) },
      { phase: 'orbit', atMs: utc(2004, 7, 1) },
      { phase: 'extended', atMs: utc(2008, 7, 1) },
    ],
    endMs: utc(2017, 9, 15),
  },
  voyager2: {
    yearRange: '1977–',
    milestones: [
      { phase: 'launch', atMs: utc(1977, 8, 20) },
      { phase: 'cruise', atMs: utc(1977, 9, 15) },
      { phase: 'flyby', atMs: utc(1986, 1, 24) },
      { phase: 'extended', atMs: utc(1989, 8, 25) },
    ],
  },
  jwst: {
    yearRange: '2021–',
    milestones: [
      { phase: 'launch', atMs: utc(2021, 12, 25) },
      { phase: 'cruise', atMs: utc(2022, 1, 1) },
      { phase: 'orbit', atMs: utc(2022, 1, 24) },
      { phase: 'extended', atMs: utc(2025, 7, 1) },
    ],
  },
  spitzer: {
    yearRange: '2003–2020',
    milestones: [
      { phase: 'launch', atMs: utc(2003, 8, 25) },
      { phase: 'cruise', atMs: utc(2003, 9, 10) },
      { phase: 'orbit', atMs: utc(2003, 12, 1) },
      { phase: 'extended', atMs: utc(2009, 5, 15) },
    ],
    endMs: utc(2020, 1, 30),
  },
  kepler: {
    yearRange: '2009–2018',
    milestones: [
      { phase: 'launch', atMs: utc(2009, 3, 7) },
      { phase: 'cruise', atMs: utc(2009, 4, 1) },
      { phase: 'orbit', atMs: utc(2009, 5, 12) },
      { phase: 'extended', atMs: utc(2014, 5, 30) },
    ],
    endMs: utc(2018, 10, 30),
  },
  'vlt-espresso': {
    yearRange: '2018–',
    milestones: [
      { phase: 'launch', atMs: utc(2018, 1, 1) },
      { phase: 'surface', atMs: utc(2018, 10, 1) },
      { phase: 'extended', atMs: utc(2022, 2, 10) },
    ],
  },
  hubble: {
    yearRange: '1990–',
    milestones: [
      { phase: 'launch', atMs: utc(1990, 4, 24) },
      { phase: 'orbit', atMs: utc(1990, 5, 20) },
      { phase: 'extended', atMs: utc(2009, 5, 11) },
    ],
  },
  tess: {
    yearRange: '2018–',
    milestones: [
      { phase: 'launch', atMs: utc(2018, 4, 18) },
      { phase: 'orbit', atMs: utc(2018, 7, 25) },
      { phase: 'extended', atMs: utc(2020, 7, 4) },
    ],
  },
  cheops: {
    yearRange: '2019–',
    milestones: [
      { phase: 'launch', atMs: utc(2019, 12, 18) },
      { phase: 'orbit', atMs: utc(2020, 4, 16) },
      { phase: 'extended', atMs: utc(2023, 9, 1) },
    ],
  },
};

export function resolveMissionPhase(missionId: string, epochDays: number): MissionPhaseState {
  const entry = MISSION_TIMELINES[missionId];
  if (!entry || entry.milestones.length === 0) {
    return {
      missionId,
      phase: 'pre-launch',
      progress: 0,
      isActive: false,
      markerVisible: false,
      yearRange: '',
    };
  }

  const nowMs = BASE_EPOCH_MS + epochDays * MS_PER_DAY;
  const startMs = entry.milestones[0].atMs;

  if (nowMs < startMs) {
    return {
      missionId,
      phase: 'pre-launch',
      progress: 0,
      isActive: false,
      markerVisible: false,
      yearRange: entry.yearRange,
    };
  }

  if (entry.endMs !== undefined && nowMs >= entry.endMs) {
    return {
      missionId,
      phase: 'completed',
      progress: 1,
      isActive: false,
      markerVisible: false,
      yearRange: entry.yearRange,
    };
  }

  let activeMilestone = entry.milestones[0];
  let nextMs = entry.endMs;
  for (let i = 0; i < entry.milestones.length; i += 1) {
    const m = entry.milestones[i];
    if (nowMs >= m.atMs) {
      activeMilestone = m;
      nextMs = entry.milestones[i + 1]?.atMs ?? entry.endMs;
    } else {
      break;
    }
  }

  let progress = 1;
  if (entry.endMs !== undefined && entry.endMs > startMs) {
    progress = Math.max(0, Math.min(1, (nowMs - startMs) / (entry.endMs - startMs)));
  } else if (nextMs !== undefined && nextMs > activeMilestone.atMs) {
    progress = Math.max(
      0,
      Math.min(1, (nowMs - activeMilestone.atMs) / (nextMs - activeMilestone.atMs)),
    );
  }

  return {
    missionId,
    phase: activeMilestone.phase,
    progress,
    isActive: true,
    markerVisible: true,
    yearRange: entry.yearRange,
  };
}
