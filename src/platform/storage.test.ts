import { afterEach, describe, expect, it, vi } from 'vitest'
import { gameStorage, pullFromPortal, pushToPortal, usePortalStore, type KeyValueStore } from './storage'

function memory(init: Record<string, string> = {}): KeyValueStore & { readonly map: Map<string, string> } {
  const map = new Map(Object.entries(init))
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  }
}

afterEach(() => {
  usePortalStore(null)
  vi.restoreAllMocks()
})

describe('game storage', () => {
  it('uses the portal store once set, otherwise the browser (none in node)', () => {
    expect(gameStorage()).toBeNull()
    const portal = memory()
    usePortalStore(portal)
    expect(gameStorage()).toBe(portal)
  })

  it('copies portal values into local storage, keeping local ones the portal lacks', () => {
    const portal = memory({ a: 'cloud' })
    const local = memory({ a: 'old', b: 'local' })
    pullFromPortal(['a', 'b'], portal, local)
    expect(local.map.get('a')).toBe('cloud')
    expect(local.map.get('b')).toBe('local')
  })

  it('pushes a local write (or removal) to the portal', () => {
    const portal = memory({ gone: 'x' })
    const local = memory({ a: '1' })
    pushToPortal('a', portal, local)
    pushToPortal('gone', portal, local)
    expect(portal.map.get('a')).toBe('1')
    expect(portal.map.has('gone')).toBe(false)
  })

  it('never throws when a store does', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('no')
      },
      setItem: () => {
        throw new Error('no')
      },
      removeItem: () => {
        throw new Error('no')
      },
    }
    expect(() => pullFromPortal(['a'], broken, memory())).not.toThrow()
    expect(() => pushToPortal('a', broken, memory({ a: '1' }))).not.toThrow()
    expect(() => pullFromPortal(['a'], null, memory())).not.toThrow()
  })
})
