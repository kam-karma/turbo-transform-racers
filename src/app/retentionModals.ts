/**
 * Retention modals: the 7-day login calendar, the pilot level card and the level-up
 * celebration (also used by the results screen).
 */
import { L } from '../i18n'
import { carById } from '../meta/catalog'
import { dayKey } from '../meta/daily'
import { CALENDAR_DAYS, claimLogin, loginStatus, loginWeek } from '../meta/login'
import { rewardName } from '../meta/grants'
import { MAX_LEVEL, claimLevelRewards, levelReward, type LevelClaim } from '../meta/pilot'
import { formatCountdown } from '../ui/format'
import { btn, el, wait } from './dom'
import { modalHeader } from './modals'
import { levelBadge } from './retentionVM'
import { levelRing, rewardChip, rewardKicker, tick } from './retentionUi'
import type { Ctx } from './screen'

const carHue = (ctx: Ctx): number => carById(ctx.save().car)?.hue ?? 48

function msToMidnight(now: number): number {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - now
}

// --- 7-day calendar ------------------------------------------------------------------------

export function openCalendarModal(ctx: Ctx, onClosed?: () => void): void {
  const box = el('div', 'calbox')
  let close = (): void => undefined
  const grid = el('div', 'cal-grid')
  const foot = el('div', 'cal-foot')
  let timer = 0

  const render = (claimedNow = false): void => {
    const save = ctx.save()
    const today = dayKey(new Date(ctx.now()))
    const st = loginStatus(save, today)
    const week = loginWeek(save, today)
    grid.replaceChildren(
      ...week.map((reward, i) => {
        const n = i + 1
        const done = n <= st.claimed
        const isToday = st.ready ? n === st.day : n === st.day && st.claimed > 0
        const big = n === CALENDAR_DAYS
        const tile = el('div', `cal-day k-pop${big ? ' big' : ''}${done ? ' done' : ''}${isToday ? ' today' : ''}`)
        tile.style.setProperty('--d', `${i * 0.05}s`)
        if (big) tile.append(el('div', 'cal-rays'))
        tile.append(el('div', 'cal-n', L(`${n}. GÜN`, `DAY ${n}`)), rewardChip(reward, carHue(ctx), 'cal-rw'))
        if (done) tile.append(tick('cal-tick'))
        if (claimedNow && isToday) tile.classList.add('just')
        return tile
      }),
    )
    window.clearInterval(timer)
    if (st.ready) {
      const note = st.reset ? el('div', 'cal-note warn', L('Bir gün kaçtı: seri 1. günden başlıyor.', 'You missed a day: the streak starts again at day 1.')) : el('div', 'cal-note', L('Her gün gel, ödüller büyüsün! 7. gün büyük ödül.', 'Come back every day for bigger rewards. Day 7 is the big one!'))
      foot.replaceChildren(note, btn(L('Ödülü al', 'Claim'), () => claim(), { size: 'xl', icon: 'gift', className: 'k-shine' }))
      return
    }
    const left = el('b', '', formatCountdown(msToMidnight(ctx.now())))
    const next = el('div', 'cal-note')
    next.append(el('span', '', L('Sonraki ödül: ', 'Next reward in ')), left)
    timer = window.setInterval(() => (left.textContent = formatCountdown(msToMidnight(ctx.now()))), 1000)
    foot.replaceChildren(next, btn(L('Tamam', 'OK'), () => close(), { color: 'blue' }))
  }

  const claim = (): void => {
    const r = claimLogin(ctx.save(), dayKey(new Date(ctx.now())))
    if (!r.ok || r.reward === undefined) return
    ctx.update(() => r.save)
    ctx.sound(r.day === CALENDAR_DAYS ? 'unlock' : 'reward')
    render(true)
    ctx.toast(r.reward.kind === 'gold' ? L(`+${r.reward.amount} altın`, `+${r.reward.amount} gold`) : `${rewardKicker(r.reward)} ${rewardName(r.reward)}`, r.reward.kind === 'gold' ? 'coin' : 'gift')
  }

  render()
  box.append(modalHeader(L('Günlük Giriş', 'Daily Login'), 'gift', () => close()), grid, foot)
  close = ctx.modal(box, {
    onClose: () => {
      window.clearInterval(timer)
      onClosed?.()
    },
  })
}

// --- level-up celebration ---------------------------------------------------------------------

