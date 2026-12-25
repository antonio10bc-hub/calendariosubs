import { get, put } from '@vercel/blob'
import { metric } from '@vercel/functions'

const SYNC_ID_RE = /^[a-zA-Z0-9_-]{16,64}$/
const MAX_PAYLOAD_BYTES = 256 * 1024

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Id, Cache-Control, Pragma',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  })
}

function extractSyncId(request: Request): string | null {
  const url = new URL(request.url)
  const raw = url.searchParams.get('id') || request.headers.get('x-sync-id') || ''
  const trimmed = raw.trim()
  return SYNC_ID_RE.test(trimmed) ? trimmed : null
}

function blobPathFor(syncId: string): string {
  return `vaults/${syncId}.json`
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET(request: Request): Promise<Response> {
  const startedAt = performance.now()
  const syncId = extractSyncId(request)

  if (!syncId) {
    metric('sync.requests', 1, { method: 'GET', outcome: 'invalid_id' })
    return jsonResponse({ error: 'Invalid or missing sync id' }, 400)
  }

  try {
    const result = await get(blobPathFor(syncId), {
      access: 'private',
      useCache: false,
    })

    if (!result || result.statusCode !== 200 || !result.stream) {
      metric('sync.requests', 1, { method: 'GET', outcome: 'not_found' })
      return jsonResponse({ exists: false }, 404)
    }

    const rawText = await new Response(result.stream).text()
    const data = JSON.parse(rawText) as Record<string, unknown>

    metric('sync.requests', 1, { method: 'GET', outcome: 'success' })
    return jsonResponse({ exists: true, ...data }, 200)
  } catch (error) {
    console.error('[api/sync] GET failed:', error)
    metric('sync.requests', 1, { method: 'GET', outcome: 'error' })
    return jsonResponse({ error: 'Failed to load synced data' }, 500)
  } finally {
    metric('sync.duration_ms', performance.now() - startedAt, { method: 'GET' })
  }
}

export async function PUT(request: Request): Promise<Response> {
  const startedAt = performance.now()
  const syncId = extractSyncId(request)

  if (!syncId) {
    metric('sync.requests', 1, { method: 'PUT', outcome: 'invalid_id' })
    return jsonResponse({ error: 'Invalid or missing sync id' }, 400)
  }

  try {
    const rawBody = await request.text()
    if (!rawBody || rawBody.length > MAX_PAYLOAD_BYTES) {
      metric('sync.requests', 1, { method: 'PUT', outcome: 'payload_invalid' })
      return jsonResponse({ error: 'Payload empty or exceeds 256KB limit' }, 413)
    }

    const parsed = JSON.parse(rawBody) as {
      subscriptions?: unknown
      settings?: unknown
      updatedAt?: unknown
    }

    if (!Array.isArray(parsed.subscriptions)) {
      metric('sync.requests', 1, { method: 'PUT', outcome: 'schema_invalid' })
      return jsonResponse({ error: 'subscriptions must be an array' }, 400)
    }

    // Always stamp with server-authoritative time so device clock skew
    // between Mac and iPhone can never cause newer edits to be ignored.
    const updatedAt = Date.now()

    const payload = {
      version: 1,
      updatedAt,
      subscriptions: parsed.subscriptions,
      settings: parsed.settings ?? null,
    }

    await put(blobPathFor(syncId), JSON.stringify(payload), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 0,
    })

    metric('sync.requests', 1, { method: 'PUT', outcome: 'success' })
    return jsonResponse(
      { ok: true, updatedAt, count: parsed.subscriptions.length },
      200
    )
  } catch (error) {
    console.error('[api/sync] PUT failed:', error)
    metric('sync.requests', 1, { method: 'PUT', outcome: 'error' })
    return jsonResponse({ error: 'Failed to save synced data' }, 500)
  } finally {
    metric('sync.duration_ms', performance.now() - startedAt, { method: 'PUT' })
  }
}
