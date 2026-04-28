import { useEffect, useMemo, useState } from 'react'
import { DetailsPanel } from './components/DetailsPanel'
import { FiltersSidebar } from './components/FiltersSidebar'
import { MapView } from './components/MapView'
import type { LatLngBounds } from 'leaflet'
import { fetchPoisInBbox } from './lib/overpass'
import { communityAreaForLatLon, fetchCommunityAreas, type CommunityArea } from './lib/communityAreas'
import { ensureAnonSession, supabase } from './lib/supabase'
import { deleteVisit, fetchUserVisits, upsertVisit } from './lib/visits'
import type { Category, Poi, Visit } from './lib/types'

const ALL_CATEGORIES: Category[] = ['restaurant', 'cafe', 'park', 'beach', 'shop', 'attraction']

function emptyEnabled(): Record<Category, boolean> {
  return { restaurant: true, cafe: true, park: true, beach: true, shop: true, attraction: true }
}

export default function App() {
  const [pois, setPois] = useState<Poi[]>([])
  const [enabled, setEnabled] = useState<Record<Category, boolean>>(emptyEnabled)
  const [selected, setSelected] = useState<Poi | null>(null)

  const [userId, setUserId] = useState<string | null>(null)
  const [visits, setVisits] = useState<Map<string, Visit>>(new Map())

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [bounds, setBounds] = useState<LatLngBounds | null>(null)
  const [visitedOnly, setVisitedOnly] = useState(false)
  const [communityAreas, setCommunityAreas] = useState<CommunityArea[] | null>(null)

  const hasSupabase = !!supabase

  // Load Supabase identity + visits once (POIs are handled separately via map bounds).
  useEffect(() => {
    const ac = new AbortController()
    ;(async () => {
      try {
        setError(null)
        setLoading(true)
        const uid = hasSupabase ? await ensureAnonSession() : null
        setUserId(uid)
        if (uid) setVisits(await fetchUserVisits(uid))
        else setVisits(new Map())
      } catch (e) {
        if (ac.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Unknown error')
      } finally {
        if (!ac.signal.aborted) setLoading(false)
      }
    })()
    return () => ac.abort()
  }, [hasSupabase])

  // Load City of Chicago Community Areas polygons (once).
  useEffect(() => {
    const ac = new AbortController()
    ;(async () => {
      try {
        const areas = await fetchCommunityAreas(undefined, ac.signal)
        if (!ac.signal.aborted) setCommunityAreas(areas)
      } catch (e) {
        if (ac.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Community areas load failed')
      }
    })()
    return () => ac.abort()
  }, [])

  // Fetch POIs for the current map bounds (debounced + cached + cancelable).
  const overpassCache = useMemo(() => new Map<string, Poi[]>(), [])
  useEffect(() => {
    if (!bounds) return

    if (visitedOnly) return

    const enabledCats = ALL_CATEGORIES.filter((c) => enabled[c])
    if (!enabledCats.length) {
      setPois([])
      return
    }

    const round = (x: number) => Math.round(x * 1000) / 1000 // ~110m precision
    const sw = bounds.getSouthWest()
    const ne = bounds.getNorthEast()
    const bbox: readonly [number, number, number, number] = [round(sw.lat), round(sw.lng), round(ne.lat), round(ne.lng)]
    const cacheKey = `${bbox.join(',')}|${enabledCats.slice().sort().join(',')}`

    const cached = overpassCache.get(cacheKey)
    if (cached) {
      setPois(cached)
      return
    }

    const ac = new AbortController()
    const t = window.setTimeout(() => {
      ;(async () => {
        try {
          setError(null)
          setLoading(true)
          const data = await fetchPoisInBbox(bbox, { categories: enabledCats, signal: ac.signal })
          overpassCache.set(cacheKey, data)
          setPois((prev) => {
            // Merge new results with previous for a smoother "city-wide" feel.
            const merged = new Map<string, Poi>()
            for (const p of prev) merged.set(p.id, p)
            for (const p of data) merged.set(p.id, p)
            return Array.from(merged.values())
          })
        } catch (e) {
          if (ac.signal.aborted) return
          setError(e instanceof Error ? e.message : 'Overpass fetch failed')
        } finally {
          if (!ac.signal.aborted) setLoading(false)
        }
      })()
    }, 450)

    return () => {
      window.clearTimeout(t)
      ac.abort()
    }
  }, [bounds, enabled, overpassCache, visitedOnly])

  const counts = useMemo(() => {
    const c: Record<Category, number> = {
      restaurant: 0,
      cafe: 0,
      park: 0,
      beach: 0,
      shop: 0,
      attraction: 0,
    }
    for (const p of pois) c[p.category]++
    return c
  }, [pois])

  const visitedIds = useMemo(() => new Set(visits.keys()), [visits])
  const selectedVisit = selected ? visits.get(selected.id) ?? null : null

  const neighborhoodProgress = useMemo(() => {
    const areas = communityAreas ?? []
    const discoveredBy = new Map<string, number>()
    const visitedBy = new Map<string, number>()
    const nameBy = new Map<string, string>()

    const emptyPerCat = (): Record<Category, { discovered: number; visited: number }> => ({
      restaurant: { discovered: 0, visited: 0 },
      cafe: { discovered: 0, visited: 0 },
      park: { discovered: 0, visited: 0 },
      beach: { discovered: 0, visited: 0 },
      shop: { discovered: 0, visited: 0 },
      attraction: { discovered: 0, visited: 0 },
    })

    const perCatBy = new Map<string, Record<Category, { discovered: number; visited: number }>>()

    for (const p of pois) {
      const match = communityAreaForLatLon(areas, p.lat, p.lon)
      const cid = match?.id ?? 'unknown'
      const cname = match?.name ?? 'Other'
      nameBy.set(cid, cname)

      discoveredBy.set(cid, (discoveredBy.get(cid) ?? 0) + 1)
      if (visitedIds.has(p.id)) visitedBy.set(cid, (visitedBy.get(cid) ?? 0) + 1)

      const per = perCatBy.get(cid) ?? emptyPerCat()
      per[p.category].discovered += 1
      if (visitedIds.has(p.id)) per[p.category].visited += 1
      perCatBy.set(cid, per)
    }

    const rows = Array.from(discoveredBy.entries()).map(([id, discovered]) => {
      const visited = visitedBy.get(id) ?? 0
      const percent = discovered ? Math.round((visited / discovered) * 100) : 0
      return {
        id,
        name: nameBy.get(id) ?? (id === 'unknown' ? 'Other' : id),
        discovered,
        visited,
        percent,
        perCategory: perCatBy.get(id) ?? emptyPerCat(),
      }
    })

    // Sort: highest discovered first (so the list feels stable + relevant).
    rows.sort((a, b) => b.discovered - a.discovered)
    return rows
  }, [pois, visitedIds, communityAreas])

  const discoveredTotal = useMemo(() => pois.length, [pois])
  const visitedTotal = useMemo(() => {
    let n = 0
    for (const p of pois) if (visitedIds.has(p.id)) n++
    return n
  }, [pois, visitedIds])

  async function setVisited(nextVisited: boolean, next?: { notes?: string; imageUrls?: string[] }) {
    if (!selected) return
    if (!userId) return

    const buildingId = selected.id
    const notes = next?.notes ?? visits.get(buildingId)?.notes ?? null
    const imageUrls = next?.imageUrls ?? visits.get(buildingId)?.image_urls ?? null

    setSaving(true)
    setError(null)
    try {
      if (nextVisited) {
        await upsertVisit({
          userId,
          buildingId,
          visited: true,
          notes: notes ?? null,
          imageUrls: imageUrls ?? null,
        })
        setVisits((prev) => {
          const m = new Map(prev)
          m.set(buildingId, { building_id: buildingId, notes: notes ?? null, image_urls: imageUrls ?? null })
          return m
        })
      } else {
        await deleteVisit({ userId, buildingId })
        setVisits((prev) => {
          const m = new Map(prev)
          m.delete(buildingId)
          return m
        })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  async function saveDetails(next: { notes: string; imageUrls: string[] }) {
    if (!selected) return
    if (!userId) return

    const buildingId = selected.id
    setSaving(true)
    setError(null)
    try {
      await upsertVisit({
        userId,
        buildingId,
        visited: true,
        notes: next.notes || null,
        imageUrls: next.imageUrls.length ? next.imageUrls : null,
      })
      setVisits((prev) => {
        const m = new Map(prev)
        m.set(buildingId, {
          building_id: buildingId,
          notes: next.notes || null,
          image_urls: next.imageUrls.length ? next.imageUrls : null,
        })
        return m
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="appShell">
      <header className="topBar">
        <div className="topBar__left">
          <div className="topBar__badge">POKEDEX-INSPIRED</div>
          <div className="topBar__title">Downtown Chicago Map</div>
        </div>
        <div className="topBar__right">
          {loading ? <span className="muted">Loading…</span> : null}
          {error ? <span className="error">{error}</span> : null}
        </div>
      </header>

      <div className="layout">
        <FiltersSidebar
          progress={neighborhoodProgress}
          discoveredTotal={discoveredTotal}
          visitedTotal={visitedTotal}
        />

        <main className="main">
          <div className="mapFrame">
            <div className="mapFrame__header">
              <div className="mapFrame__title">Chicago (OSM / Overpass)</div>
              <div className="mapFrame__meta">
                {visitedOnly ? (
                  <span className="chipBar__status">Visited only</span>
                ) : (
                  <>
                    Showing{' '}
                    {ALL_CATEGORIES.filter((c) => enabled[c])
                      .map((c) => c)
                      .join(', ')}
                  </>
                )}
              </div>
            </div>

            <div className="chipBar" role="toolbar" aria-label="Filters">
              <div className="chipBar__scroll">
                {ALL_CATEGORIES.map((cat) => {
                  const active = !visitedOnly && enabled[cat]
                  return (
                    <button
                      key={cat}
                      type="button"
                      className={active ? 'filterChip filterChip--active' : 'filterChip filterChip--inactive'}
                      onClick={() => {
                        setVisitedOnly(false)
                        setEnabled((prev) => ({ ...prev, [cat]: !prev[cat] }))
                      }}
                      aria-pressed={active}
                    >
                      <span className="filterChip__icon" aria-hidden="true">
                        {cat === 'restaurant' ? '🍴' : null}
                        {cat === 'cafe' ? '☕' : null}
                        {cat === 'park' ? '🌳' : null}
                        {cat === 'beach' ? '🏖️' : null}
                        {cat === 'shop' ? '🛍️' : null}
                        {cat === 'attraction' ? '⭐' : null}
                      </span>
                      <span className="filterChip__label">{cat}</span>
                      <span className="filterChip__count">{counts[cat]}</span>
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                className="chipBar__clear"
                onClick={() => {
                  setVisitedOnly(true)
                  setEnabled(emptyEnabled())
                }}
              >
                Clear All → Visited
              </button>
            </div>

            <MapView
              pois={pois}
              enabled={enabled}
              visitedIds={visitedIds}
              selectedId={selected?.id ?? null}
              onSelect={(poi) => setSelected(poi)}
              onBoundsChange={(b) => setBounds(b)}
              visitedOnly={visitedOnly}
            />
          </div>
        </main>

        <DetailsPanel
          key={selected?.id ?? 'none'}
          poi={selected}
          visit={selectedVisit}
          hasSupabase={hasSupabase}
          saving={saving}
          onClose={() => setSelected(null)}
          onSetVisited={(v, next) => setVisited(v, next)}
          onSaveDetails={saveDetails}
        />
      </div>
    </div>
  )
}
