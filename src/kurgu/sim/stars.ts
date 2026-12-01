/**
 * The three star goals of a Kurgu race (spec §8.3, contract "Stars"): first place, the hidden
 * part, and the track's own challenge. The Robot Süpürge race has its own three.
 */
import type { Challenge } from './kurguTrack'
import { L } from '../../i18n'

export interface KurguTally {
  readonly place: number
  readonly hidden: boolean
  readonly combos: number
  readonly gatesOk: number
  readonly gatesTotal: number
  readonly coins: number
  readonly knocks: number
  readonly smashes: number
  readonly catches: number
}

export type Stars = readonly [boolean, boolean, boolean]
export type StarLabels = readonly [string, string, string]

export function challengeLabel(c: Challenge): string {
  switch (c.kind) {
    case 'combo': return L('Bir kombo yap', 'Make a combo')
    case 'gates': return L('Tüm kapılardan parçayla geç', 'Pass every gate with the right part')
    case 'coins': return L(`${c.n} para topla`, `Collect ${c.n} coins`)
    case 'noKnock': return L('Hiç parça düşürme', "Don't lose a single part")
    case 'smash': return L(`${c.n} engel kır`, `Smash ${c.n} obstacles`)
  }
}

function challengeMet(c: Challenge, t: KurguTally): boolean {
  switch (c.kind) {
    case 'combo': return t.combos > 0
    case 'gates': return t.gatesOk >= t.gatesTotal
    case 'coins': return t.coins >= c.n
    case 'noKnock': return t.knocks === 0
    case 'smash': return t.smashes >= c.n
  }
}

export function kurguStars(c: Challenge, t: KurguTally, boss: boolean): { stars: Stars; labels: StarLabels } {
  if (boss) {
    return {
      stars: [true, t.catches === 0, t.gatesOk >= t.gatesTotal],
      labels: [L('Süpürgeden kaç', 'Escape the vacuum'), L('Hiç yakalanma', 'Never get caught'), L('Üç kapıyı da parçayla geç', 'Pass all 3 gates with the right part')],
    }
  }
  return { stars: [t.place === 1, t.hidden, challengeMet(c, t)], labels: [L('Birinci ol', 'Finish 1st'), L('Gizli parçayı bul', 'Find the secret part'), challengeLabel(c)] }
}
