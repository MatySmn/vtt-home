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

async function request<T>(method: string, path: string, body?: Body): Promise<T> {
  const isForm = body instanceof FormData
  let response: Response
  try {
    response = await fetch(path, {
      method,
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
  post: <T>(path: string, body?: Body) => request<T>('POST', path, body),
  put: (path: string, body: Body) => request<void>('PUT', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

/** Form data for an image upload, named after the file and put into a folder. */
export function uploadForm(file: File, folderId: string | null = null): FormData {
  const form = new FormData()
  form.append('file', file)
  form.append('name', file.name.replace(/\.[^.]+$/, '').slice(0, 100) || file.name)
  if (folderId) {
    form.append('folderId', folderId)
  }
  return form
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
