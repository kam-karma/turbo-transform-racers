/** The player's best run per track, kept in the game store (gameStorage) as an encoded ghost. */
import { gameStorage } from '../platform/storage'
import { decodeGhost, encodeGhost, type Ghost } from '../sim/ghost'

export interface PlayerBest {
  readonly ghost: Ghost
}

const key = (trackId: string): string => `kupa-avcilari-best-${trackId}-v1`

export function loadBest(trackId: string): PlayerBest | null {
  try {
    const text = gameStorage()?.getItem(key(trackId)) ?? null
    return text === null ? null : { ghost: { ...decodeGhost(text), id: 'you-best' } }
  } catch {
    return null
  }
}

export function saveBest(trackId: string, ghost: Ghost): void {
  try {
    gameStorage()?.setItem(key(trackId), encodeGhost(ghost))
  } catch {
    // Storage full or blocked: the record simply is not kept.
  }
}
