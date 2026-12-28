import type { TranslationDictionary } from '../i18n/types';
import type {
  HabitabilityStatus,
  PlanetKind,
  StarSystemDefinition,
  VerificationStatus,
} from '../types/orrery';

export type SearchItemKind = 'system' | 'star' | 'planet' | 'moon' | 'mission';

export type SearchFilterCategory = 'all' | 'rocky' | 'giant' | 'hz' | 'candidate' | 'mission';

const ROCKY_PLANET_KINDS = new Set<PlanetKind>(['terrestrial', 'volcanic', 'arid', 'ocean', 'ice']);
const GIANT_PLANET_KINDS = new Set<PlanetKind>(['gas-giant', 'ice-giant', 'sub-neptune']);
const HZ_STATUSES = new Set<HabitabilityStatus>(['habitable', 'inner-edge', 'outer-edge']);

export interface SearchCatalogItem {
  id: string;
  kind: SearchItemKind;
  systemId: string;
  targetBodyId: string | null; // null = system overview; moon/mission focuses a relevant planet
  title: string;
  subtitle: string;
  keywords: string;
  swatchColor?: string;
  planetKind?: PlanetKind;
  habitability?: HabitabilityStatus;
  status?: VerificationStatus;
}

export function buildSearchCatalog(
  systems: StarSystemDefinition[],
  t: TranslationDictionary,
): SearchCatalogItem[] {
  const items: SearchCatalogItem[] = [];
  const missionsById = new Map<
    string,
    {
      id: string;
      name: string;
      agency: string;
      year: string;
      systemId: string;
      targetBodyId: string;
      keywords: Set<string>;
      swatchColor: string;
    }
  >();

  for (const sys of systems) {
    const sysText = t.catalog.systems[sys.id];
    const sysName = sysText?.name ?? sys.name;
    const sysShort = sysText?.shortName ?? sys.shortName;

    items.push({
      id: `system:${sys.id}`,
      kind: 'system',
      systemId: sys.id,
      targetBodyId: null,
      title: sysName,
      subtitle: `${sys.star.spectralClass} · ${sysText?.constellation ?? sys.constellation}`,
      keywords: [sys.name, sys.shortName, sysName, sysShort, sys.star.spectralClass, sys.constellation]
        .join(' ')
        .toLowerCase(),
      swatchColor: sys.star.color,
    });

    const starText = t.catalog.stars[sys.star.id];
    const starName = starText?.name ?? sys.star.name;
    items.push({
      id: `star:${sys.star.id}`,
      kind: 'star',
      systemId: sys.id,
      targetBodyId: sys.star.id,
      title: starName,
      subtitle: `${t.telemetry.hostStar} · ${sysShort}`,
      keywords: [sys.star.name, starName, sys.name, sysName, sys.star.spectralClass]
        .join(' ')
        .toLowerCase(),
      swatchColor: sys.star.color,
    });

    for (const planet of sys.planets) {
      const pText = t.catalog.planets[planet.id];
      const pName = pText?.name ?? planet.name;
      const pClass = pText?.classification ?? planet.classification;
      items.push({
        id: `planet:${planet.id}`,
        kind: 'planet',
        systemId: sys.id,
        targetBodyId: planet.id,
        title: pName,
        subtitle: `${pClass} · ${sysShort}`,
        keywords: [
          planet.name,
          pName,
          pText?.shortName ?? '',
          planet.classification,
          pClass,
          sysName,
          sysShort,
          planet.habitability,
          planet.status,
          planet.kind,
        ]
          .join(' ')
          .toLowerCase(),
        swatchColor: planet.palette.primary,
        planetKind: planet.kind,
        habitability: planet.habitability,
        status: planet.status,
      });

      for (const moon of planet.moons) {
        const mName = t.catalog.moons[moon.id]?.name ?? moon.name;
        items.push({
          id: `moon:${moon.id}`,
          kind: 'moon',
          systemId: sys.id,
          targetBodyId: planet.id,
          title: mName,
          subtitle: `${pName} · ${sysShort}`,
          keywords: [moon.name, mName, planet.name, pName, sysName, sysShort].join(' ').toLowerCase(),
          swatchColor: moon.color,
        });
      }

      for (const mission of planet.missions) {
        const existing = missionsById.get(mission.id);
        if (existing) {
          existing.keywords.add(planet.name);
          existing.keywords.add(pName);
          existing.keywords.add(sysName);
          existing.keywords.add(sysShort);
        } else {
          const localizedDesc = t.catalog.missions[mission.id] ?? '';
          missionsById.set(mission.id, {
            id: mission.id,
            name: mission.name,
            agency: mission.agency,
            year: mission.year,
            systemId: sys.id,
            targetBodyId: planet.id,
            keywords: new Set([
              mission.id,
              mission.name,
              mission.agency,
              mission.year,
              localizedDesc,
              planet.name,
              pName,
              sysName,
              sysShort,
            ]),
            swatchColor: '#e2b866',
          });
        }
      }
    }
  }

  for (const m of missionsById.values()) {
    items.push({
      id: `mission:${m.id}`,
      kind: 'mission',
      systemId: m.systemId,
      targetBodyId: m.targetBodyId,
      title: m.name,
      subtitle: `${m.agency} · ${m.year}`,
      keywords: Array.from(m.keywords).join(' ').toLowerCase(),
      swatchColor: m.swatchColor,
    });
  }

  return items;
}

const KIND_ORDER: Record<SearchItemKind, number> = {
  system: 0,
  star: 1,
  planet: 2,
  moon: 3,
  mission: 4,
};

export function matchesSearchCategory(
  item: SearchCatalogItem,
  category: SearchFilterCategory,
): boolean {
  switch (category) {
    case 'all':
      return true;
    case 'rocky':
      return item.kind === 'planet' && item.planetKind !== undefined && ROCKY_PLANET_KINDS.has(item.planetKind);
    case 'giant':
      return item.kind === 'planet' && item.planetKind !== undefined && GIANT_PLANET_KINDS.has(item.planetKind);
    case 'hz':
      return item.kind === 'planet' && item.habitability !== undefined && HZ_STATUSES.has(item.habitability);
    case 'candidate':
      return item.kind === 'planet' && item.status === 'candidate';
    case 'mission':
      return item.kind === 'mission';
  }
}

export function filterSearchCatalog(
  items: SearchCatalogItem[],
  query: string,
  limit = 16,
  category: SearchFilterCategory = 'all',
): SearchCatalogItem[] {
  const categoryItems =
    category === 'all' ? items : items.filter((item) => matchesSearchCategory(item, category));
  const q = query.trim().toLowerCase();
  if (!q) {
    if (category === 'all') {
      return categoryItems.filter((item) => item.kind !== 'moon').slice(0, limit);
    }
    return categoryItems.slice(0, limit);
  }

  const scored: Array<{ item: SearchCatalogItem; score: number }> = [];
  for (const item of categoryItems) {
    const titleLower = item.title.toLowerCase();
    let score = -1;
    if (titleLower === q) {
      score = 100;
    } else if (titleLower.startsWith(q)) {
      score = 80;
    } else if (titleLower.includes(q)) {
      score = 60;
    } else if (item.keywords.includes(q)) {
      score = 30;
    }
    if (score >= 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind];
  });

  return scored.slice(0, limit).map((entry) => entry.item);
}
