/**
 * Kurgu Kupası toy parts: four slots on the car, nine parts, the combos two parts make
 * together, and the rarity used for the results' "garaja götür" (keep the part) offer.
 * Pure data and immutable helpers; no Three.js.
 */
import { L } from '../../i18n'
export type Slot = 'front' | 'side' | 'back' | 'wheels'
export type PartId = 'drill' | 'bumper' | 'magnet' | 'wing' | 'rocket' | 'propeller' | 'bigwheel' | 'float' | 'treads'

export const SLOTS: readonly Slot[] = ['front', 'side', 'back', 'wheels']

export interface PartDef {
  readonly id: PartId
  readonly slot: Slot
  /** Player-facing name (localized getter). */
  readonly name: string
  /** One-line description of what it does (localized getter). */
  readonly does: string
  /** 1 common … 3 rare. A shiny (golden) pickup always counts as the rarest. */
  readonly rarity: 1 | 2 | 3
  /** Accent colour for HUD and pickup bubble (CSS hex). */
  readonly color: string
}

/** Name and description are getters: L() picks the language at read time (never at import). */
function part(id: PartId, slot: Slot, rarity: 1 | 2 | 3, color: string, tr: readonly [string, string], en: readonly [string, string]): PartDef {
  return { id, slot, rarity, color, get name() { return L(tr[0], en[0]) }, get does() { return L(tr[1], en[1]) } }
}

export const PART_DEFS: Readonly<Record<PartId, PartDef>> = {
  drill: part('drill', 'front', 2, '#ff8a3d', ['Kalemtıraş Matkap', 'Oyuncak duvarları deler'], ['Sharpener Drill', 'Drills through toy walls']),
  bumper: part('bumper', 'front', 1, '#ff7eb6', ['Silgi Tampon', 'Çarpınca yavaşlamazsın'], ['Eraser Bumper', "Bumps don't slow you down"]),
  magnet: part('magnet', 'front', 1, '#ff4d5e', ['Ataş Mıknatıs', 'Paraları çeker'], ['Paperclip Magnet', 'Pulls in coins']),
  wing: part('wing', 'side', 2, '#4fc3ff', ['Blok Kanat', 'Boşlukların üstünden süzülür'], ['Block Wings', 'Glides over gaps']),
  rocket: part('rocket', 'back', 3, '#ffcf3a', ['Kalem Roket', 'Rampadan uçurur'], ['Pencil Rocket', 'Launches you off ramps']),
  propeller: part('propeller', 'back', 2, '#62e3b1', ['Oyuncak Pervane', 'Suda iter'], ['Toy Propeller', 'Pushes you through water']),
  bigwheel: part('bigwheel', 'wheels', 1, '#b58cff', ['Makara Dev Tekerlek', 'Engelleri ezer, halıda hızlı'], ['Spool Monster Wheels', 'Crushes obstacles, fast on rugs']),
  float: part('float', 'wheels', 1, '#3ad1e8', ['Şamandıra Tekerlek', 'Suda yüzer'], ['Float Wheels', 'Floats on water']),
  treads: part('treads', 'wheels', 2, '#9be15d', ['Paletli Tekerlek', 'Dik duvarlara tırmanır'], ['Tank Treads', 'Climbs steep walls']),
}

export const PART_IDS: readonly PartId[] = ['drill', 'bumper', 'magnet', 'wing', 'rocket', 'propeller', 'bigwheel', 'float', 'treads']

export interface Attached {
  readonly id: PartId
  /** Golden pickup: rare, offered at the results. */
  readonly shiny: boolean
  /** Attach order, for "the last attached part falls off first". */
  readonly order: number
}

export type Loadout = Readonly<Record<Slot, Attached | null>> & { readonly seq: number }

export const emptyLoadout = (): Loadout => ({ front: null, side: null, back: null, wheels: null, seq: 0 })

export function attach(lo: Loadout, id: PartId, shiny: boolean): { loadout: Loadout; replaced: Attached | null } {
  const slot = PART_DEFS[id].slot
  const seq = lo.seq + 1
  return { loadout: { ...lo, [slot]: { id, shiny, order: seq }, seq }, replaced: lo[slot] }
}

export function knockOff(lo: Loadout): { loadout: Loadout; lost: Attached | null } {
  let slot: Slot | null = null
  for (const s of SLOTS) {
    const a = lo[s]
    if (a !== null && (slot === null || a.order > (lo[slot]?.order ?? -1))) slot = s
  }
  if (slot === null) return { loadout: lo, lost: null }
  return { loadout: { ...lo, [slot]: null }, lost: lo[slot] }
}

export const hasPart = (lo: Loadout, id: PartId): boolean => lo[PART_DEFS[id].slot]?.id === id

export const partsOf = (lo: Loadout): Attached[] => SLOTS.map((s) => lo[s]).filter((a): a is Attached => a !== null)

export type ComboId = 'flight' | 'ball' | 'driller' | 'speedboat' | 'miner' | 'tank'

export interface ComboDef {
  readonly id: ComboId
  readonly parts: readonly [PartId, PartId]
  readonly name: string
  readonly does: string
}

function combo(id: ComboId, parts: readonly [PartId, PartId], tr: readonly [string, string], en: readonly [string, string]): ComboDef {
  return { id, parts, get name() { return L(tr[0], en[0]) }, get does() { return L(tr[1], en[1]) } }
}

export const COMBOS: readonly ComboDef[] = [
  combo('flight', ['wing', 'rocket'], ['Kısa Uçuş', 'Rampadan havalanıp uçarsın'], ['Sky Hop', 'Take off from ramps and fly']),
  combo('ball', ['magnet', 'bigwheel'], ['Yuvarlanan Çöp Topu', 'Bütün paraları süpürürsün'], ['Junk Ball', 'Sweep up every coin']),
  combo('driller', ['drill', 'rocket'], ['Delici Füze', 'Duvar kırınca turbo'], ['Drill Missile', 'Turbo when you break walls']),
  combo('speedboat', ['float', 'propeller'], ['Sürat Teknesi', 'Suda uçarcasına gidersin'], ['Speedboat', 'Fly across the water']),
  combo('miner', ['drill', 'treads'], ['Madenci', 'Tırmanışta turbo'], ['Miner', 'Turbo on climbs']),
  combo('tank', ['bumper', 'bigwheel'], ['Oyuncak Tank', 'Engel çarpınca hızlanırsın'], ['Toy Tank', 'Hitting obstacles speeds you up']),
]

export const comboDef = (id: ComboId): ComboDef => COMBOS.find((c) => c.id === id) as ComboDef

export const activeCombos = (lo: Loadout): ComboId[] => COMBOS.filter((c) => hasPart(lo, c.parts[0]) && hasPart(lo, c.parts[1])).map((c) => c.id)

export const hasCombo = (lo: Loadout, id: ComboId): boolean => {
  const c = comboDef(id)
  return hasPart(lo, c.parts[0]) && hasPart(lo, c.parts[1])
}

/** The part worth offering to keep: shiny first, then the highest rarity (≥ 2); null if none. */
export function rarestPart(parts: readonly Attached[]): Attached | null {
  let best: Attached | null = null
  let bestScore = 1
  for (const p of parts) {
    const score = p.shiny ? 10 + PART_DEFS[p.id].rarity : PART_DEFS[p.id].rarity
    if (score > bestScore) {
      best = p
      bestScore = score
    }
  }
  return best
}
