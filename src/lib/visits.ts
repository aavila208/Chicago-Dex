import type { Visit } from './types'
import { supabase } from './supabase'

export type VisitRow = {
  user_id: string
  building_id: string
  visited: boolean
  notes: string | null
  image_urls: string[] | null
  updated_at: string
}

export async function fetchUserVisits(userId: string): Promise<Map<string, Visit>> {
  if (!supabase) return new Map()

  const { data, error } = await supabase
    .from('user_visits')
    .select('building_id, notes, image_urls, updated_at')
    .eq('user_id', userId)
    .eq('visited', true)

  if (error) throw error

  const map = new Map<string, Visit>()
  for (const row of (data ?? []) as unknown as Array<Pick<VisitRow, 'building_id' | 'notes' | 'image_urls' | 'updated_at'>>) {
    map.set(row.building_id, {
      building_id: row.building_id,
      notes: row.notes ?? null,
      image_urls: row.image_urls ?? null,
      updated_at: row.updated_at,
    })
  }
  return map
}

export async function upsertVisit(input: {
  userId: string
  buildingId: string
  visited: boolean
  notes: string | null
  imageUrls: string[] | null
}): Promise<void> {
  if (!supabase) return

  const { error } = await supabase.from('user_visits').upsert(
    {
      user_id: input.userId,
      building_id: input.buildingId,
      visited: input.visited,
      notes: input.notes,
      image_urls: input.imageUrls,
    },
    { onConflict: 'user_id,building_id' },
  )
  if (error) throw error
}

export async function deleteVisit(input: { userId: string; buildingId: string }): Promise<void> {
  if (!supabase) return
  const { error } = await supabase
    .from('user_visits')
    .delete()
    .eq('user_id', input.userId)
    .eq('building_id', input.buildingId)
  if (error) throw error
}

