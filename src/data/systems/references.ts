import type { SourceReference } from '../../types/orrery';

export const VERIFIED_DATE = '2026-12-20';

export const SRC_NASA_FACTSHEET: SourceReference = {
  sourceName: 'NASA NSSDCA Planetary Fact Sheet',
  sourceUrl: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/',
  catalogYear: '2026',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_JPL_SSD: SourceReference = {
  sourceName: 'NASA JPL Solar System Dynamics',
  sourceUrl: 'https://ssd.jpl.nasa.gov/',
  catalogYear: '2026',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_NASA_EXOPLANET: SourceReference = {
  sourceName: 'NASA Exoplanet Archive',
  sourceUrl: 'https://exoplanetarchive.ipac.caltech.edu/',
  catalogYear: '2026',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_SIMBAD: SourceReference = {
  sourceName: 'SIMBAD Astronomical Database (CDS)',
  sourceUrl: 'https://simbad.cds.unistra.fr/',
  catalogYear: '2026',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_AGOL_2021: SourceReference = {
  sourceName: 'Agol et al. (2021), PSJ',
  sourceUrl: 'https://doi.org/10.3847/PSJ/abd022',
  catalogYear: '2021',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_GREENE_2023: SourceReference = {
  sourceName: 'Greene et al. (2023), Nature (JWST)',
  sourceUrl: 'https://doi.org/10.1038/s41586-023-05951-7',
  catalogYear: '2023',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_ZIEBA_2023: SourceReference = {
  sourceName: 'Zieba et al. (2023), Nature (JWST)',
  sourceUrl: 'https://doi.org/10.1038/s41586-023-06232-z',
  catalogYear: '2023',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_QUINTANA_2014: SourceReference = {
  sourceName: 'Quintana et al. (2014), Science',
  sourceUrl: 'https://doi.org/10.1126/science.1249403',
  catalogYear: '2014',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_ANGLADA_2016: SourceReference = {
  sourceName: 'Anglada-Escudé et al. (2016), Nature',
  sourceUrl: 'https://doi.org/10.1038/nature19106',
  catalogYear: '2016',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_DAMASSO_2020: SourceReference = {
  sourceName: 'Damasso et al. (2020), Science Advances',
  sourceUrl: 'https://doi.org/10.1126/sciadv.aax7467',
  catalogYear: '2020',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_FARIA_2022: SourceReference = {
  sourceName: 'Faria et al. (2022), A&A (VLT/ESPRESSO)',
  sourceUrl: 'https://doi.org/10.1051/0004-6361/202142337',
  catalogYear: '2022',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_DITTMANN_2017: SourceReference = {
  sourceName: 'Dittmann et al. (2017), Nature',
  sourceUrl: 'https://doi.org/10.1038/nature22055',
  catalogYear: '2017',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_MENT_2019: SourceReference = {
  sourceName: 'Ment et al. (2019), AJ',
  sourceUrl: 'https://doi.org/10.3847/1538-3881/aaf1b1',
  catalogYear: '2019',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_LILLO_BOX_2020: SourceReference = {
  sourceName: 'Lillo-Box et al. (2020), A&A',
  sourceUrl: 'https://doi.org/10.1051/0004-6361/202038922',
  catalogYear: '2020',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_CADIEUX_2024: SourceReference = {
  sourceName: 'Cadieux et al. (2024), ApJL (Mass/Radius)',
  sourceUrl: 'https://doi.org/10.3847/2041-8213/ad1691',
  catalogYear: '2024',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_CADIEUX_2024_JWST: SourceReference = {
  sourceName: 'Cadieux et al. (2024), ApJL (JWST)',
  sourceUrl: 'https://doi.org/10.3847/2041-8213/ad5204',
  catalogYear: '2024',
  verifiedDate: VERIFIED_DATE,
};

export const SRC_LUQUE_2023: SourceReference = {
  sourceName: 'Luque et al. (2023), Nature',
  sourceUrl: 'https://doi.org/10.1038/s41586-023-06692-3',
  catalogYear: '2023',
  verifiedDate: VERIFIED_DATE,
};

export const VERIFIED_SOURCES: SourceReference[] = [
  SRC_NASA_FACTSHEET,
  SRC_JPL_SSD,
  SRC_NASA_EXOPLANET,
  SRC_SIMBAD,
  SRC_AGOL_2021,
  SRC_GREENE_2023,
  SRC_ZIEBA_2023,
  SRC_QUINTANA_2014,
  SRC_ANGLADA_2016,
  SRC_DAMASSO_2020,
  SRC_FARIA_2022,
  SRC_DITTMANN_2017,
  SRC_MENT_2019,
  SRC_LILLO_BOX_2020,
  SRC_CADIEUX_2024,
  SRC_CADIEUX_2024_JWST,
  SRC_LUQUE_2023,
];
