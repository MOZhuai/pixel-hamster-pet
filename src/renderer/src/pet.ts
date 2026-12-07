import { WINDOW } from '../../shared/constants'
import { genderById, personalityById } from '../../shared/defaults'
import { actionLine, randomLine } from '../../shared/dialogue'
import { needWarnings } from '../../shared/stats'
import type {
  ActionType,
  AgeInfo,
  Facing,
  MoveDirection,
  PetConfig,
  PetStats,
  PoseState,
  TreatInfo,
  ViewAngle
} from '../../shared/types'
import { drawHamster, initPixelAssets } from './hamster'

const BASE_SIZE = WINDOW.petBase
const TREAT_REACH = 66

export function mountPet(root: HTMLElement): void {
  root.innerHTML = `
    <div class="pet-stage">
      <canvas id="pet-canvas" class="pet-canvas" width="576" height="576"></canvas>
      <div id="speech" class="speech-bubble"></div>
      <div id="nameplate" class="nameplate"></div>
    </div>
  `

  const must = <T,>(value: T | null, label: string): T => {
    if (!value) throw new Error(`missing ${label}`)
    return value
  }

  const canvas = must(root.querySelector<HTMLCanvasElement>('#pet-canvas'), 'pet canvas')
  const speech = must(root.querySelector<HTMLDivElement>('#speech'), 'speech bubble')
  const nameplate = must(root.querySelector<HTMLDivElement>('#nameplate'), 'nameplate')
  const ctx = must(canvas.getContext('2d'), 'pet context')

  let config: PetConfig | null = null
  let stats: PetStats | null = null
  let ageInfo: AgeInfo | null = null
  let pose: PoseState = 'idle'
  let poseUntil = 0
  let view: ViewAngle = 'front'
  let facing: Facing = 'right'
  let direction: MoveDirection = 'down'

  let dragging = false
  let dragCandidate = false
  let moved = false
  let downPoint = { x: 0, y: 0 }
  let lastPoint = { x: 0, y: 0 }
  let interactive = false

  let speechTimer = 0
  let nextBlink = performance.now() + 2000
  let blinkUntil = 0

  let wandering = false
  let wanderUntil = 0
  let wanderDir: MoveDirection = 'right'
  let wanderAccum = 0
  let nextWander = performance.now() + 8000

  let nextBehavior = performance.now() + 6000
  let nextLook = performance.now() + 5000
  let nextTalk = performance.now() + 15000
  let lastNeedCheck = performance.now()
  let lastFrame = performance.now()
  const warningCooldown: Record<string, number> = {}

  let wheelActive = false
  let wheelUntil = 0
  let wheelPhase = 0

  let treat: TreatInfo | null = null
  let treatPos: { x: number; y: number } | null = null
  let treatResyncAt = 0
  let treatBusy = false

  function setPose(next: PoseState, duration = 0): void {
    pose = next
    poseUntil = duration > 0 ? performance.now() + duration : 0
  }

  function directionForVector(dx: number, dy: number): MoveDirection {
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left'
    return dy >= 0 ? 'down' : 'up'
  }

  function directionVector(dir: MoveDirection): { x: number; y: number } {
    if (dir === 'up') return { x: 0, y: -1 }
    if (dir === 'down') return { x: 0, y: 1 }
    if (dir === 'left') return { x: -1, y: 0 }
    return { x: 1, y: 0 }
  }

  function showSpeech(text: string, duration = 4000): void {
    speech.textContent = text
    speech.classList.add('show')
    window.clearTimeout(speechTimer)
    speechTimer = window.setTimeout(() => speech.classList.remove('show'), duration)
  }

  function isSpeechVisible(): boolean {
    return speech.classList.contains('show')
  }

  function randomIdleView(): ViewAngle {
    const roll = Math.random()
    if (roll < 0.62) return 'front'
    if (roll < 0.88) return 'side'
    return 'back'
  }

  function applyScale(): void {
    const scale = config?.preferences.scale ?? 1
    canvas.style.width = `${BASE_SIZE * scale}px`
    canvas.style.height = `${BASE_SIZE * scale}px`
  }

  function updateNameplate(): void {
    if (!config) {
      nameplate.textContent = ''
      return
    }
    const gender = genderById(config.gender)
    const agePart = ageInfo ? ` · ${ageInfo.ageLabel}` : ''
    nameplate.textContent = config.preferences.showName ? `${config.name} ${gender.symbol}${agePart}` : ''
    nameplate.style.display = config.preferences.showName ? 'block' : 'none'
  }

  async function refreshAge(): Promise<void> {
    ageInfo = await window.hamster.getAgeInfo()
    updateNameplate()
  }

  function applyConfig(next: PetConfig): void {
    config = next
    applyScale()
    updateNameplate()
    void refreshAge()
  }

  function applyStats(next: PetStats): void {
    stats = next
  }

  function clearScene(): void {
    wandering = false
  }

  function startWheel(): void {
    if (!config) return
    wheelActive = true
    wheelPhase = 0
    wheelUntil = performance.now() + 11000 + Math.random() * 5000
    wandering = false
    treatBusy = false
    view = 'side'
    facing = 'right'
    setPose('run', wheelUntil - performance.now())
    showSpeech(actionLine(config.personality, 'wheel'))
  }

  function endWheel(now: number): void {
    wheelActive = false
    wheelPhase = 0
    view = 'front'
    setPose('happy', 800)
    if (config) showSpeech(randomLine(config.personality, 'happy'), 2600)
    nextBehavior = now + 4500
  }

  async function resyncTreatPos(): Promise<void> {
    const bounds = await window.hamster.getPetBounds()
    if (!bounds) return
    treatPos = {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height * 0.64
    }
  }

  function startSeeking(info: TreatInfo): void {
    if (!config) return
    treat = info
    treatPos = null
    treatBusy = false
    wandering = false
    wheelActive = false
    view = 'side'
    facing = 'right'
    setPose('walk')
    showSpeech(randomLine(config.personality, 'treat'), 2600)
    void resyncTreatPos()
  }

  async function finishTreat(info: TreatInfo): Promise<void> {
    if (treatBusy) return
    treatBusy = true
    await window.hamster.consumeTreat(info.id)
    if (config) {
      view = 'front'
      setPose('eat', 2300)
      showSpeech(randomLine(config.personality, 'treat'), 3000)
    }
    await window.hamster.action('treat')
    treatBusy = false
  }

  function seekStep(delta: number, now: number): void {
    if (!treat || !treatPos || treatBusy) return
    if (now > treatResyncAt) {
      treatResyncAt = now + 900
      void resyncTreatPos()
    }
    const dx = treat.x - treatPos.x
    const dy = treat.y - treatPos.y
    const distance = Math.hypot(dx, dy)
    if (distance <= TREAT_REACH) {
      const info = treat
      treat = null
      treatPos = null
      void finishTreat(info)
      return
    }
    const speed = 165 * delta
    const stepX = (dx / distance) * speed
    const stepY = (dy / distance) * speed
    window.hamster.moveBy(stepX, stepY)
    treatPos.x += stepX
    treatPos.y += stepY
    view = 'side'
    facing = stepX >= 0 ? 'right' : 'left'
    direction = directionForVector(stepX, stepY)
    pose = 'walk'
    poseUntil = 0
  }

  function startWander(now: number): void {
    wandering = true
    wanderUntil = now + 900 + Math.random() * 1700
    const dirs: MoveDirection[] = ['up', 'down', 'left', 'right']
    wanderDir = dirs[Math.floor(Math.random() * dirs.length)]
    direction = wanderDir
    wanderAccum = 0
    view = 'front'
    facing = wanderDir === 'left' ? 'left' : 'right'
    setPose('walk')
    nextWander = now + 15000 + Math.random() * 22000
  }

  function startAmbient(now: number): void {
    if (!config) return
    const mood = stats?.mood ?? 70
    const energy = stats?.energy ?? 70
    const hygiene = stats?.hygiene ?? 80
    const hunger = stats?.hunger ?? 80
    const roll = Math.random()
    let nextPose: PoseState
    let duration = 1900 + Math.random() * 1300
    let nextView: ViewAngle
    const nextFacing: Facing = Math.random() < 0.5 ? 'left' : 'right'

    if (energy < 16 || mood < 18) {
      nextPose = 'sleep'
      duration = 7800
      nextView = 'side'
    } else if (hygiene < 34 && roll < 0.4) {
      nextPose = 'groom'
      nextView = 'front'
    } else if (hunger < 32 && roll < 0.34) {
      nextPose = 'sniff'
      nextView = 'side'
    } else if (roll < 0.16) {
      nextPose = 'groom'
      nextView = 'front'
    } else if (roll < 0.32) {
      nextPose = 'sniff'
      nextView = 'side'
    } else if (roll < 0.46) {
      nextPose = 'stretch'
      nextView = 'side'
    } else if (roll < 0.58) {
      nextPose = 'yawn'
      nextView = 'front'
    } else if (roll < 0.7) {
      nextPose = 'dig'
      nextView = 'side'
    } else if (roll < 0.82) {
      nextPose = 'groom'
      nextView = 'front'
    } else {
      nextPose = 'idle'
      duration = 2600
      nextView = randomIdleView()
    }

    view = nextView
    facing = nextFacing
    setPose(nextPose, duration)
    if (nextPose !== 'idle' && Math.random() < 0.55) {
      showSpeech(randomLine(config.personality, nextPose), 2800)
    }
    nextBehavior = now + duration + 2600 + Math.random() * 5200
  }

  function chooseLook(now: number): void {
    view = randomIdleView()
    facing = Math.random() < 0.5 ? 'left' : 'right'
    nextLook = now + 5000 + Math.random() * 9000
  }

  function reactToAction(type: ActionType): void {
    if (!config) return
    if (type === 'wheel') {
      startWheel()
      return
    }
    if (type === 'reset') {
      clearScene()
      setPose('idle')
      return
    }
    if (type !== 'treat') {
      wandering = false
    }
    if (type === 'treat') {
      view = 'front'
      setPose('eat', 2300)
      showSpeech(actionLine(config.personality, 'treat'), 3000)
      return
    }
    if (type === 'sleep') {
      view = 'side'
      setPose('sleep', 4400)
    } else if (type === 'sniff' || type === 'clean') {
      view = 'front'
      setPose(type === 'sniff' ? 'sniff' : 'happy', type === 'sniff' ? 2800 : 1800)
    } else if (type === 'groom') {
      view = 'front'
      setPose('groom', 2800)
    } else if (type === 'feed') {
      view = 'front'
      setPose('eat', 2200)
    } else if (type === 'pet') {
      view = 'front'
      setPose('pet', 1600)
    } else if (type === 'play') {
      view = 'front'
      setPose('play', 2200)
    }
    showSpeech(actionLine(config.personality, type))
  }

  function checkNeeds(): void {
    if (!config || !stats) return
    const warnings = needWarnings(stats)
    if (warnings.length === 0) return
    const now = Date.now()
    for (const key of warnings) {
      if (now - (warningCooldown[key] ?? 0) > 180000) {
        warningCooldown[key] = now
        showSpeech(randomLine(config.personality, key as 'hungry' | 'dirty' | 'sleepy' | 'lonely'))
        break
      }
    }
  }

  function frame(now: number): void {
    window.requestAnimationFrame(frame)
    if (!config) return
    const delta = Math.min(0.05, (now - lastFrame) / 1000)
    lastFrame = now

    if (now > nextBlink) {
      blinkUntil = now + 130
      nextBlink = now + 2200 + Math.random() * 4200
    }

    if (wheelActive) {
      if (now > wheelUntil) {
        endWheel(now)
      } else {
        view = 'side'
        facing = 'right'
        pose = 'run'
        poseUntil = wheelUntil
        wheelPhase += delta * (8.5 + Math.sin(now / 700) * 1.4)
      }
    }

    if (treat && treatPos && !dragging && !wheelActive && (poseUntil === 0 || now > poseUntil)) {
      seekStep(delta, now)
    }

    if (poseUntil > 0 && now > poseUntil) {
      pose = 'idle'
      poseUntil = 0
      view = randomIdleView()
    }

    if (wandering) {
      if (now > wanderUntil) {
        wandering = false
        pose = 'idle'
        view = randomIdleView()
      } else {
        wanderAccum += 44 * delta
        if (Math.abs(wanderAccum) >= 1) {
          const step = Math.trunc(wanderAccum)
          const vector = directionVector(wanderDir)
          window.hamster.nudge(vector.x * step, vector.y * step)
          wanderAccum -= step
        }
      }
    }

    if (
      !wheelActive &&
      !treat &&
      !dragging &&
      pose === 'idle' &&
      config.preferences.wander &&
      !isSpeechVisible() &&
      now > nextWander
    ) {
      startWander(now)
    }

    if (!wheelActive && !treat && !dragging && pose === 'idle' && now > nextBehavior) {
      startAmbient(now)
    }

    if (!wheelActive && !treat && pose === 'idle' && now > nextLook) {
      chooseLook(now)
    }

    if (pose === 'idle' && !isSpeechVisible() && !treat && now > nextTalk) {
      const personality = personalityById(config.personality)
      if (Math.random() < personality.idleTalkChance) {
        showSpeech(randomLine(config.personality, 'idle'))
      }
      nextTalk = now + 20000 + Math.random() * 28000
    }

    if (now > lastNeedCheck + 25000) {
      lastNeedCheck = now
      checkNeeds()
      if (!wheelActive && !treat && stats && stats.energy < 12 && pose === 'idle') {
        setPose('sleep', 9000)
        view = 'side'
      }
    }

    drawHamster(ctx, config.appearance, pose, now, {
      blink: now < blinkUntil,
      mood: stats?.mood,
      view,
      facing,
      direction,
      stage: ageInfo?.stage,
      wheel: wheelActive,
      wheelPhase
    })
  }

  window.addEventListener('mousemove', (event) => {
    if (dragCandidate) {
      const distance = Math.abs(event.screenX - downPoint.x) + Math.abs(event.screenY - downPoint.y)
      if (distance > 3) {
        if (!dragging) {
          dragging = true
          wandering = false
          wheelActive = false
          setPose('drag')
          window.hamster.setInteractive(true)
        }
        const dx = event.screenX - lastPoint.x
        const dy = event.screenY - lastPoint.y
        if (dx !== 0 || dy !== 0) {
          window.hamster.moveBy(dx, dy)
          lastPoint = { x: event.screenX, y: event.screenY }
        }
        moved = true
      }
    }
    if (dragging) return
    const rect = canvas.getBoundingClientRect()
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    if (inside !== interactive) {
      interactive = inside
      window.hamster.setInteractive(inside)
    }
  })

  window.addEventListener('mouseup', () => {
    if (!dragCandidate) return
    dragCandidate = false
    if (dragging) {
      dragging = false
      setPose('happy', 700)
      view = 'front'
      if (config) showSpeech(randomLine(config.personality, 'drag'))
      window.hamster.setInteractive(true)
    } else if (!moved) {
      void window.hamster.action('pet')
    }
    moved = false
  })

  window.addEventListener('mouseleave', () => {
    if (dragging) return
    interactive = false
    window.hamster.setInteractive(false)
  })

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    dragCandidate = true
    moved = false
    downPoint = { x: event.screenX, y: event.screenY }
    lastPoint = { x: event.screenX, y: event.screenY }
    window.hamster.setInteractive(true)
  })

  canvas.addEventListener('dblclick', () => {
    void window.hamster.openSettings()
  })

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault()
    if (!config) return
    const delta = event.deltaY < 0 ? 0.1 : -0.1
    const next = Math.min(1.6, Math.max(0.6, Number((config.preferences.scale + delta).toFixed(2))))
    void window.hamster.setScale(next)
  })

  window.addEventListener('contextmenu', (event) => {
    event.preventDefault()
    window.hamster.showMenu()
  })

  window.hamster.onAction((payload) => {
    if (payload.stats) applyStats(payload.stats)
    reactToAction(payload.type)
  })

  window.hamster.onStatsChanged((next) => {
    applyStats(next)
  })

  window.hamster.onConfigChanged((next) => {
    applyConfig(next)
  })

  window.hamster.onTreatChanged((info) => {
    if (!info) {
      treat = null
      treatPos = null
      return
    }
    startSeeking(info)
  })

  window.hamster.onUpdateChanged((state) => {
    if (state.status === 'available') {
      showSpeech(`发现新版本 v${state.version ?? ''}，正在后台下载～`, 6000)
    } else if (state.status === 'downloaded') {
      showSpeech('更新下载好啦，右键菜单可以重启安装～', 9000)
    }
  })

  void (async () => {
    try {
      await initPixelAssets()
    } catch (error) {
      console.error('pixel assets failed to load', error)
    }
    const save = await window.hamster.getSave()
    if (save?.config) {
      applyConfig(save.config)
      if (save.stats) {
        applyStats(save.stats)
      } else {
        const current = await window.hamster.getStats()
        if (current) applyStats(current)
      }
    } else {
      showSpeech('我的小窝还没布置好，去设置里创建我吧～', 8000)
    }
    window.requestAnimationFrame(frame)
    window.setInterval(() => void refreshAge(), 60000)
    window.setInterval(() => void window.hamster.getStats().then((next) => next && applyStats(next)), 30000)
  })()
}
