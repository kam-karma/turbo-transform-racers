/**
 * Where the game keeps things between visits. On CrazyGames this is the SDK Data module
 * (progress follows the player's CrazyGames account); everywhere else browser localStorage.
 * The portal store is chosen once at boot (main.ts), after the SDK is ready and before
 * anything is read.
 */

/** The part of `localStorage` the game uses; the CrazyGames Data module has the same shape. */
export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

let portalStore: KeyValueStore | null = null

/** Sends saves to the portal's store instead of localStorage (`null` → back to localStorage). */
export function usePortalStore(store: KeyValueStore | null): void {
  portalStore = store
}

/** Browser localStorage, or null where even touching it throws (some sandboxed iframes). */
export function browserStore(): KeyValueStore | null {
  try {
    return (globalThis as { localStorage?: KeyValueStore }).localStorage ?? null
  } catch {
    return null
  }
}

/** The store saves should use: the portal's when set, else localStorage, else null (memory only). */
export function gameStorage(): KeyValueStore | null {
  return portalStore ?? browserStore()
}

/**
 * For code that still reads localStorage directly (src/ui/settings.ts): copies each key's
 * portal value into localStorage at boot, so the next local read sees the synced value.
 * A key the portal does not hold keeps its local value. Nothing here throws.
 */
export function pullFromPortal(keys: readonly string[], portal = portalStore, local = browserStore()): void {
  if (portal === null || local === null) return
  for (const key of keys) {
    try {
      const value = portal.getItem(key)
      if (value !== null) local.setItem(key, value)
    } catch (error) {
      console.error(`Could not read "${key}" from the portal store:`, error)
    }
  }
}

/** The other half of pullFromPortal: after a local write, copies the key's value to the portal. */
export function pushToPortal(key: string, portal = portalStore, local = browserStore()): void {
  if (portal === null || local === null) return
  try {
    const value = local.getItem(key)
    if (value === null) portal.removeItem(key)
    else portal.setItem(key, value)
  } catch (error) {
    console.error(`Could not write "${key}" to the portal store:`, error)
  }
}
