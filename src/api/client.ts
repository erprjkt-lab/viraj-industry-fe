import { useAuthStore } from '@/store/authStore'

export class ApiRequestError extends Error {
  status: number
  fieldErrors?: Record<string, string[]>

  constructor(message: string, status: number, fieldErrors?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type QueryValue = string | number | boolean | undefined

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, QueryValue>
}

const BASE_URL = import.meta.env.VITE_API_BASE_URL

// Track concurrent 401s to prevent logout spam
let last401Time = 0
const LOGOUT_COOLDOWN = 1000 // Only logout once per second max

export function _reset401Cooldown(): void {
  last401Time = 0
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${BASE_URL}${path}`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

// The hosted backend sits behind Hostinger's WAF, which rejects a burst of
// requests from one IP (403 with no CORS headers, or 429). A single user
// action can easily fan out past that: a detail page mounts a dozen queries,
// and a save invalidates all of them at once. So every request passes through
// a fixed-size in-flight gate, and a 429 is retried rather than surfaced.
// ponytail: fixed concurrency, swap for a token bucket if the WAF turns out
// to limit over a time window rather than on burst.
const MAX_IN_FLIGHT = 4
const MAX_429_RETRIES = 2
const MAX_RETRY_DELAY_MS = 10_000
const DEFAULT_COOLDOWN_MS = 2_000

let inFlight = 0
const waiting: Array<() => void> = []

// Shared cooldown. A rate limit applies to the whole app, not to the one
// request that happened to hit it, so a 429 parks every other request too.
// Retrying per-request instead just multiplies the burst that caused it.
let pausedUntil = 0

async function acquireSlot(): Promise<void> {
  if (inFlight < MAX_IN_FLIGHT) {
    inFlight += 1
    return
  }
  await new Promise<void>(resolve => waiting.push(resolve))
}

function releaseSlot(): void {
  // Hand the slot straight to the next waiter so the count never dips and lets
  // an extra request slip in before that waiter resumes.
  const next = waiting.shift()
  if (next) next()
  else inFlight -= 1
}

function cooldownMs(response: Response, attempt: number): number {
  const retryAfter = Number(response.headers.get('Retry-After'))
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS)
  }
  return DEFAULT_COOLDOWN_MS * 2 ** attempt
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function awaitCooldown(): Promise<void> {
  // A loop, not a single wait: another request may extend the cooldown while
  // this one is parked.
  for (
    let remaining = pausedUntil - Date.now();
    remaining > 0;
    remaining = pausedUntil - Date.now()
  ) {
    await sleep(remaining)
  }
}

async function throttledFetch(url: string, init: RequestInit): Promise<Response> {
  await acquireSlot()
  try {
    for (let attempt = 0; ; attempt += 1) {
      await awaitCooldown()
      const response = await fetch(url, init)
      if (response.status !== 429 || attempt === MAX_429_RETRIES) return response
      pausedUntil = Math.max(pausedUntil, Date.now() + cooldownMs(response, attempt))
    }
  } finally {
    releaseSlot()
  }
}

/** Test seam: clears the shared rate-limit cooldown. */
export function _resetThrottle(): void {
  pausedUntil = 0
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query } = options
  const authState = useAuthStore.getState()
  const token = authState.token

  // If no token and not a login request, redirect to login
  if (!token && !path.includes('/login')) {
    const now = Date.now()
    if (now - last401Time > LOGOUT_COOLDOWN) {
      last401Time = now
      authState.clear()
    }
    throw new ApiRequestError('Unauthenticated', 401)
  }

  // A FormData body goes out as-is: the browser has to set Content-Type itself
  // so it can add the multipart boundary. Setting it here would break the upload.
  const isFormData = body instanceof FormData

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await throttledFetch(buildUrl(path, query), {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  } as RequestInit)

  const isJson = response.headers.get('content-type')?.includes('application/json') ?? false
  const payload: unknown = isJson ? await response.json() : undefined

  if (!response.ok) throw toApiError(response, payload)

  return payload as T
}

// A failed response carries its detail in a JSON body when there is one. Shared
// with downloadPdf, whose happy path is a binary stream but whose failures come
// back as the same Laravel JSON — a 422 naming the field, a 403 from RBAC.
function toApiError(response: Response, payload: unknown): ApiRequestError {
  const message =
    (isRecord(payload) && typeof payload.message === 'string' && payload.message) ||
    response.statusText ||
    'Request failed'
  const fieldErrors =
    isRecord(payload) && isRecord(payload.errors)
      ? (payload.errors as Record<string, string[]>)
      : undefined

  if (response.status === 401) {
    const now = Date.now()
    // Only clear auth once per LOGOUT_COOLDOWN to prevent spam logout
    if (now - last401Time > LOGOUT_COOLDOWN) {
      last401Time = now
      useAuthStore.getState().clear()
    }
  }
  return new ApiRequestError(message, response.status, fieldErrors)
}

/** Fetches one of ERP-BE's file endpoints (PDF, CSV export).
 *
 * The response is a binary stream rather than JSON, so it cannot go through
 * apiRequest — but it takes the same auth header and the same in-flight gate,
 * because a sheet of shop-floor labels printed row by row bursts exactly like
 * any other fan-out the WAF objects to.
 */
async function fetchFile(path: string, query?: Record<string, QueryValue>): Promise<Blob> {
  const token = useAuthStore.getState().token
  const response = await throttledFetch(buildUrl(path, query), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })

  if (!response.ok) {
    const isJson = response.headers.get('content-type')?.includes('application/json') ?? false
    throw toApiError(response, isJson ? await response.json().catch(() => undefined) : undefined)
  }

  return response.blob()
}

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** Fetches a file endpoint and hands the browser the file. */
export async function downloadFile(
  path: string,
  /** Including the extension, e.g. `stock-ledger-2026-11-29.csv`. */
  fileName: string,
  query?: Record<string, QueryValue>,
): Promise<void> {
  saveBlob(await fetchFile(path, query), fileName)
}

export function downloadPdf(
  path: string,
  fileName: string,
  query?: Record<string, QueryValue>,
): Promise<void> {
  return downloadFile(path, `${fileName}.pdf`, query)
}

// The frame has to outlive the print dialog, and browsers don't reliably say
// when that closes for a PDF, so the last one stays until the next print.
let clearLastPrint: (() => void) | undefined

/** Fetches a PDF and opens the browser's print dialog on it, without saving it.
 *
 * It prints from a hidden frame rather than a new tab, which popup blockers stop
 * once the PDF has been awaited. A browser that can't show PDFs in the page
 * (most phones) can't print one from there either, so it gets the file instead.
 */
export async function printPdf(
  path: string,
  fileName: string,
  query?: Record<string, QueryValue>,
): Promise<void> {
  const blob = await fetchFile(path, query)
  if (navigator.pdfViewerEnabled === false) {
    saveBlob(blob, `${fileName}.pdf`)
    return
  }

  clearLastPrint?.()
  const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
  const frame = document.createElement('iframe')
  frame.title = `Print ${fileName}`
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  clearLastPrint = () => {
    frame.remove()
    URL.revokeObjectURL(url)
    clearLastPrint = undefined
  }

  await new Promise<void>(resolve => {
    frame.onload = () => resolve()
    frame.src = url
    document.body.appendChild(frame)
  })

  try {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
  } catch {
    // Some browsers don't let a page print their PDF viewer.
    clearLastPrint?.()
    saveBlob(blob, `${fileName}.pdf`)
  }
}

// Laravel 422s put the useful detail in `errors` (e.g. "Insufficient stock
// balance for this item/location/batch/heat/serial combination.") while
// `message` is often just a generic "Validation failed" — surface the field
// errors when present so the user sees what's actually wrong.
export function getErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof ApiRequestError && error.fieldErrors) {
    const messages = Object.values(error.fieldErrors).flat()
    if (messages.length > 0) return messages.join(' ')
  }
  if (error instanceof Error) return error.message
  return fallback
}

/** Resolves a file URL returned by ERP-BE against the API host.
 *
 * Storage URLs are built server-side as `env('APP_URL') . '/storage/...'`. When
 * APP_URL is unset there, the path comes back relative and the browser resolves
 * it against the frontend's own origin, where nothing is served. Anchoring it to
 * the API base URL is correct either way: an absolute URL is returned untouched.
 */
export function resolveFileUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  if (/^https?:\/\//i.test(url)) return url
  return `${BASE_URL.replace(/\/$/, '')}/${url.replace(/^\//, '')}`
}