/** Big "LEVEL 7!" card with the rewards just granted. Resolves when it is closed. */
export function celebrateLevels(ctx: Ctx, claims: readonly LevelClaim[]): Promise<void> {
  if (claims.length === 0) return Promise.resolve()
  return new Promise((resolve) => {
    const top = claims[claims.length - 1]!.level
    const box = el('div', 'lvup')
    const stage = el('div', 'lvup-stage')
    stage.append(el('div', 'chest-rays'), levelRing(top, 1, 'lvup-ring k-pop'))
    const title = el('div', 'lvup-title k-out', L('SEVİYE ATLADIN!', 'LEVEL UP!'))
    const sub = el('div', 'lvup-sub', L(`Pilot seviyesi ${top}`, `Pilot level ${top}`))
    const list = el('div', 'lvup-rewards')
    claims.forEach((c, i) => {
      const item = el('div', 'lvup-item k-pop')
      item.style.setProperty('--d', `${0.35 + i * 0.12}s`)
      item.append(el('div', 'lvup-kick', claims.length > 1 ? L(`Seviye ${c.level}`, `Level ${c.level}`) : rewardKicker(c.reward)), rewardChip(c.reward, carHue(ctx), 'lvup-chip'))
      list.append(item)
    })
    let close = (): void => undefined
    box.append(stage, title, sub, list, btn(L('Harika!', 'Awesome!'), () => close(), { size: 'md', className: 'k-pop' }))
    ctx.sound('unlock')
    close = ctx.modal(box, { onClose: () => resolve() })
  })
}

/** Claims every pending level reward and celebrates it. */
export async function claimAndCelebrate(ctx: Ctx): Promise<void> {
  const r = claimLevelRewards(ctx.save())
  if (r.claims.length === 0) return
  ctx.update(() => r.save)
  await celebrateLevels(ctx, r.claims)
}

// --- pilot level card ------------------------------------------------------------------------

export function openLevelModal(ctx: Ctx, onClosed?: () => void): void {
  const box = el('div', 'lvbox')
  let close = (): void => undefined
  const body = el('div', 'lv-body')
  const render = (): void => {
    const vm = levelBadge(ctx.save())
    const info = vm.info
    const head = el('div', 'lv-head')
    const bar = el('div', 'kbar lv-bar')
    const fill = el('i')
    fill.style.width = `${Math.round(info.fraction * 100)}%`
    bar.append(fill)
    const txt = el('div', 'lv-txt')
    txt.append(
      el('b', '', L(`Pilot seviyesi ${info.level}`, `Pilot level ${info.level}`)),
      bar,
      el('span', '', info.max ? L('En yüksek seviye!', 'Max level!') : L(`${info.into} / ${info.need} XP`, `${info.into} / ${info.need} XP`)),
    )
    head.append(levelRing(info.level, info.fraction, 'lv-ring-big'), txt)
    const list = el('div', 'lv-list')
    const from = vm.pending.length > 0 ? vm.pending[0]! : info.level + 1
    for (let l = from; l <= Math.min(MAX_LEVEL, from + 5); l++) {
      const reward = levelReward(l)
      if (reward === null) continue
      const ready = vm.pending.includes(l)
      const row = el('div', `lv-row k-rise${ready ? ' ready' : ''}`)
      row.style.setProperty('--d', `${(l - from) * 0.05}s`)
      row.append(el('div', 'lv-l', L(`SV ${l}`, `LV ${l}`)), rewardChip(reward, carHue(ctx), 'lv-chip'))
      if (ready) row.append(el('div', 'lv-ready', L('HAZIR', 'READY')))
      list.append(row)
    }
    const actions = el('div', 'modal-actions')
    if (vm.pending.length > 0) {
      actions.append(btn(L('Ödülleri al', 'Claim rewards'), async () => {
        close()
        await wait(120)
        await claimAndCelebrate(ctx)
      }, { size: 'md', icon: 'gift', className: 'k-shine' }))
    } else {
      actions.append(btn(L('Tamam', 'OK'), () => close(), { color: 'blue' }))
    }
    body.replaceChildren(head, el('div', 'lv-cap', L('Sıradaki ödüller', 'Coming up')), list, el('div', 'set-note', L('Her yarış XP kazandırır: sıra, yıldız, altın ve boss.', 'Every race earns XP: place, stars, coins and bosses.')), actions)
  }
  render()
  box.append(modalHeader(L('Pilot Seviyesi', 'Pilot Level'), 'medal', () => close()), body)
  close = ctx.modal(box, { onClose: onClosed })
}

