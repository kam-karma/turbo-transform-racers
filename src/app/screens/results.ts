/**
 * Results: title, podium of the top 3 (stylized 2D, the player highlighted), the rest of the
 * field, stars appearing one by one with their labels, the reward breakdown counting up,
 * "Ödülü x2 yap" (video, purple — never green), unlock notes, the "az kaldı" goal bar and
 * Tekrar / Harita / Garaj / Sonraki yarış.
 */
import { L } from '../../i18n'
import { PART_DEFS, PART_IDS } from '../../kurgu/sim/parts'
import { levelInfo } from '../../meta/pilot'
import { WORLD_INFO, raceById } from '../../meta/cups'
import { applyDoubleReward, type RewardBreakdown } from '../../meta/rewards'
import { playButton } from '../viewModels'
import type { RaceOutcome, ResultRow } from '../../modes/types'
import { formatGold, formatTime } from '../../ui/format'
import { icon } from '../../ui/icon'
import { btn, countUp, el, wait } from '../dom'
import type { Ctx, Screen } from '../screen'
import { resultTitle, rowInitial } from './resultsText'
import { claimAndCelebrate } from '../retentionModals'
import { levelRing, setRing } from '../retentionUi'

export interface ResultsData {
  readonly raceId: string
  readonly outcome: RaceOutcome
  readonly breakdown: RewardBreakdown
  readonly goldBefore: number
  readonly firstRun: boolean
}

export interface ResultsHandlers {
  retry(): void
  next(raceId: string): void
  map(): void
  garage(gift?: string): void
}

const LINE_ICON: Readonly<Record<string, string>> = { place: 'trophy', coins: 'coin', stars: 'star', boss: 'boss', gift: 'gift', challenge: 'timer' }

/** Pilot XP card: level ring, animated bar, gained XP and the "az kaldı" goal line. */
function xpCard(breakdown: RewardBreakdown): { el: HTMLElement; ring: HTMLElement; fill: HTMLElement; gain: HTMLElement; level: HTMLElement } {
  const before = levelInfo(breakdown.xp.before)
  const card = el('div', 'res-xp k-rise')
  card.style.setProperty('--d', '.9s')
  const ring = levelRing(before.level, before.fraction, 'res-xp-ring')
  const body = el('div', 'res-xp-body')
  const head = el('div', 'res-xp-head')
  const level = el('span', 'res-xp-lv', L(`Pilot seviyesi ${before.level}`, `Pilot level ${before.level}`))
  const gainBox = el('b', 'res-xp-gain')
  const gain = el('span', 'num', '0')
  gainBox.append('+', gain, ' XP')
  head.append(level, gainBox)
  const bar = el('div', 'kbar res-xp-bar')
  const fill = el('i')
  fill.style.width = `${Math.round(before.fraction * 100)}%`
  bar.append(fill)
  const goal = el('div', 'res-xp-goal')
  goal.append(icon(breakdown.goal.kind === 'car' ? 'garage' : breakdown.goal.kind === 'boss' ? 'boss' : 'lock'), el('span', '', L(`Az kaldı! ${breakdown.goal.label}`, `Almost there! ${breakdown.goal.label}`)))
  body.append(head, bar, goal)
  card.append(ring, body)
  return { el: card, ring, fill, gain, level }
}
const PODIUM_ORDER = [1, 0, 2] as const

function podium(rows: readonly ResultRow[]): HTMLElement {
  const box = el('div', 'podium')
  for (const i of PODIUM_ORDER) {
    const r = rows[i]
    if (r === undefined) continue
    const col = el('div', `pod pod-${i + 1}${r.you ? ' you' : ''} k-rise`)
    col.style.setProperty('--d', `${0.25 + (2 - i) * 0.15}s`)
    const av = el('div', 'pod-av')
    av.append(el('span', 'k-out-thin', rowInitial(r.name)))
    if (r.you) av.append(el('div', 'pod-you', L('SEN', 'YOU')))
    const block = el('div', 'pod-block')
    block.append(icon(['trophy-gold', 'trophy-silver', 'trophy-bronze'][i]), el('div', 'pod-n k-out', String(i + 1)))
    col.append(av, el('div', 'pod-name', r.name), el('div', 'pod-time', r.time === null ? '—' : formatTime(r.time)), block)
    box.append(col)
  }
  return box
}

function restList(rows: readonly ResultRow[]): HTMLElement {
  const list = el('div', 'res-rest')
  rows.slice(3).forEach((r, k) => {
    const row = el('div', `res-row${r.you ? ' you' : ''} k-rise`)
    row.style.setProperty('--d', `${0.7 + k * 0.06}s`)
    row.append(el('span', 'rr-n', `${k + 4}.`), el('span', 'rr-name', r.you ? `${r.name} ${L('(sen)', '(you)')}` : r.name), el('span', 'rr-t', r.time === null ? '—' : formatTime(r.time)))
    list.append(row)
  })
  return list
}

