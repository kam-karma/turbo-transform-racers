/**
 * Home page: 3D showroom behind, logo + pilot level badge, gold/stars, login calendar, settings,
 * daily chest + tasks, the Daily Challenge card, a "next step" line, three world cards (lock
 * state, stars, cup tiers), garage and the big YARIŞ button (next unfinished race).
 * Notification dots mark everything with a reward to collect.
 */
import { L } from '../../i18n'
import { carById } from '../../meta/catalog'
import { ensureChallenge } from '../../meta/challenge'
import { chestState, dayKey, ensureDaily } from '../../meta/daily'
import { rewardName } from '../../meta/grants'
import { loginStatus } from '../../meta/login'
import { XP_CHALLENGE } from '../../meta/pilot'
import { nextGoal, totalStars } from '../../meta/progress'
import { formatCountdown } from '../../ui/format'
import { icon, imageOr } from '../../ui/icon'
import { btn, el, logo, pill, setPill } from '../dom'
import { taskList } from '../modals'
import { claimAndCelebrate } from '../retentionModals'
import { levelRing, rewardArt, setDot, setRing, tick } from '../retentionUi'
import { challengeVM, homeAlerts, levelBadge, nextStep, type ChallengeVM } from '../retentionVM'
import type { Ctx, Screen } from '../screen'
import { worldTheme } from '../theme'
import { playButton, worldCards, type WorldCardVM } from '../viewModels'

const TIER_TROPHY = ['trophy-bronze', 'trophy-silver', 'trophy-gold'] as const

/** Day the calendar last opened by itself, so it pops up once a day, not on every visit. */
let calendarAutoDay = ''

function worldCard(ctx: Ctx, vm: WorldCardVM, i: number): HTMLElement {
  const theme = worldTheme(vm.world)
  const card = el('button', `wcard k-rise${vm.unlocked ? '' : ' locked'}${vm.current ? ' current' : ''}`)
  card.type = 'button'
  card.style.setProperty('--d', `${0.15 + i * 0.08}s`)
  card.style.setProperty('--wc', theme.accent)
  const fb = el('div', 'wcard-fb')
  fb.style.background = `linear-gradient(160deg, ${theme.sky.join(', ')})`
  const art = imageOr(`./ui/worlds/${vm.world}.jpg`, fb, 'wcard-art')
  const shade = el('div', 'wcard-shade')
  const name = el('div', 'wcard-name')
  name.append(el('span', 'k-out-thin', vm.name), el('small', '', vm.cupName))
  const stars = el('div', 'wcard-stars')
  stars.append(icon('star'), el('span', '', `${vm.stars}/${vm.maxStars}`))
  const tiers = el('div', 'wcard-tiers')
  vm.tiers.forEach((t, k) => {
    const tr = el('div', `tier${t.bossBeaten ? ' won' : ''}${t.unlocked ? '' : ' shut'}`)
    tr.title = `${t.name}${t.bossBeaten ? L(' kazanıldı', ' won') : ''}`
    tr.append(icon(TIER_TROPHY[k]))
    tiers.append(tr)
  })
  card.append(art, shade, stars, name, tiers)
  if (vm.current) card.append(el('div', 'wcard-next', L('SIRADAKİ', 'NEXT')))
  if (!vm.unlocked) {
    const lock = el('div', 'wcard-lock')
    lock.append(icon('lock'), el('span', '', vm.lockReason ?? L('Kilitli', 'Locked')))
    card.append(lock)
  }
  card.addEventListener('pointerdown', (e) => e.stopPropagation())
  card.addEventListener('click', () => {
    if (!vm.unlocked) {
      ctx.sound('error')
      card.classList.remove('nope')
      void card.offsetWidth
      card.classList.add('nope')
      ctx.toast(vm.lockReason ?? L('Kilitli', 'Locked'), 'lock')
      return
    }
    ctx.sound('click')
    ctx.go({ name: 'cupMap', world: vm.world })
  })
  return card
}

function challengeCard(ctx: Ctx, vm: ChallengeVM | null): HTMLElement {
  const card = el('div', `chal-card${vm?.done === true ? ' done' : ''}`)
  if (vm === null) {
    card.classList.add('k-hidden')
    return card
  }
  const head = el('div', 'chal-head')
  head.append(icon('timer'), el('span', 'chal-title', L('Günün Meydan Okuması', 'Daily Challenge')))
  if (vm.streak > 0) {
    const st = el('span', 'chal-streak')
    st.title = L('Seri: arka arkaya tamamlanan gün', 'Streak: days completed in a row')
    st.append(icon('speed'), el('b', '', `×${vm.streak}`))
    head.append(st)
  }
  const race = el('div', 'chal-race')
  const chips = el('div', 'chal-chips')
  chips.append(el('span', 'chal-chip rule', vm.title))
  if (vm.twist !== '') chips.append(el('span', 'chal-chip twist', vm.twist))
  race.append(el('span', 'chal-name', vm.race.name.replace(/ \(.*\)$/, '')), chips)
  const goals = el('div', 'chal-goals')
  for (const g of vm.goals) {
    const row = el('div', `chal-goal${g.got ? ' got' : ''}`)
    row.append(g.got ? tick() : el('span', 'chal-ring'), el('span', '', g.text))
    goals.append(row)
  }
  const foot = el('div', 'chal-foot')
  if (vm.done) {
    const done = el('div', 'chal-done')
    done.append(tick(), el('span', '', L('Tamamlandı! Yarın yenisi gelir.', 'Done! A new one arrives tomorrow.')))
    foot.append(done)
  } else {
    const reward = el('div', 'chal-reward')
    reward.append(icon('coin'), el('b', '', `+${vm.gold}`), el('small', '', `+${XP_CHALLENGE} XP`))
    foot.append(reward, btn(L('Oyna', 'Play'), () => {
      ctx.sound('whoosh')
      ctx.go({ name: 'race', raceId: vm.race.id })
    }, { size: 'sm', icon: 'play', className: 'chal-go' }))
  }
  card.append(head, race, goals, foot)
  return card
}

