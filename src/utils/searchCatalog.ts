import type { TranslationDictionary } from '../i18n/types';
import type { StarSystemDefinition } from '../types/orrery';

export type SearchItemKind = 'system' | 'star' | 'planet' | 'moon';

export interface SearchCatalogItem {
  id: string;
  kind: SearchItemKind;
  systemId: string;
  targetBodyId: string | null; // null = system overview; moon focuses its parent planet
  title: string;
  subtitle: string;
  keywords: string;
  swatchColor?: string;
}

export function buildSearchCatalog(
  systems: StarSystemDefinition[],
  t: TranslationDictionary,
): SearchCatalogItem[] {
  const items: SearchCatalogItem[] = [];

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
        ]
          .join(' ')
          .toLowerCase(),
        swatchColor: planet.palette.primary,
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
    }
  }

  return items;
}

const KIND_ORDER: Record<SearchItemKind, number> = {
  system: 0,
  star: 1,
  planet: 2,
  moon: 3,
};

export function filterSearchCatalog(
  items: SearchCatalogItem[],
  query: string,
  limit = 16,
): SearchCatalogItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return items.filter((item) => item.kind !== 'moon').slice(0, limit);
  }

  const scored: Array<{ item: SearchCatalogItem; score: number }> = [];
  for (const item of items) {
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
