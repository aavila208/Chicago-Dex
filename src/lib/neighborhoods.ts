export type NeighborhoodId =
  | 'loop'
  | 'river_north'
  | 'streeterville'
  | 'gold_coast'
  | 'west_loop'
  | 'south_loop'
  | 'lincoln_park'
  | 'wicker_park'
  | 'logan_square'
  | 'lakeview'
  | 'hyde_park'
  | 'pilsen'
  | 'unknown'

export type Neighborhood = {
  id: NeighborhoodId
  name: string
  // south, west, north, east
  bbox: readonly [number, number, number, number]
}

// Approximate neighborhood bounding boxes (good enough for progress grouping).
// If you want precision later, we can swap these to polygon boundaries.
export const NEIGHBORHOODS: readonly Neighborhood[] = [
  { id: 'loop', name: 'Loop', bbox: [41.875, -87.634, 41.891, -87.620] },
  { id: 'river_north', name: 'River North', bbox: [41.888, -87.640, 41.905, -87.625] },
  { id: 'streeterville', name: 'Streeterville', bbox: [41.890, -87.628, 41.904, -87.613] },
  { id: 'gold_coast', name: 'Gold Coast', bbox: [41.900, -87.635, 41.914, -87.623] },
  { id: 'west_loop', name: 'West Loop', bbox: [41.875, -87.674, 41.892, -87.640] },
  { id: 'south_loop', name: 'South Loop', bbox: [41.847, -87.636, 41.875, -87.617] },
  { id: 'lincoln_park', name: 'Lincoln Park', bbox: [41.914, -87.660, 41.932, -87.628] },
  { id: 'wicker_park', name: 'Wicker Park', bbox: [41.899, -87.692, 41.915, -87.666] },
  { id: 'logan_square', name: 'Logan Square', bbox: [41.914, -87.726, 41.938, -87.684] },
  { id: 'lakeview', name: 'Lakeview', bbox: [41.930, -87.680, 41.958, -87.637] },
  { id: 'hyde_park', name: 'Hyde Park', bbox: [41.779, -87.603, 41.807, -87.575] },
  { id: 'pilsen', name: 'Pilsen', bbox: [41.842, -87.668, 41.864, -87.640] },
] as const

export function neighborhoodForLatLon(lat: number, lon: number): NeighborhoodId {
  for (const n of NEIGHBORHOODS) {
    const [s, w, nn, e] = n.bbox
    if (lat >= s && lat <= nn && lon >= w && lon <= e) return n.id
  }
  return 'unknown'
}

