import type { LatLon, Pt } from './geo.ts';

/** How a height is known: from the map data, from the satellite, or not at all. */
export type HeightFrom = 'known' | 'satellite' | 'guess';
export type Building = { ring: Pt[]; height: number; from: HeightFrom };
export type Road = { line: Pt[]; kind: string; en?: string; th?: string };
export type Station = { at: Pt; en: string; th: string; platforms: Pt[][] };

/** Written by scripts/build-map.ts, read by the page. All positions are metres from the origin. */
export type CityMap = {
  place: string;
  origin: LatLon;
  /** The map covers this many metres each way from the origin. */
  half: number;
  buildings: Building[];
  roads: Road[];
  rail: Pt[][];
  stations: Station[];
  release: string;
};

export const STOREY = 3.2;
