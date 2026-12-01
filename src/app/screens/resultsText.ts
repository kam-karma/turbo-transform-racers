/** Pure text helpers for the results screen (unit tested). */
import { L } from '../../i18n'
import type { RaceOutcome } from '../../modes/types'
import { ordinal } from '../../ui/format'

export function resultTitle(o: Pick<RaceOutcome, 'place' | 'bossBeaten'>, boss: boolean): { text: string; icon: string } {
  if (boss) return o.bossBeaten === true ? { text: L("BOSS'U YENDİN!", 'BOSS BEATEN!'), icon: 'trophy-gold' } : { text: L('Az kaldı! Bir daha dene', 'So close! Try again'), icon: 'boss' }
  switch (o.place) {
    case 1: return { text: L('BİRİNCİ OLDUN!', 'YOU WON!'), icon: 'trophy-gold' }
    case 2: return { text: L('İKİNCİ OLDUN!', '2ND PLACE!'), icon: 'trophy-silver' }
    case 3: return { text: L('ÜÇÜNCÜ OLDUN!', '3RD PLACE!'), icon: 'trophy-bronze' }
    default: return { text: L(`${Math.max(1, Math.round(o.place))}. oldun`, `${ordinal(o.place)} place`), icon: 'flag' }
  }
}

/** First letter of a racer name for the podium avatar ("Senin rekorun" → "S"). */
export function rowInitial(name: string): string {
  const letter = [...name.trim()].find((ch) => /\p{L}|\p{N}/u.test(ch))
  return letter === undefined ? '?' : letter.toLocaleUpperCase('tr')
}
