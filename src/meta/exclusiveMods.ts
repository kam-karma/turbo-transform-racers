/**
 * Reward-only mods (never sold): five mastery mods per car, plus account-wide trails and horns
 * handed out by pilot levels and the 7-day login calendar. They reuse the existing paint
 * finishes, neon animations, trail effects and horn sounds, so the renderers need no change.
 *
 * Names are getters: L() must run when the text is shown, not when this module loads.
 */
import { L } from '../i18n'
import { CARS, type CarDef } from './cars'
import type { ExclusiveSource, ModCategory, ModDef } from './mods'

/** Number of mastery tiers per car (each unlocks one mod). */
export const MASTERY_TIERS = 5

/** 0xRRGGBB from HSL (h in degrees, s and l in 0..1). */
export function hslHex(h: number, s: number, l: number): number {
  const hh = ((h % 360) + 360) % 360
  const k = (n: number): number => (n + hh / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number): number => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))
  return (f(0) << 16) | (f(8) << 8) | f(4)
}

function mod(id: string, category: ModCategory, name: () => string, price: number, exclusive: ExclusiveSource, value: Record<string, number | string>): ModDef {
  return Object.freeze({
    id,
    category,
    get name(): string {
      return name()
    },
    price,
    videos: 0 as const,
    accountWide: category === 'trail' || category === 'horn',
    value: Object.freeze({ ...value }),
    exclusive: Object.freeze(exclusive),
  })
}

/** Mastery mod id for a car and tier 1..5. */
export function masteryModId(carId: string, tier: number): string {
  const cat = tier % 2 === 0 ? 'neon' : 'paint'
  return `${cat}-usta-${carId}-${tier}`
}

/** Tier names, shown on tiles and reward notes. */
export function masteryModName(tier: number): string {
  switch (tier) {
    case 1: return L('Şampiyon Boyası', 'Champion Paint')
    case 2: return L('İmza Neonu', 'Signature Neon')
    case 3: return L('Derin Metalik', 'Deep Metallic')
    case 4: return L('Lazer Neonu', 'Laser Neon')
    default: return L('Efsane Krom', 'Legend Chrome')
  }
}

/**
 * Five looks built from the car's own hue: a complementary gloss, a pulsing neon in its colour,
 * a deep metallic, a chasing laser neon in the complementary colour and a chrome finish.
 */
function masteryMods(car: CarDef): ModDef[] {
  const h = car.hue
  const comp = (h + 180) % 360
  const src = (tier: number): ExclusiveSource => ({ kind: 'mastery', car: car.id, tier })
  const name = (tier: number) => (): string => masteryModName(tier)
  const metalHue = (h + 120) % 360
  return [
    mod(masteryModId(car.id, 1), 'paint', name(1), 600, src(1), { finish: 'gloss', color: hslHex(comp, 0.85, 0.55), hue: comp, sat: 1.15, light: 1 }),
    mod(masteryModId(car.id, 2), 'neon', name(2), 800, src(2), { part: 'neon', color: hslHex(h, 1, 0.6), anim: 'pulse' }),
    mod(masteryModId(car.id, 3), 'paint', name(3), 1200, src(3), { finish: 'metal', color: hslHex(metalHue, 0.7, 0.36), hue: metalHue, sat: 1.15, light: 0.6 }),
    mod(masteryModId(car.id, 4), 'neon', name(4), 1600, src(4), { part: 'neon', color: hslHex(comp, 1, 0.62), anim: 'chase' }),
    mod(masteryModId(car.id, 5), 'paint', name(5), 2500, src(5), { finish: 'chrome', color: hslHex(h, 0.9, 0.62), hue: h, sat: 1.2, light: 1.2 }),
  ]
}

const LEVEL: ExclusiveSource = { kind: 'level' }
const CALENDAR: ExclusiveSource = { kind: 'calendar' }

/** Account-wide trails and horns from pilot levels and the day-7 calendar prize. */
function rewardMods(): ModDef[] {
  return [
    mod('trail-yildizyagmuru', 'trail', () => L('Yıldız Yağmuru', 'Star Shower'), 2000, CALENDAR, { part: 'trail-yildiz', color: 0xffe066, color2: 0xffffff }),
    mod('trail-kuzeyisigi', 'trail', () => L('Kuzey Işığı', 'Aurora'), 2000, CALENDAR, { part: 'trail-isik', color: 0x3cffb4, color2: 0x9b4dff }),
    mod('horn-devgemi', 'horn', () => L('Dev Gemi', 'Mega Ship'), 1500, CALENDAR, { sound: 'horn-gemi', pitch: 0.62 }),
    mod('trail-sekerkopugu', 'trail', () => L('Şeker Köpüğü', 'Candy Foam'), 2000, CALENDAR, { part: 'trail-baloncuk', color: 0xff8fd0, color2: 0xfff27a }),
    mod('trail-pilot', 'trail', () => L('Pilot Dumanı', 'Ace Contrail'), 1500, LEVEL, { part: 'trail-isik', color: 0xffffff, color2: 0x39b4ff }),
    mod('horn-yavrudino', 'horn', () => L('Yavru Dino', 'Baby Dino'), 1200, LEVEL, { sound: 'horn-dino', pitch: 1.55 }),
    mod('trail-sampiyon', 'trail', () => L('Şampiyon Alevi', 'Champion Flame'), 2500, LEVEL, { part: 'trail-ejderha', color: 0x2a6bff, color2: 0x39f2ff }),
  ]
}

export const EXCLUSIVE_MODS: readonly ModDef[] = [...CARS.flatMap(masteryMods), ...rewardMods()]

/** Day-7 calendar prizes, in the order the weeks hand them out. */
export const CALENDAR_PRIZES: readonly string[] = ['trail-yildizyagmuru', 'trail-kuzeyisigi', 'horn-devgemi', 'trail-sekerkopugu']
