import { useMemo, useState } from 'react'
import type { Poi, Visit } from '../lib/types'

function tagLine(poi: Poi): string {
  if (poi.category === 'restaurant') return poi.tags.cuisine ? `Cuisine: ${poi.tags.cuisine}` : 'Restaurant'
  if (poi.category === 'cafe') return 'Cafe'
  if (poi.category === 'park') return 'Park'
  if (poi.category === 'beach') return 'Beach'
  if (poi.category === 'shop') return poi.tags.shop ? `Shop: ${poi.tags.shop}` : 'Shop'
  if (poi.category === 'attraction') return 'Attraction'
  return 'POI'
}

function splitUrls(input: string): string[] {
  return input
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function DetailsPanel(props: {
  poi: Poi | null
  visit: Visit | null
  hasSupabase: boolean
  saving: boolean
  onClose: () => void
  onSetVisited: (visited: boolean, next?: { notes?: string; imageUrls?: string[] }) => void
  onSaveDetails: (next: { notes: string; imageUrls: string[] }) => void
}) {
  const [notes, setNotes] = useState(() => props.visit?.notes ?? '')
  const [imageUrlsText, setImageUrlsText] = useState(
    () => (props.visit?.image_urls ?? []).join('\n'),
  )

  const visited = !!props.visit

  const imageUrls = useMemo(() => splitUrls(imageUrlsText), [imageUrlsText])

  if (!props.poi) {
    return (
      <aside className="panel panel--right" aria-label="Details">
        <div className="panel__header panel__header--right">
          <div className="panelTitle">Details</div>
        </div>
        <div className="panel__body">
          <div className="emptyState">
            Select a marker to view details.
            {!props.hasSupabase ? (
              <div className="emptyState__sub">
                Supabase isn’t configured yet. Add <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env</code>.
              </div>
            ) : null}
          </div>
        </div>
      </aside>
    )
  }

  return (
    <aside className="panel panel--right" aria-label="Details">
      <div className="panel__header panel__header--right">
        <div>
          <div className="panelTitle">{props.poi.name}</div>
          <div className="panelSubtitle">{tagLine(props.poi)}</div>
        </div>
        <button className="iconBtn" type="button" onClick={props.onClose} aria-label="Close">
          ×
        </button>
      </div>

      <div className="panel__body">
        <div className="row">
          <div className="chip chip--cat">{props.poi.category.toUpperCase()}</div>
          <a
            className="chip chip--link"
            href={`https://www.openstreetmap.org/${props.poi.osm.type}/${props.poi.osm.id}`}
            target="_blank"
            rel="noreferrer"
          >
            Open in OSM
          </a>
        </div>

        <div className="section">
          <div className="sectionTitle">Visited</div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={visited}
              onChange={(e) =>
                props.onSetVisited(e.target.checked, {
                  notes,
                  imageUrls,
                })
              }
              disabled={!props.hasSupabase || props.saving}
            />
            <span className="toggle__track" aria-hidden="true" />
            <span className="toggle__text">{visited ? 'Visited' : 'Not visited'}</span>
          </label>

          {!props.hasSupabase ? (
            <div className="hint">
              Configure Supabase to persist your visits. Until then, visited markers won’t be saved.
            </div>
          ) : null}
        </div>

        <div className="section">
          <div className="sectionTitle">Journal notes</div>
          <textarea
            className="textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What did you notice? What would you come back for?"
          />
        </div>

        <div className="section">
          <div className="sectionTitle">Image URLs (one per line)</div>
          <textarea
            className="textarea textarea--small"
            value={imageUrlsText}
            onChange={(e) => setImageUrlsText(e.target.value)}
            placeholder="https://..."
          />
        </div>

        <div className="row row--spread">
          <button
            className="btn"
            type="button"
            onClick={() => props.onSaveDetails({ notes, imageUrls })}
            disabled={!props.hasSupabase || !visited || props.saving}
          >
            {props.saving ? 'Saving…' : 'Save'}
          </button>
          {visited ? <div className="muted">Saved to your Supabase visits.</div> : null}
        </div>

        {imageUrls.length ? (
          <div className="section">
            <div className="sectionTitle">Images</div>
            <div className="imageGrid">
              {imageUrls.map((url) => (
                <a key={url} className="imageGrid__item" href={url} target="_blank" rel="noreferrer">
                  <img src={url} alt="" loading="lazy" />
                </a>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  )
}

