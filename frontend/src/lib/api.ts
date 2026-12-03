import { readEventStream } from './sse'
import type {
  ArticlePreview,
  Conversion,
  ConversionEvent,
  Features,
  ListenOptions,
  Voice,
} from './types'

const BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export class ApiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

const OFFLINE = new ApiError(
  'network',
  "Can't reach NewsCast right now. Check your connection and try again.",
)

export function apiUrl(path: string): string {
  return `${BASE}${path}`
}

async function errorFrom(response: Response): Promise<ApiError> {
  try {
    const body = await response.json()
    if (body?.error?.message) return new ApiError(body.error.code, body.error.message)
  } catch {
    // Non-JSON error page (e.g. a proxy); fall through to the generic message.
  }
  return new ApiError('http_error', 'Something went wrong on our side. Try again in a moment.')
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(apiUrl(path), init)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw OFFLINE
  }
  if (!response.ok) throw await errorFrom(response)
  return response
}

export async function getConversion(id: string): Promise<Conversion> {
  return (await request(`/api/v1/conversions/${id}`)).json()
}

export async function getVoices(): Promise<{ default: string; voices: Voice[] }> {
  return (await request('/api/v1/voices')).json()
}

export async function getFeatures(): Promise<Features> {
  return (await request('/api/v1/features')).json()
}

export async function previewArticle(url: string): Promise<ArticlePreview> {
  const response = await request('/api/v1/previews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  return response.json()
}

/** Start a conversion and yield its events as they stream in. */
export async function* streamConversion(
  url: string,
  options: ListenOptions,
  signal: AbortSignal,
): AsyncGenerator<ConversionEvent> {
  const response = await request('/api/v1/conversions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, ...options }),
    signal,
  })
  if (!response.body) throw OFFLINE
  try {
    for await (const { event, data } of readEventStream(response.body)) {
      yield { event, data: JSON.parse(data) } as ConversionEvent
    }
  } catch (error) {
    if (signal.aborted) throw error
    throw new ApiError('stream_interrupted', 'The connection dropped while preparing audio.')
  }
}
