// The numbers of the law, in one place. Nothing here is calculated; src/space.ts reads it.
// Clause numbers refer to PLAN.md, which names each document.

export type Use = 'condo' | 'office';

export const USES: Record<Use, { openOfPlot: number; housing: boolean; parkingPer: number }> = {
  // Open space: ordinance clause 52 (1) and (2). Parking: clause 84 (6) and (16), counted on floor area.
  condo: { openOfPlot: 0.3, housing: true, parkingPer: 120 },
  office: { openOfPlot: 0.1, housing: false, parkingPer: 60 },
};

export type Zone = {
  name: string;
  thai: string;
  /** Floor area limit, as times the plot. */
  floorRatio: number;
  /** Open space, as a share of the floor area. */
  openOfFloor: number;
  /** Above this much floor area, the plot needs a road this wide, or a station within 500 m. */
  steps: Record<Use, { over: number; road: 12 | 16 | 30 }[]>;
};

// The only place where the two zones differ. Shipping the other one is a change of data.
export const ZONES = {
  // Plan clause 20: (1) and (2), then uses (9) and (11).
  P3: {
    name: 'P.3',
    thai: 'พ.3',
    floorRatio: 7,
    openOfFloor: 0.045,
    steps: { condo: [{ over: 5000, road: 16 }, { over: 10000, road: 30 }], office: [{ over: 5000, road: 16 }, { over: 10000, road: 30 }] },
  },
  // Plan clause 17: (1) and (2), then use (10). It sets no size steps for housing.
  Y10: {
    name: 'Y.10',
    thai: 'ย.10',
    floorRatio: 8,
    openOfFloor: 0.04,
    steps: { condo: [], office: [{ over: 10000, road: 12 }] },
  },
} satisfies Record<string, Zone>;
/** The one zone this site ships with (D1). */
export const ZONE: Zone = ZONES.Y10;

/** Plan clause 36: what it takes for a plot to count as being on a road of this width. */
export const WIDE_ROAD = {
  12: { frontage: 12, joins: 8, within: 200 },
  16: { frontage: 16, joins: 12, within: 300 },
  30: { frontage: 30, joins: 16, within: 500 },
} as const;

/**
 * Existing roads on our map that the plan widens, from the list behind its transport map (clause 44):
 * road ข ๓๘ and road ข ๕๔, class ข, 16 m. No other street on our map is in that list.
 */
export const PLANNED_ROADS: Record<string, 12 | 16> = { 'ซอยสุขุมวิท 39': 16, 'ซอยสุขุมวิท 26': 16 };

/** Half of the open space is ground that soaks up water, for trees. Plan clauses 17 (2) and 20 (2), our reading in D15. */
export const TREES_OF_OPEN = 0.5;

/** Reg. 33 clause 1: from here on a building is a tower. */
export const TOWER = { roof: 23, floorArea: 10000 };
/** Reg. 33 clause 2. */
export const TOWER_ROAD = { width: 10, frontage: 12, bigOver: 30000, bigWidth: 18 };
/** Reg. 33 clauses 3 and 4: a 6 m road for fire engines all round, and 6 m clear of neighbours and the road. */
export const FIRE_ROAD = 6;
/** Reg. 33 clause 5. Above both zones, so it only shows when the floor area limit is switched off. */
export const TOWER_FLOOR_RATIO = 10;

/** Ordinance clause 50, measured from the edge of the road. */
export const frontSetback = (road: number) => (road < 10 ? 6 - road / 2 : road <= 20 ? road / 10 : 2);
/** Ordinance clause 55: open all round, the road side included (D20). */
export const aroundSetback = (roof: number) => (roof > 15 ? 2 : 1);
/** Reg. 55 clause 50: walls with windows, for a building under 23 m. */
export const windowSetback = (roof: number) => (roof > 9 ? 3 : 2);
/** Reg. 55 clause 42. */
export const waterSetback = (width: number) => (width < 10 ? 3 : 6);

/** Reg. 55 clause 44: height is at most this many times the distance to the far side of the road. */
export const SLOPE = 2;
/** Reg. 55 clauses 45 and 46: the wider of two roads counts, up to this size. */
export const TWO_ROADS = 60;
/** Ordinance clause 49: a road this wide sets the height, with this much frontage as the way out. */
export const VERY_WIDE_ROAD = { width: 80, frontage: 12 };

/** Ordinance clauses 52 (6) and 53. */
export const FORECOURT = { high: 12, low: 6, way: 6, frontShare: 1 / 8, within: 20 };

// Our assumptions, not law. The page labels them.
export const PARAPET = 1.2;
export const PARKING_SPACE = 30;
/** A floor narrower than this is not counted. */
export const LEAST_DEPTH = { low: 6, tower: 12 };

/** The limits that can be switched off to see the space each one takes. */
export const LIMITS = {
  widening: 'Land for the planned road',
  floorArea: 'Floor area limit',
  bigBuildingRoad: 'Road for a big building',
  openSpace: 'Open space',
  trees: 'Ground for trees',
  towerRoad: 'Road for a tower',
  fireRoad: 'Fire road and 6 m clear',
  slope: 'Height slope',
  front: 'Front setback',
  sides: 'Distance to neighbours',
  forecourt: 'Space in front',
  water: 'Distance to water',
} as const;
export type Limit = keyof typeof LIMITS;
