import { CircleMarker, MapContainer, TileLayer, useMapEvents } from 'react-leaflet'
import type { LatLngBounds } from 'leaflet'
import type { Category, Poi } from '../lib/types'

const CATEGORY_STYLES: Record<
  Category,
  { color: string; fillColor: string; radius: number; visitedFill: string }
> = {
  restaurant: { color: '#9f1239', fillColor: '#bdbdbd', radius: 7, visitedFill: '#ef4444' },
  cafe: { color: '#7c2d12', fillColor: '#bdbdbd', radius: 7, visitedFill: '#fb923c' },
  park: { color: '#166534', fillColor: '#bdbdbd', radius: 7, visitedFill: '#22c55e' },
  beach: { color: '#1d4ed8', fillColor: '#bdbdbd', radius: 7, visitedFill: '#60a5fa' },
  shop: { color: '#6d28d9', fillColor: '#bdbdbd', radius: 7, visitedFill: '#a78bfa' },
  attraction: { color: '#b45309', fillColor: '#bdbdbd', radius: 7, visitedFill: '#f59e0b' },
}

export function MapView(props: {
  pois: Poi[]
  enabled: Record<Category, boolean>
  visitedIds: Set<string>
  selectedId: string | null
  onSelect: (poi: Poi) => void
  onBoundsChange: (bounds: LatLngBounds) => void
  visitedOnly: boolean
}) {
  const center: [number, number] = [41.8819, -87.6278] // Chicago (downtown-ish)

  const all = props.pois

  function BoundsReporter() {
    useMapEvents({
      load: (e) => props.onBoundsChange(e.target.getBounds()),
      moveend: (e) => props.onBoundsChange(e.target.getBounds()),
      zoomend: (e) => props.onBoundsChange(e.target.getBounds()),
    })
    return null
  }

  return (
    <div className="mapWrap" aria-label="Map">
      <MapContainer
        center={center}
        zoom={12}
        minZoom={10}
        maxZoom={19}
        scrollWheelZoom
        className="map"
      >
        <BoundsReporter />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />

        {all.map((poi) => {
          const visited = props.visitedIds.has(poi.id)
          const isSelected = props.selectedId === poi.id
          const style = CATEGORY_STYLES[poi.category]

          const categoryEnabled = props.enabled[poi.category]
          const isShown = props.visitedOnly ? visited : categoryEnabled

          // Discovery style:
          // - Unvisited: muted + semi-transparent
          // - Visited: full color
          // - Hidden (filter off): fade out
          const opacity = isShown ? (visited ? 0.95 : 0.35) : 0
          const fillOpacity = isShown ? (visited ? 0.9 : 0.22) : 0

          return (
            <CircleMarker
              key={poi.id}
              center={[poi.lat, poi.lon]}
              radius={isSelected ? style.radius + 2 : style.radius}
              interactive={isShown}
              pathOptions={{
                color: style.color,
                weight: isSelected ? 3 : 2,
                opacity,
                fillColor: visited ? style.visitedFill : style.fillColor,
                fillOpacity,
                className: 'poiMarker',
              }}
              eventHandlers={{
                click: () => {
                  if (!isShown) return
                  props.onSelect(poi)
                },
              }}
            />
          )
        })}
      </MapContainer>
    </div>
  )
}

