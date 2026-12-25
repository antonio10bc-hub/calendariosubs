import type { AppSettings, Subscription } from '../types'

export const SYNC_ID_STORAGE_KEY = 'calendariosubs_sync_id_v1'
export const UPDATED_AT_STORAGE_KEY = 'calendariosubs_updated_at_v1'
export const DIRTY_STORAGE_KEY = 'calendariosubs_dirty_v1'

const SYNC_ID_RE = /^[a-zA-Z0-9_-]{16,64}$/
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error'

export interface CloudVaultPayload {
  exists: boolean
  version?: number
  updatedAt?: number
  subscriptions?: Subscription[]
  settings?: AppSettings | null
}

export function isValidSyncId(value: string): boolean {
  return SYNC_ID_RE.test(value.trim())
}

export function generateSyncId(): string {
  const bytes = new Uint8Array(21)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  let suffix = ''
  for (let i = 0; i < bytes.length; i++) {
    suffix += ALPHABET[bytes[i] % ALPHABET.length]
  }
  return `csub_${suffix}`
}

/**
 * Reads an incoming sync code from URL hash (#sync=...) or query (?sync=...)
 * and cleans it out of the address bar so the secret key isn't exposed visually.
 */
export function consumeSyncIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null

  let candidate: string | null = null
  const hash = window.location.hash || ''
  if (hash.startsWith('#sync=')) {
    candidate = decodeURIComponent(hash.slice('#sync='.length).split('&')[0])
  } else {
    const params = new URLSearchParams(window.location.search)
    const q = params.get('sync')
    if (q) candidate = q
  }

  if (candidate && isValidSyncId(candidate)) {
    const clean = candidate.trim()
    try {
      const cleanUrl = `${window.location.pathname}`
      window.history.replaceState(null, '', cleanUrl)
    } catch {
      // Ignore history API issues
    }
    return clean
  }
  return null
}

export function loadOrCreateSyncId(): { syncId: string; fromUrl: boolean } {
  const fromUrl = consumeSyncIdFromUrl()
  if (fromUrl) {
    try {
      localStorage.setItem(SYNC_ID_STORAGE_KEY, fromUrl)
    } catch {
      // Ignore storage errors
    }
    return { syncId: fromUrl, fromUrl: true }
  }

  try {
    const existing = localStorage.getItem(SYNC_ID_STORAGE_KEY)
    if (existing && isValidSyncId(existing)) {
      return { syncId: existing, fromUrl: false }
    }
  } catch {
    // Ignore storage errors
  }

  const created = generateSyncId()
  try {
    localStorage.setItem(SYNC_ID_STORAGE_KEY, created)
  } catch {
    // Ignore storage errors
  }
  return { syncId: created, fromUrl: false }
}

export function loadLocalUpdatedAt(): number {
  try {
    const raw = localStorage.getItem(UPDATED_AT_STORAGE_KEY)
    const num = raw ? Number(raw) : 0
    return Number.isFinite(num) ? num : 0
  } catch {
    return 0
  }
}

export function saveLocalUpdatedAt(ts: number): void {
  try {
    localStorage.setItem(UPDATED_AT_STORAGE_KEY, String(ts))
  } catch {
    // Ignore storage errors
  }
}

export function loadLocalDirty(): boolean {
  try {
    return localStorage.getItem(DIRTY_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function saveLocalDirty(dirty: boolean): void {
  try {
    if (dirty) {
      localStorage.setItem(DIRTY_STORAGE_KEY, '1')
    } else {
      localStorage.removeItem(DIRTY_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

export async function pullCloudVault(syncId: string): Promise<CloudVaultPayload | null> {
  const res = await fetch(`/api/sync?id=${encodeURIComponent(syncId)}&_t=${Date.now()}`, {
    method: 'GET',
    headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
    cache: 'no-store',
  })

  if (res.status === 404) {
    return { exists: false }
  }

  if (!res.ok) {
    throw new Error(`Sync GET failed (${res.status})`)
  }

  return (await res.json()) as CloudVaultPayload
}

export async function pushCloudVault(
  syncId: string,
  subscriptions: Subscription[],
  settings: AppSettings,
  updatedAt: number
): Promise<{ ok: boolean; updatedAt: number; count: number }> {
  const res = await fetch(`/api/sync?id=${encodeURIComponent(syncId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      version: 1,
      updatedAt,
      subscriptions,
      settings,
    }),
  })

  if (!res.ok) {
    throw new Error(`Sync PUT failed (${res.status})`)
  }

  return (await res.json()) as { ok: boolean; updatedAt: number; count: number }
}

export function buildSyncApiUrl(origin: string, syncId: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '')
  return `${cleanOrigin}/api/sync?id=${encodeURIComponent(syncId)}`
}

export function buildMagicLink(origin: string, syncId: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '')
  return `${cleanOrigin}/#sync=${encodeURIComponent(syncId)}`
}
