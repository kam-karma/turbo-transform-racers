/**
 * The 12 cars (spec §10.1): pure data and lookup. Re-exported by catalog.ts; kept in its own
 * module so mods.ts can build per-car mastery mods without an import cycle.
 * Names and blurbs are getters so L() runs when they are shown, not at import.
 */
import { L } from '../i18n'
import type { CupId } from './cups'

export type CarId = string

export interface CarStats {
  readonly speed: number
  readonly accel: number
  readonly handling: number
}

export interface CarDef {
  readonly id: CarId
  readonly name: string
  /** Relative GLB path; './models/hero.glb' for the starter, './models/car-<id>.glb' for the rest. */
  readonly model: string
  /** Gold price. 0 = free (starter) or not for sale (boss prize, see `unlock`). */
  readonly price: number
  /** Present on prize cars: granted the first time this cup's boss is beaten, never sold. */
  readonly unlock?: { readonly cup: CupId }
  /** 1..10 each. */
  readonly stats: CarStats
  /** One-line character blurb for the garage card (a getter: L() runs when it is read). */
  readonly character: string
  /** Dominant body hue in degrees (0..359): UI accents, and the base for paint hue shifts. */
  readonly hue: number
}

export const STARTER_CAR: CarId = 'kivilcim'

const model = (id: string): string => `./models/car-${id}.glb`

export const CARS: readonly CarDef[] = [
  {
    id: 'kivilcim',
    get name() { return L('Kıvılcım', 'Sparky') },
    model: './models/hero.glb',
    price: 0,
    stats: { speed: 5, accel: 5, handling: 5 },
    get character() { return L('Her yarışa gülerek başlar, hiç pes etmez.', 'Starts every race with a grin and never gives up.') },
    hue: 48,
  },
  {
    id: 'kumbocegi',
    get name() { return L('Kum Böceği', 'Sand Bug') },
    model: model('kumbocegi'),
    price: 1000,
    stats: { speed: 4, accel: 7, handling: 7 },
    get character() { return L('Hafif ve çevik bir buggy; virajlarda dans eder.', 'A light, nimble buggy that dances through corners.') },
    hue: 205,
  },
  {
    id: 'pitircik',
    get name() { return L('Pıtırcık', 'Pipsqueak') },
    model: model('pitircik'),
    price: 1800,
    stats: { speed: 4, accel: 8, handling: 7 },
    get character() { return L('Minicik ama uzun bir böcek limuzin; dönüşümleri şimşek gibi.', 'A tiny bug limo with lightning-fast transforms.') },
    hue: 322,
  },
  {
    id: 'roket',
    get name() { return L('Roket', 'Rocket') },
    model: model('roket'),
    price: 0,
    unlock: { cup: 'adalar-bronz' },
    stats: { speed: 7, accel: 7, handling: 4 },
    get character() { return L('Arkasında roket, önünde bulutlar; düz yolda yakalanmaz.', 'Rockets behind, clouds ahead; untouchable on straights.') },
    hue: 272,
  },
  {
    id: 'tosbik',
    get name() { return L('Tosbik', 'Chunky') },
    model: model('tosbik'),
    price: 2500,
    stats: { speed: 5, accel: 5, handling: 7 },
    get character() { return L('Sağlam kasalı turuncu kamyonet; tümseklere aldırmaz.', 'A tough orange pickup that shrugs off every bump.') },
    hue: 28,
  },
  {
    id: 'nane',
    get name() { return L('Nane', 'Mint') },
    model: model('nane'),
    price: 4000,
    stats: { speed: 6, accel: 6, handling: 7 },
    get character() { return L('Yerden bir karış yukarıda süzülen serin minibüs.', 'A cool minibus that hovers just above the road.') },
    hue: 158,
  },
  {
    id: 'firtina',
    get name() { return L('Fırtına', 'Storm') },
    model: model('firtina'),
    price: 0,
    unlock: { cup: 'dev-ev-bronz' },
    stats: { speed: 8, accel: 5, handling: 3 },
    get character() { return L('Kocaman tekerlekli canavar kamyon; ağır ama durdurulamaz.', 'A monster truck on huge wheels; heavy but unstoppable.') },
    hue: 2,
  },
  {
    id: 'cakal',
    get name() { return L('Çakal', 'Jackal') },
    model: model('cakal'),
    price: 6000,
    stats: { speed: 6, accel: 6, handling: 9 },
    get character() { return L('Her yolu bilen yeşil cip; kaygan zeminde bile şaşmaz.', 'A green jeep that knows every road; steady even on slick ground.') },
    hue: 118,
  },
  {
    id: 'buzul',
    get name() { return L('Buzul', 'Glacier') },
    model: model('buzul'),
    price: 0,
    unlock: { cup: 'adalar-gumus' },
    stats: { speed: 7, accel: 7, handling: 8 },
    get character() { return L('Buz mavisi kar yarışçısı; soğukkanlı ve kaymaz.', 'An ice-blue snow racer; cool-headed and grippy.') },
    hue: 192,
  },
  {
    id: 'simsek',
    get name() { return L('Şimşek', 'Bolt') },
    model: model('simsek'),
    price: 9000,
    stats: { speed: 9, accel: 7, handling: 6 },
    get character() { return L('Bembeyaz formül arabası; ışıktan hızlı olduğunu iddia eder.', 'A snow-white formula car that claims to outrun light.') },
    hue: 212,
  },
  {
    id: 'magma',
    get name() { return L('Magma', 'Magma') },
    model: model('magma'),
    price: 0,
    unlock: { cup: 'neon-bronz' },
    stats: { speed: 9, accel: 8, handling: 5 },
    get character() { return L('Kaputundan lav fokurdayan sıcak kanlı hotrod.', 'A hot-blooded hotrod with lava bubbling under the hood.') },
    hue: 14,
  },
  {
    id: 'kartal',
    get name() { return L('Altın Kartal', 'Golden Eagle') },
    model: model('kartal'),
    price: 15000,
    stats: { speed: 10, accel: 8, handling: 8 },
    get character() { return L('Siyah-altın süper araba; garajın en parlak yıldızı.', 'A black-and-gold supercar; the brightest star in the garage.') },
    hue: 44,
  },
]

const CAR_BY_ID: ReadonlyMap<CarId, CarDef> = new Map(CARS.map((c) => [c.id, c]))

export function carById(id: CarId): CarDef | undefined {
  return CAR_BY_ID.get(id)
}
