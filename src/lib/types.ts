export type Category = 'restaurant' | 'cafe' | 'park' | 'beach' | 'shop' | 'attraction'

export type OsmElementType = 'node' | 'way' | 'relation'

export type Poi = {
  id: string
  osm: {
    type: OsmElementType
    id: number
  }
  category: Category
  name: string
  lat: number
  lon: number
  tags: Record<string, string | undefined>
}

export type Visit = {
  building_id: string
  notes: string | null
  image_urls: string[] | null
  updated_at?: string
}

