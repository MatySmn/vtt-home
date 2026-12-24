/** An error the backend reported as a code, or 'network' if it couldn't be reached. */
export class ApiError extends Error {
  constructor(public readonly code: string) {
    super(code)
  }
}

let unauthorized = () => {}

/** Sets what happens when the server no longer accepts the session. */
export function onUnauthorized(handler: () => void) {
  unauthorized = handler
}

type Body = FormData | object | undefined

async function request<T>(method: string, path: string, body?: Body, signal?: AbortSignal): Promise<T> {
  const isForm = body instanceof FormData
  let response: Response
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    })
  }
  catch {
    throw new ApiError('network')
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    if (payload.error === 'unauthorized') {
      unauthorized()
    }
    throw new ApiError(payload.error ?? 'internal')
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: Body, signal?: AbortSignal) => request<T>('POST', path, body, signal),
  put: (path: string, body: Body) => request<void>('PUT', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

/** An image file, or the URL the server loads the image from. */
export type ImageSource = File | string

export function imageForm(source: ImageSource): FormData {
  const form = new FormData()
  form.append(typeof source === 'string' ? 'url' : 'file', source)
  return form
}

/** Form data for an image upload, named after the file and put into a folder. */
export function uploadForm(source: ImageSource, folderId: string | null = null): FormData {
  const form = imageForm(source)
  const fileName = typeof source === 'string' ? fileNameOf(source) : source.name
  form.append('name', fileName.replace(/\.[^.]+$/, '').slice(0, 100) || fileName)
  if (folderId) {
    form.append('folderId', folderId)
  }
  return form
}

/** The file name at the end of a URL, or the host if there is none. */
function fileNameOf(url: string): string {
  const { pathname, hostname } = new URL(url)
  const name = pathname.split('/').findLast(Boolean) ?? hostname
  try {
    return decodeURIComponent(name)
  }
  catch {
    return name
  }
}

export function campaignPath(campaignId: string): string {
  return `/api/campaigns/${campaignId}`
}

export function fileUrl(campaignId: string, name: string): string {
  return `/files/${campaignId}/${name}`
}

export function thumbUrl(campaignId: string, sceneId: string): string {
  return fileUrl(campaignId, `${sceneId}_thumb`)
}
