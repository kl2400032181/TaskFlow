export const TOKEN_STORAGE_KEY = 'taskflow_token'

export function getStoredToken() {
  return window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('A valid authentication token is required.')
  }
  window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken() {
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY)
}