/**
 * Kurgu: keep the rare part found this race (rewarded video, spec §9.2). The next Dev Ev race
 * starts with it already fitted.
 */
function rareOffer(ctx: Ctx, extra: Readonly<Record<string, number>> | undefined): HTMLElement | null {
  const i = extra?.rarePart
  if (i === undefined || i < 0 || !ctx.deps.ads.canReward()) return null
  const id = PART_IDS[i]
  if (id === undefined) return null
  const part = PART_DEFS[id]
  const shiny = extra?.rareShiny === 1
  const b = btn(L('Nadir parçayı garaja götür', 'Keep the rare part'), async () => {
    const ok = await ctx.rewarded('rare-part')
    if (!ok) {
      ctx.toast(L('Video tamamlanmadı', 'Video not finished'), 'video')
      return
    }
    ctx.update((s) => ({ ...s, kurguKeep: [id] }))
    b.remove()
    ctx.sound('reward')
    ctx.toast(L(`Sonraki ${WORLD_INFO['dev-ev'].name} yarışına ${part.name} ile başlarsın!`, `Your next ${WORLD_INFO['dev-ev'].name} race starts with the ${part.name}!`), ICON_OF[id] ?? 'gift')
  }, { color: 'video', sub: `${shiny ? L('Altın ', 'Golden ') : ''}${part.name}`, className: 'k-pop' })
  return b
}

const ICON_OF: Readonly<Record<string, string>> = {
  wing: 'part-wing', rocket: 'part-rocket', drill: 'part-drill', magnet: 'part-magnet', bigwheel: 'part-bigwheel',
  float: 'part-float', treads: 'part-treads', bumper: 'part-bumper', propeller: 'part-propeller',
}

