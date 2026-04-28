import type { Category, OsmElementType, Poi } from './types'

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

export type Bbox = readonly [south: number, west: number, north: number, east: number]

// Default starting bbox: Chicago Loop (Downtown Chicago core).
export const CHICAGO_LOOP_BBOX: Bbox = [41.8745, -87.6368, 41.8909, -87.6186] as const

type OverpassElement = {
  type: OsmElementType
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

type OverpassResponse = {
  elements: OverpassElement[]
}

function categoryFromTags(tags: Record<string, string | undefined>): Category | null {
  if (tags.amenity === 'restaurant') return 'restaurant'
  if (tags.amenity === 'cafe') return 'cafe'
  if (tags.leisure === 'park') return 'park'
  if (tags.leisure === 'beach') return 'beach'
  if (tags.tourism === 'attraction') return 'attraction'
  if (tags.shop) return 'shop'
  return null
}

function getLatLon(el: OverpassElement): { lat: number; lon: number } | null {
  if (typeof el.lat === 'number' && typeof el.lon === 'number') return { lat: el.lat, lon: el.lon }
  if (el.center && typeof el.center.lat === 'number' && typeof el.center.lon === 'number') {
    return { lat: el.center.lat, lon: el.center.lon }
  }
  return null
}

export async function fetchPoisInBbox(bbox: Bbox, opts?: {
  categories?: Category[]
  signal?: AbortSignal
}): Promise<Poi[]> {
  const categories = opts?.categories ?? ['restaurant', 'cafe', 'park', 'beach', 'shop', 'attraction']
  const [s, w, n, e] = bbox
  const bboxStr = `${s},${w},${n},${e}`

  const parts: string[] = []
  // Strict categories only: nodes + ways (no relations) for better performance and clarity.
  // Also restrict to named features to avoid flooding (especially for shops).
  if (categories.includes('restaurant')) parts.push(`(node["amenity"="restaurant"]["name"](${bboxStr});way["amenity"="restaurant"]["name"](${bboxStr}););`)
  if (categories.includes('cafe')) parts.push(`(node["amenity"="cafe"]["name"](${bboxStr});way["amenity"="cafe"]["name"](${bboxStr}););`)
  if (categories.includes('park')) parts.push(`(node["leisure"="park"]["name"](${bboxStr});way["leisure"="park"]["name"](${bboxStr}););`)
  if (categories.includes('beach')) parts.push(`(node["leisure"="beach"]["name"](${bboxStr});way["leisure"="beach"]["name"](${bboxStr}););`)
  if (categories.includes('attraction')) parts.push(`(node["tourism"="attraction"]["name"](${bboxStr});way["tourism"="attraction"]["name"](${bboxStr}););`)
  if (categories.includes('shop')) parts.push(`(node["shop"]["name"](${bboxStr});way["shop"]["name"](${bboxStr}););`)

  const query = `
[out:json][timeout:25];
(
${parts.join('\n')}
);
out center tags;
`

  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: new URLSearchParams({ data: query }),
    signal: opts?.signal,
  })

  if (!res.ok) {
    throw new Error(`Overpass error: ${res.status} ${res.statusText}`)
  }

  const data = (await res.json()) as OverpassResponse

  const pois: Poi[] = []
  for (const el of data.elements ?? []) {
    const tags = el.tags ?? {}
    const cat = categoryFromTags(tags)
    if (!cat) continue
    if (!categories.includes(cat)) continue

    const ll = getLatLon(el)
    if (!ll) continue

    const name =
      tags.name ??
      (cat === 'restaurant'
        ? 'Restaurant'
        : cat === 'cafe'
          ? 'Cafe'
        : cat === 'park'
          ? 'Park'
          : cat === 'beach'
            ? 'Beach'
            : cat === 'shop'
              ? 'Shop'
              : cat === 'attraction'
                ? 'Attraction'
            : 'POI')

    pois.push({
      id: `${el.type}/${el.id}`,
      osm: { type: el.type, id: el.id },
      category: cat,
      name,
      lat: ll.lat,
      lon: ll.lon,
      tags,
    })
  }

  // Stable ordering: category then name.
  pois.sort((a, b) => (a.category === b.category ? a.name.localeCompare(b.name) : a.category.localeCompare(b.category)))
  return pois
}

export async function fetchChicagoLoopPois(opts?: { categories?: Category[]; signal?: AbortSignal }) {
  return fetchPoisInBbox(CHICAGO_LOOP_BBOX, opts)
}

