/** Small DOM pieces shared by the retention screens: reward tiles, the level ring, dots, ticks. */
import { L } from '../i18n'
import { carById, modById } from '../meta/catalog'
import { rewardIcon, rewardName, type Reward } from '../meta/grants'
import { formatGold } from '../ui/format'
import { icon } from '../ui/icon'
import { el } from './dom'
import { carIcon } from './screens/garage'
import { swatch } from './screens/garageLook'

/** Red notification dot (pulses); add to any `position: relative` element. */
export function alertDot(): HTMLElement {
  const d = el('i', 'k-dot')
  d.setAttribute('aria-hidden', 'true')
  return d
}

export function setDot(host: HTMLElement, on: boolean): void {
  const existing = host.querySelector(':scope > .k-dot')
  if (on && existing === null) host.append(alertDot())
  else if (!on && existing !== null) existing.remove()
}

const TICK_SVG = '<svg viewBox="0 0 32 32"><path d="M7 17 13 23 25 9" fill="none" stroke="#2b1460" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 17 13 23 25 9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'

/** Green round check mark. */
export function tick(className = ''): HTMLElement {
  const t = el('span', `k-tick ${className}`.trim())
  t.innerHTML = TICK_SVG
  return t
}

/** Round level badge with an XP progress ring (fraction 0..1). */
export function levelRing(level: number, fraction: number, className = ''): HTMLElement {
  const r = el('div', `lv-ring ${className}`.trim())
  r.style.setProperty('--p', String(Math.max(0, Math.min(1, fraction))))
  r.append(el('span', 'lv-num', String(level)))
  return r
}

export function setRing(r: HTMLElement, level: number, fraction: number): void {
  r.style.setProperty('--p', String(Math.max(0, Math.min(1, fraction))))
  const n = r.querySelector('.lv-num')
  if (n !== null) n.textContent = String(level)
}

/** The picture of a reward: coin pile, mod swatch, car thumbnail. */
export function rewardArt(reward: Reward, carHue = 48): HTMLElement {
  if (reward.kind === 'mod') {
    const m = modById(reward.mod)
    if (m !== undefined) return swatch(m, carHue)
  }
  if (reward.kind === 'car') {
    const c = carById(reward.car)
    if (c !== undefined) return carIcon(c.hue, c.id)
  }
  return icon(rewardIcon(reward), 'rw-ic')
}

/** Reward chip: art + name (gold shows the amount big). */
export function rewardChip(reward: Reward, carHue = 48, className = ''): HTMLElement {
  const chip = el('div', `rw-chip rw-${reward.kind} ${className}`.trim())
  chip.append(rewardArt(reward, carHue))
  if (reward.kind === 'gold') chip.append(el('span', 'rw-gold', `+${formatGold(reward.amount)}`))
  else chip.append(el('span', 'rw-name', rewardName(reward)))
  return chip
}

/** "Yeni araba!" / "Yeni iz!" style kicker above a reward. */
export function rewardKicker(reward: Reward): string {
  if (reward.kind === 'gold') return L('Altın', 'Gold')
  if (reward.kind === 'car') return L('Yeni araba!', 'New car!')
  const cat = modById(reward.mod)?.category
  if (cat === 'trail') return L('Yeni iz efekti!', 'New trail!')
  if (cat === 'horn') return L('Yeni korna!', 'New horn!')
  return L('Yeni modifiye!', 'New mod!')
}
