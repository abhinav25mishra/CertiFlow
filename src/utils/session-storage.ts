const PREFIX = 'certiflow:session:v1:'

export function readSession<T>(key: string): T | null {
  try {
    const value = sessionStorage.getItem(PREFIX + key)

    return value === null
      ? null
      : JSON.parse(value) as T
  } catch {
    return null
  }
}

export function writeSession<T>(
  key: string,
  value: T
): boolean {
  try {
    sessionStorage.setItem(
      PREFIX + key,
      JSON.stringify(value)
    )

    return true
  } catch {
    removeSession(key)

    return false
  }
}

export function removeSession(key: string): void {
  try {
    sessionStorage.removeItem(PREFIX + key)
  } catch {
    // Storage may be unavailable in restricted browsers.
  }
}

export function clearWorkspaceSession(): void {
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index)

      if (key?.startsWith(PREFIX)) {
        sessionStorage.removeItem(key)
      }
    }
  } catch {
    // Authentication must continue even if storage is unavailable.
  }
}
