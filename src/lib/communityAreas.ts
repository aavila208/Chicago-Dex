import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import { point } from '@turf/helpers'

export type CommunityArea = {
  id: string
  name: string
  // GeoJSON geometry
  geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon
}

type CommunityAreasGeoJson = GeoJSON.FeatureCollection<
  GeoJSON.Polygon | GeoJSON.MultiPolygon,
  { community?: string; area_num_1?: string }
>

const DEFAULT_URL = 'https://data.cityofchicago.org/resource/igwz-8jzy.geojson?$limit=50000'

export async function fetchCommunityAreas(url = DEFAULT_URL, signal?: AbortSignal): Promise<CommunityArea[]> {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Community Areas fetch failed: ${res.status} ${res.statusText}`)

  const fc = (await res.json()) as CommunityAreasGeoJson
  const out: CommunityArea[] = []

  for (const f of fc.features ?? []) {
    const name = f.properties?.community?.trim()
    const id = f.properties?.area_num_1?.trim()
    if (!name || !id) continue
    if (!f.geometry) continue
    out.push({ id, name, geometry: f.geometry })
  }

  // Stable order
  out.sort((a, b) => Number(a.id) - Number(b.id))
  return out
}

export function communityAreaForLatLon(
  areas: CommunityArea[],
  lat: number,
  lon: number,
): { id: string; name: string } | null {
  const pt = point([lon, lat])
  for (const a of areas) {
    if (booleanPointInPolygon(pt, a.geometry as never)) return { id: a.id, name: a.name }
  }
  return null
}

