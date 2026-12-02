const apiBase = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/+$/, '')
const assetBase = apiBase.replace(/\/api\/?$/, '')

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${apiBase}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    })
  } catch {
    throw new ApiError('Unable to reach Musibanda. Check your connection and try again.', 0)
  }

  if (response.status === 204) return undefined as T

  const data = (await response.json().catch(() => null)) as { message?: string } | null
  if (!response.ok) {
    throw new ApiError(data?.message ?? 'The request could not be completed.', response.status)
  }
  return data as T
}

export function getAssetUrl(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl
  if (!imageUrl.startsWith('/') || imageUrl.startsWith('//')) return null
  return `${assetBase}${imageUrl}`
}

export async function uploadProfileImage(file: File): Promise<{ profileImageUrl: string }> {
  const formData = new FormData()
  formData.append('image', file)

  let response: Response
  try {
    response = await fetch(`${apiBase}/profile-image`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      body: formData,
    })
  } catch {
    throw new ApiError('Unable to reach Musibanda. Check your connection and try again.', 0)
  }

  const data = (await response.json().catch(() => null)) as { profileImageUrl?: string; message?: string } | null
  if (!response.ok) {
    throw new ApiError(data?.message ?? 'The image could not be uploaded.', response.status)
  }
  if (!data?.profileImageUrl) {
    throw new ApiError('The server did not return the uploaded image.', response.status)
  }
  return { profileImageUrl: data.profileImageUrl }
}