export function resultsScreen(ctx: Ctx, data: ResultsData, h: ResultsHandlers): Screen {
  const { outcome, firstRun } = data
  let breakdown = data.breakdown
  const race = raceById(data.raceId)
  const root = el('div', `scr-results${outcome.place === 1 || outcome.bossBeaten === true ? ' win' : ''}`)
  const veil = el('div', 'res-veil')
  if (outcome.place === 1 || outcome.bossBeaten === true) {
    const conf = el('div', 'confetti')
    for (let i = 0; i < 36; i++) {
      const c = el('i')
      c.style.setProperty('--x', `${(i * 37) % 100}%`)
      c.style.setProperty('--d', `${(i % 9) * 0.18}s`)
      c.style.setProperty('--h', String((i * 53) % 360))
      conf.append(c)
    }
    root.append(conf)
  }
  const title = el('div', 'res-title k-pop')
  const t = resultTitle(outcome, race?.boss === true)
  title.append(icon(t.icon), el('span', 'k-out', t.text))

  const left = el('div', 'res-left')

  const panel = el('div', 'kpanel res-panel k-rise')
  panel.style.setProperty('--d', '.2s')
  const stars = el('div', 'res-stars')
  const starEls = outcome.stars.map((got, i) => {
    const s = el('div', `res-star${got ? ' got' : ''}${breakdown.newStars[i] ? ' new' : ''}`)
    s.append(icon('star-empty', 'se'), icon('star', 'sf'), el('div', 'res-star-l', outcome.starLabels[i] ?? ''))
    if (breakdown.newStars[i]) s.append(el('div', 'res-new', L('YENİ!', 'NEW!')))
    stars.append(s)
    return s
  })
  const lines = el('div', 'res-lines')
  const total = el('div', 'res-total')
  const totalNum = el('span', 'num', formatGold(0))
  total.append(el('span', 'rt-l', L('Toplam', 'Total')), icon('coin'), totalNum)
  const notes = el('div', 'res-notes')
  const xp = xpCard(breakdown)
  const offer = el('div', 'res-offer')
  panel.append(stars, lines, total, offer, notes)
  left.append(podium(outcome.rows), restList(outcome.rows), xp.el)

  const actions = el('div', 'res-actions')
  const gift = breakdown.unlocked.find((u) => u.kind === 'mod')?.id
  if (firstRun) {
    actions.append(btn(L('Devam', 'Continue'), () => h.garage(gift), { size: 'xl', icon: 'play' }))
  } else {
    const next = breakdown.unlocked.find((u) => u.kind === 'race')?.id ?? playButton(ctx.save()).race?.id ?? data.raceId
    actions.append(
      btn(L('Tekrar', 'Retry'), () => h.retry(), { color: 'white', icon: 'flag' }),
      btn(L('Harita', 'Map'), () => h.map(), { color: 'white', icon: 'map' }),
      btn(L('Garaj', 'Garage'), () => h.garage(), { color: 'blue', icon: 'garage' }),
      btn(L('Sonraki', 'Next'), () => h.next(next), { size: 'xl', icon: 'play', className: 'k-shine', sub: raceById(next)?.name ?? '' }),
    )
  }
  root.append(veil, title, left, panel, actions)

  let alive = true
  const animateXp = async (): Promise<void> => {
    const from = levelInfo(breakdown.xp.before)
    const to = levelInfo(breakdown.xp.after)
    void countUp(xp.gain, 0, breakdown.xp.gained, 700)
    const showLevel = (lv: number): void => {
      xp.level.textContent = L(`Pilot seviyesi ${lv}`, `Pilot level ${lv}`)
    }
    if (to.level > from.level) {
      xp.fill.style.width = '100%'
      setRing(xp.ring, from.level, 1)
      await wait(650)
      if (!alive) return
      setRing(xp.ring, to.level, 0)
      xp.ring.classList.remove('k-bump')
      void xp.ring.offsetWidth
      xp.ring.classList.add('k-bump')
      showLevel(to.level)
      xp.fill.style.transition = 'none'
      xp.fill.style.width = '0%'
      void xp.fill.offsetWidth
      xp.fill.style.transition = ''
      await claimAndCelebrate(ctx)
      if (!alive) return
    }
    xp.fill.style.width = `${Math.round(to.fraction * 100)}%`
    setRing(xp.ring, to.level, to.fraction)
    await wait(300)
  }
  const run = async (): Promise<void> => {
    await wait(500)
    for (let i = 0; i < starEls.length && alive; i++) {
      starEls[i].classList.add('show')
      if (outcome.stars[i]) ctx.sound('star')
      await wait(380)
    }
    let shown = 0
    for (const line of breakdown.lines) {
      if (!alive) return
      const row = el('div', `res-line k-rise kind-${line.kind}`)
      const amt = el('span', 'num', '0')
      row.append(icon(LINE_ICON[line.kind] ?? 'coin'), el('span', 'rl-l', line.label), el('span', 'rl-plus', line.gold > 0 ? '+' : ''), amt)
      lines.append(row)
      if (line.gold > 0) {
        await countUp(amt, 0, line.gold, 450, () => ctx.sound('tick'))
        shown += line.gold
        totalNum.textContent = formatGold(shown)
      } else amt.textContent = ''
      await wait(120)
    }
    if (!alive) return
    ctx.sound('coin')
    totalNum.textContent = formatGold(breakdown.gold)
    total.classList.add('k-bump')
    for (const u of breakdown.unlocked.filter((x) => x.kind !== 'race')) {
      const n = el('div', 'res-note k-pop')
      n.append(icon(u.kind === 'car' ? 'garage' : u.kind === 'cup' ? 'trophy' : 'gift'), el('span', '', u.label))
      notes.append(n)
      ctx.sound('unlock')
    }
    const ch = breakdown.challenge
    if (ch !== null) {
      const got = ch.got.filter(Boolean).length
      const n = el('div', `res-note chal${ch.completed ? ' complete' : ''} k-pop`)
      n.append(icon('timer'), el('span', '', ch.completed
        ? L(`Günün Meydan Okuması tamam! Seri ×${ch.streak}`, `Daily Challenge complete! Streak ×${ch.streak}`)
        : L(`Meydan okuma: ${got}/${ch.got.length} hedef`, `Daily Challenge: ${got}/${ch.got.length} goals`)))
      notes.append(n)
      if (ch.newly.some(Boolean)) ctx.sound('star')
    }
    await animateXp()
    if (!alive) return
    if (breakdown.doubleable > 0 && !breakdown.doubled && ctx.deps.ads.canReward()) {
      const x2 = btn(L('Ödülü x2 yap', 'Double reward'), async () => {
        const ok = await ctx.rewarded('x2')
        if (!ok) {
          ctx.toast(L('Video tamamlanmadı', 'Video not finished'), 'video')
          return
        }
        const before = breakdown.gold
        const r = applyDoubleReward(ctx.save(), breakdown)
        ctx.update(() => r.save)
        breakdown = r.breakdown
        x2.remove()
        ctx.sound('reward')
        await countUp(totalNum, before, before + breakdown.doubleable, 700, () => ctx.sound('tick'))
        ctx.toast(L(`+${formatGold(breakdown.doubleable)} altın`, `+${formatGold(breakdown.doubleable)} gold`), 'coin')
      }, { color: 'video', sub: L(`+${formatGold(breakdown.doubleable)} altın`, `+${formatGold(breakdown.doubleable)} gold`), className: 'k-pop' })
      offer.append(x2)
    }
    const rare = rareOffer(ctx, outcome.extra)
    if (rare !== null) offer.append(rare)
  }
  void run()

  return {
    el: root,
    showroom: null,
    back: () => {
      h.map()
      return true
    },
    dispose: () => {
      alive = false
    },
  }
}
