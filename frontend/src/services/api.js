const RAW_BASE = import.meta.env.VITE_API_BASE_URL || '/api'
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '')
export const API_ORIGIN = API_BASE_URL === '/api' ? '' : API_BASE_URL.replace(/\/api$/, '')

const TOKEN_KEY = 'event_manager_token'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage errors
  }
}

export function resolvePosterUrl(posterUrl) {
  if (!posterUrl) return null
  if (posterUrl.startsWith('http://') || posterUrl.startsWith('https://')) return posterUrl
  return `${API_ORIGIN}${posterUrl}`
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, isFormData = false, headers = {} } = options
  const token = getStoredToken()

  const finalHeaders = { ...headers }
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`
  }
  if (!isFormData && body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json'
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: finalHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    const err = new Error('Unable to connect to the server. Please verify the backend is running.')
    err.status = 0
    throw err
  }

  let payload = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    payload = await response.json()
  }

  if (!response.ok) {
    const err = new Error(payload?.error || `Request failed with status ${response.status}.`)
    err.status = response.status
    err.fields = payload?.fields || {}
    throw err
  }

  return payload
}

export async function apiDownload(path, fallbackFilename = 'export.xlsx') {
  const token = getStoredToken()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_BASE_URL}${path}`, { method: 'GET', headers })
  if (!response.ok) {
    let msg = `Download failed (${response.status}).`
    try {
      const data = await response.json()
      if (data?.error) msg = data.error
    } catch {
      // ignore
    }
    throw new Error(msg)
  }

  const disposition = response.headers.get('content-disposition') || ''
  const match = disposition.match(/filename="?([^"]+)"?/i)
  const filename = match ? match[1] : fallbackFilename

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