export function homeScreen(ctx: Ctx): Screen {
  const root = el('div', 'scr-home')
  const today = dayKey(new Date(ctx.now()))
  const save = ctx.update((s) => ensureChallenge(ensureDaily(s, today), today))

  const top = el('div', 'topbar')
  const left = el('div', 'tb-left')
  const lvBtn = el('button', 'lv-badge k-drop')
  lvBtn.type = 'button'
  lvBtn.style.setProperty('--d', '.1s')
  lvBtn.title = L('Pilot seviyesi ve ödüller', 'Pilot level and rewards')
  const lvRing = levelRing(1, 0)
  const lvTxt = el('div', 'lv-badge-txt')
  lvBtn.append(lvRing, lvTxt)
  lvBtn.addEventListener('pointerdown', (e) => e.stopPropagation())
  lvBtn.addEventListener('click', () => {
    ctx.sound('click')
    if (levelBadge(ctx.save()).pending.length > 0) void claimAndCelebrate(ctx)
    else ctx.openLevels()
  })
  left.append(logo('logo home-logo k-drop'), lvBtn)
  const right = el('div', 'tb-right k-drop')
  const gold = pill('coin', save.gold)
  const stars = pill('star', totalStars(save))
  const calBtn = btn('', () => {
    ctx.sound('click')
    ctx.openCalendar()
  }, { color: 'white', round: true, icon: 'gift', title: L('Günlük giriş takvimi', 'Daily login calendar'), className: 'cal-btn' })
  right.append(calBtn, stars, gold, btn('', () => ctx.openSettings(), { color: 'white', round: true, icon: 'gear', title: L('Ayarlar', 'Settings') }))
  top.append(left, right)

  // daily column
  const side = el('div', 'home-side')
  const chestBtn = el('button', 'chest-btn k-rise')
  chestBtn.type = 'button'
  const chestIcon = icon('chest')
  const chestTxt = el('div', 'chest-txt')
  chestBtn.append(chestIcon, chestTxt)
  chestBtn.addEventListener('pointerdown', (e) => e.stopPropagation())
  chestBtn.addEventListener('click', () => {
    ctx.sound('click')
    ctx.openChest()
  })
  const tasksPanel = el('div', 'kpanel tasks-panel k-rise')
  tasksPanel.style.setProperty('--d', '.08s')
  const tasksHead = el('div', 'tp-head')
  tasksHead.append(icon('flag'), el('span', '', L('Günlük Görevler', 'Daily Tasks')))
  const tasksBody = el('div')
  const renderTasks = (): void => tasksBody.replaceChildren(taskList(ctx, renderTasks))
  renderTasks()
  tasksPanel.append(tasksHead, tasksBody)
  const tasksBtn = btn(L('Görevler', 'Tasks'), () => ctx.openTasks(), { color: 'white', icon: 'flag', size: 'sm', className: 'tasks-btn' })
  side.append(chestBtn, tasksPanel, tasksBtn)

  // play column
  const play = el('div', 'home-play')
  const goal = nextGoal(save)
  const goalBox = el('div', 'goal-chip k-rise')
  goalBox.style.setProperty('--d', '.2s')
  const gBar = el('div', 'kbar')
  const gFill = el('i')
  gBar.append(gFill)
  goalBox.append(icon(goal.kind === 'car' ? 'garage' : goal.kind === 'boss' ? 'boss' : 'lock'), el('div', 'goal-txt', goal.label), gBar)
  window.setTimeout(() => (gFill.style.width = `${Math.round(goal.progress * 100)}%`), 300)
  const pb = playButton(save)
  const garage = btn(L('Garaj', 'Garage'), () => {
    ctx.sound('click')
    ctx.go({ name: 'garage' })
  }, { color: 'blue', icon: 'garage', className: 'k-rise garage-btn' })
  garage.style.setProperty('--d', '.25s')
  const go = btn(L('Yarış', 'Race'), () => {
    if (pb.race === null) return
    ctx.sound('whoosh')
    ctx.go({ name: 'race', raceId: pb.race.id })
  }, { size: 'xl', icon: 'play', sub: pb.subtitle, className: 'k-rise race-btn k-shine' })
  go.style.setProperty('--d', '.3s')
  play.append(goalBox, garage, go)

  const chalHolder = el('div', 'home-chal k-rise')
  chalHolder.style.setProperty('--d', '.12s')
  const renderChallenge = (): void => chalHolder.replaceChildren(challengeCard(ctx, challengeVM(ctx.save(), ctx.now())))
  renderChallenge()

  const worlds = el('div', 'home-worlds')
  worldCards(save).forEach((vm, i) => worlds.append(worldCard(ctx, vm, i)))

  const carName = el('div', 'home-car k-pop')
  carName.style.setProperty('--d', '.35s')
  carName.textContent = carById(save.car)?.name ?? ''

  const hint = el('button', 'home-hint')
  hint.type = 'button'
  hint.addEventListener('pointerdown', (e) => e.stopPropagation())
  const hintWrap = el('div', 'home-hint-wrap k-pop')
  hintWrap.style.setProperty('--d', '.45s')
  hintWrap.append(hint)

  root.append(top, side, carName, hintWrap, chalHolder, worlds, play)

  const runStep = (): void => {
    const step = nextStep(ctx.save(), ctx.now())
    ctx.sound('click')
    switch (step.kind) {
      case 'calendar': ctx.openCalendar(); break
      case 'level': void claimAndCelebrate(ctx); break
      case 'chest': ctx.openChest(); break
      case 'tasks': ctx.openTasks(); break
      case 'challenge': {
        const c = challengeVM(ctx.save(), ctx.now())
        if (c !== null) ctx.go({ name: 'race', raceId: c.race.id })
        break
      }
      case 'mastery': ctx.go({ name: 'garage', tab: 'look' }); break
      default:
        if (step.icon === 'garage') ctx.go({ name: 'garage' })
        else if (pb.race !== null) ctx.go({ name: 'race', raceId: pb.race.id })
    }
  }
  hint.addEventListener('click', runStep)

  const refresh = (): void => {
    const s = ctx.save()
    const now = ctx.now()
    const lv = levelBadge(s)
    setRing(lvRing, lv.info.level, lv.info.fraction)
    const nextLine = el('span', 'lv-next')
    if (lv.pending.length > 0) nextLine.append(el('b', 'lv-ready-txt', L('Ödül hazır!', 'Reward ready!')))
    else if (lv.next !== null) {
      nextLine.append(el('span', 'lv-next-l', L(`SV ${lv.next.level}`, `LV ${lv.next.level}`)), rewardArt(lv.next.reward, carById(s.car)?.hue ?? 48), el('span', 'lv-next-name', rewardName(lv.next.reward)))
    } else nextLine.append(el('span', '', L('En yüksek seviye!', 'Max level!')))
    lvTxt.replaceChildren(el('b', 'lv-badge-title', L(`Pilot · Sv ${lv.info.level}`, `Pilot · Lv ${lv.info.level}`)), nextLine)
    const a = homeAlerts(s, now)
    setDot(lvBtn, a.level)
    lvBtn.classList.toggle('ready', a.level)
    setDot(calBtn, a.calendar)
    calBtn.classList.toggle('ready', a.calendar)
    setDot(tasksHead, a.tasks)
    setDot(tasksBtn, a.tasks)
    const step = nextStep(s, now)
    hint.className = `home-hint step-${step.kind}`
    hint.replaceChildren(icon(step.icon), el('span', 'hint-txt', step.text), el('i', 'hint-go'))
  }
  refresh()

  const tickChest = (): void => {
    const st = chestState(ctx.save(), ctx.now())
    chestBtn.classList.toggle('ready', st.ready)
    chestTxt.replaceChildren(el('b', '', st.ready ? L('Sandık hazır!', 'Chest ready!') : L('Günlük sandık', 'Daily chest')), el('span', '', st.ready ? L('Açmak için dokun', 'Tap to open') : formatCountdown(st.msLeft)))
  }
  tickChest()
  let wasReady = chestState(save, ctx.now()).ready
  const timer = window.setInterval(() => {
    tickChest()
    const ready = chestState(ctx.save(), ctx.now()).ready
    if (ready !== wasReady) refresh()
    wasReady = ready
  }, 1000)
  const unsub = ctx.deps.save.subscribe((s) => {
    setPill(gold, s.gold)
    setPill(stars, totalStars(s))
    tickChest()
    renderTasks()
    renderChallenge()
    refresh()
  })
  void ctx.showCar()

  let autoTimer = 0
  if (loginStatus(save, today).ready && calendarAutoDay !== today) {
    calendarAutoDay = today
    autoTimer = window.setTimeout(() => ctx.openCalendar(), 650)
  }

  return {
    el: root,
    showroom: 'home',
    dispose() {
      window.clearInterval(timer)
      window.clearTimeout(autoTimer)
      unsub()
    },
  }
}
