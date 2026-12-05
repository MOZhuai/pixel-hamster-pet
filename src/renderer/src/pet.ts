import { WINDOW } from '../../shared/constants'
import { genderById, personalityById } from '../../shared/defaults'
import { actionLine, randomLine } from '../../shared/dialogue'
import { needWarnings } from '../../shared/stats'
import type { ActionType, AgeInfo, PetConfig, PetStats, PoseState } from '../../shared/types'
import { drawHamster } from './hamster'

const BASE_SIZE = WINDOW.petBase

export function mountPet(root: HTMLElement): void {
  root.innerHTML = `
    <div class="pet-stage">
      <canvas id="pet-canvas" class="pet-canvas" width="384" height="384"></canvas>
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
  let dragging = false
  let dragCandidate = false
  let moved = false
  let downPoint = { x: 0, y: 0 }
  let lastPoint = { x: 0, y: 0 }
  let interactive = false
  let speechTimer = 0
  let nextBlink = performance.now() + 2000
  let blinkUntil = 0
  let nextWander = performance.now() + 9000
  let wanderUntil = 0
  let wanderDir = 1
  let wanderAccum = 0
  let nextTalk = performance.now() + 14000
  let lastNeedCheck = performance.now()
  const warningCooldown: Record<string, number> = {}

  function setPose(next: PoseState, duration = 0): void {
    pose = next
    poseUntil = duration > 0 ? performance.now() + duration : 0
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

  function reactToAction(type: ActionType): void {
    if (!config) return
    const line = actionLine(config.personality, type)
    switch (type) {
      case 'feed':
        setPose('eat', 1700)
        break
      case 'pet':
        setPose('pet', 1500)
        break
      case 'clean':
        setPose('happy', 1800)
        break
      case 'play':
        setPose('play', 2000)
        break
      case 'sleep':
        setPose('sleep', 4200)
        break
      case 'reset':
        setPose('idle')
        return
      default:
        break
    }
    showSpeech(line)
  }

  function checkNeeds(): void {
    if (!config || !stats) return
    const warnings = needWarnings(stats)
    if (warnings.length === 0) return
    const now = Date.now()
    for (const key of warnings) {
      if (now - (warningCooldown[key] ?? 0) > 180000) {
        warningCooldown[key] = now
        const line = randomLine(config.personality, key as 'hungry' | 'dirty' | 'sleepy' | 'lonely')
        showSpeech(line)
        break
      }
    }
  }

  function frame(now: number): void {
    window.requestAnimationFrame(frame)
    if (!config) return

    if (now > nextBlink) {
      blinkUntil = now + 130
      nextBlink = now + 2200 + Math.random() * 4200
    }

    if (poseUntil > 0 && now > poseUntil) {
      pose = 'idle'
      poseUntil = 0
    }

    if (
      config.preferences.wander &&
      pose === 'idle' &&
      !dragging &&
      !isSpeechVisible() &&
      now > nextWander
    ) {
      pose = 'walk'
      wanderUntil = now + 1100 + Math.random() * 1800
      wanderDir = Math.random() < 0.5 ? -1 : 1
      wanderAccum = 0
      nextWander = now + 14000 + Math.random() * 20000
    }

    if (pose === 'walk') {
      if (now > wanderUntil) {
        pose = 'idle'
      } else {
        wanderAccum += wanderDir * 0.45
        if (Math.abs(wanderAccum) >= 1) {
          const step = Math.trunc(wanderAccum)
          window.hamster.nudge(step, 0)
          wanderAccum -= step
        }
      }
    }

    if (pose === 'idle' && !isSpeechVisible() && now > nextTalk) {
      const personality = personalityById(config.personality)
      if (Math.random() < personality.idleTalkChance) {
        showSpeech(randomLine(config.personality, 'idle'))
      }
      nextTalk = now + 20000 + Math.random() * 28000
    }

    if (now > lastNeedCheck + 25000) {
      lastNeedCheck = now
      checkNeeds()
      if (stats && stats.energy < 12 && pose === 'idle') {
        setPose('sleep', 9000)
      }
    }

    drawHamster(ctx, config.appearance, pose, now, { blink: now < blinkUntil, mood: stats?.mood })
  }

  window.addEventListener('mousemove', (event) => {
    if (dragCandidate) {
      const distance = Math.abs(event.screenX - downPoint.x) + Math.abs(event.screenY - downPoint.y)
      if (distance > 3) {
        if (!dragging) {
          dragging = true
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

  window.hamster.onGameResult((payload) => {
    if (!config) return
    const key = payload.score > 0 ? 'gameWin' : 'gameLose'
    showSpeech(`${randomLine(config.personality, key)}（${payload.score} 分）`)
    setPose(payload.score > 0 ? 'happy' : 'sad', 2200)
  })

  void (async () => {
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
