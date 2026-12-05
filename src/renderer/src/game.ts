import type { PetConfig, PoseState } from '../../shared/types'
import { drawHamster } from './hamster'

const VIEW_W = 400
const VIEW_H = 480
const GAME_SECONDS = 25
const FLOOR_Y = 424

interface Seed {
  x: number
  y: number
  vy: number
  drift: number
  phase: number
}

interface Particle {
  x: number
  y: number
  life: number
  color: string
}

export function mountGame(root: HTMLElement): void {
  root.innerHTML = `
    <div class="game-root">
      <div class="game-head">
        <div>
          <div class="game-title">接瓜子</div>
          <div class="game-sub">移动鼠标，帮小金接住掉落的向日葵籽</div>
        </div>
        <div class="game-hud">
          <div>得分 <span id="hud-score">0</span></div>
          <div>时间 <span id="hud-time">25</span>s</div>
          <div>最高 <span id="hud-best">0</span></div>
        </div>
      </div>
      <div class="game-canvas-wrap">
        <canvas id="game-canvas"></canvas>
        <div class="game-overlay" id="game-overlay"></div>
      </div>
    </div>
  `

  const must = <T,>(value: T | null, label: string): T => {
    if (!value) throw new Error(`missing ${label}`)
    return value
  }

  const canvas = must(root.querySelector<HTMLCanvasElement>('#game-canvas'), 'game canvas')
  const overlay = must(root.querySelector<HTMLDivElement>('#game-overlay'), 'game overlay')
  const scoreEl = must(root.querySelector<HTMLSpanElement>('#hud-score'), 'score')
  const timeEl = must(root.querySelector<HTMLSpanElement>('#hud-time'), 'time')
  const bestEl = must(root.querySelector<HTMLSpanElement>('#hud-best'), 'best')

  canvas.width = VIEW_W
  canvas.height = VIEW_H
  const ctx = must(canvas.getContext('2d'), 'game context')

  const hamsterCanvas = document.createElement('canvas')
  hamsterCanvas.width = 192
  hamsterCanvas.height = 192
  const hamsterCtx = hamsterCanvas.getContext('2d')

  let config: PetConfig | null = null
  let bestScore = 0
  let state: 'loading' | 'ready' | 'playing' | 'over' = 'loading'
  let score = 0
  let timeLeft = GAME_SECONDS
  let seeds: Seed[] = []
  let particles: Particle[] = []
  let paddle = 0.5
  let lastFrame = performance.now()
  let endAt = 0
  let spawnAt = 0
  let catchPoseUntil = 0
  let pose: PoseState = 'idle'
  let resultShown = false

  function showOverlay(title: string, lines: string[], actions: Array<{ label: string; primary?: boolean; onClick: () => void }>): void {
    overlay.innerHTML = ''
    const heading = document.createElement('h2')
    heading.textContent = title
    overlay.appendChild(heading)
    for (const line of lines) {
      const paragraph = document.createElement('p')
      paragraph.textContent = line
      overlay.appendChild(paragraph)
    }
    const row = document.createElement('div')
    row.className = 'footer-actions'
    for (const action of actions) {
      const button = document.createElement('button')
      button.className = `pixel-btn${action.primary ? ' primary' : ''}`
      button.textContent = action.label
      button.addEventListener('click', action.onClick)
      row.appendChild(button)
    }
    overlay.appendChild(row)
    overlay.classList.remove('hidden')
  }

  function hideOverlay(): void {
    overlay.classList.add('hidden')
  }

  function resetGame(): void {
    score = 0
    timeLeft = GAME_SECONDS
    seeds = []
    particles = []
    paddle = 0.5
    endAt = performance.now() + GAME_SECONDS * 1000
    spawnAt = performance.now() + 300
    catchPoseUntil = 0
    resultShown = false
    pose = 'walk'
    state = 'playing'
    hideOverlay()
  }

  function spawnSeed(now: number): void {
    seeds.push({
      x: 40 + Math.random() * (VIEW_W - 80),
      y: -16,
      vy: 90 + Math.random() * 80 + score * 2,
      drift: (Math.random() - 0.5) * 26,
      phase: now / 300 + Math.random() * Math.PI * 2
    })
  }

  async function finishGame(): Promise<void> {
    if (state === 'over') return
    state = 'over'
    pose = score > 0 ? 'happy' : 'sad'
    if (!resultShown) {
      resultShown = true
      const result = await window.hamster.gameResult(score)
      if (result) {
        bestScore = result.bestScore
        bestEl.textContent = String(bestScore)
      }
    }
    showOverlay(score >= 10 ? '瓜子大丰收！' : '时间到！', [
      `本局得分 ${score}`,
      `历史最高 ${bestScore}`,
      `心情和饱食度都提升啦`
    ], [
      { label: '再来一局', primary: true, onClick: () => resetGame() },
      { label: '关闭', onClick: () => void window.hamster.closeWindow() }
    ])
  }

  function update(delta: number, now: number): void {
    if (state !== 'playing') return
    timeLeft = Math.max(0, (endAt - now) / 1000)
    if (timeLeft <= 0) {
      void finishGame()
      return
    }
    if (now >= spawnAt) {
      spawnSeed(now)
      spawnAt = now + Math.max(240, 720 - score * 12) + Math.random() * 260
    }
    const paddleX = paddle * VIEW_W
    seeds = seeds.filter((seed) => {
      seed.y += seed.vy * delta
      seed.x += seed.drift * delta
      seed.phase += delta * 6
      if (seed.y > FLOOR_Y - 86 && seed.y < FLOOR_Y - 10 && Math.abs(seed.x - paddleX) < 52) {
        score += 1
        scoreEl.textContent = String(score)
        catchPoseUntil = now + 380
        for (let i = 0; i < 5; i += 1) {
          particles.push({
            x: seed.x,
            y: seed.y,
            life: 1,
            color: i % 2 === 0 ? '#ffe9a8' : '#f2b84b'
          })
        }
        return false
      }
      return seed.y < VIEW_H + 20
    })
    particles = particles.filter((particle) => {
      particle.life -= delta * 2.4
      particle.y -= delta * 30
      return particle.life > 0
    })
    if (catchPoseUntil > 0 && now > catchPoseUntil) {
      catchPoseUntil = 0
    }
    pose = catchPoseUntil > 0 ? 'happy' : 'walk'
  }

  function drawSeed(seed: Seed): void {
    ctx.save()
    ctx.translate(seed.x, seed.y)
    ctx.rotate(Math.sin(seed.phase) * 0.35)
    ctx.fillStyle = '#4a2f1b'
    ctx.fillRect(-5, -8, 10, 16)
    ctx.fillStyle = '#e7c98f'
    ctx.fillRect(-1, -7, 2, 14)
    ctx.fillStyle = '#8a5f34'
    ctx.fillRect(-5, -8, 10, 3)
    ctx.restore()
  }

  function draw(now: number): void {
    ctx.fillStyle = '#211a2c'
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
    ctx.fillStyle = '#2a2238'
    for (let y = 40; y < FLOOR_Y; y += 56) {
      ctx.fillRect(0, y, VIEW_W, 2)
    }
    ctx.fillStyle = '#332a44'
    for (let x = 0; x < VIEW_W; x += 64) {
      ctx.fillRect(x, 0, 2, FLOOR_Y)
    }
    ctx.fillStyle = '#3a2f4d'
    ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y)
    ctx.fillStyle = '#4a3d60'
    ctx.fillRect(0, FLOOR_Y, VIEW_W, 4)

    if (hamsterCtx && config) {
      const hamsterX = paddle * VIEW_W
      ctx.fillStyle = 'rgba(20, 14, 8, 0.28)'
      ctx.beginPath()
      ctx.ellipse(hamsterX, FLOOR_Y + 6, 48, 8, 0, 0, Math.PI * 2)
      ctx.fill()
      drawHamster(hamsterCtx, config.appearance, pose, now, { blink: false })
      ctx.drawImage(hamsterCanvas, hamsterX - 48, FLOOR_Y - 92, 96, 96)
    }

    for (const seed of seeds) {
      drawSeed(seed)
    }

    for (const particle of particles) {
      ctx.fillStyle = particle.color
      ctx.globalAlpha = Math.max(0, particle.life)
      ctx.fillRect(Math.round(particle.x), Math.round(particle.y), 3, 3)
    }
    ctx.globalAlpha = 1

    if (state === 'ready' || state === 'over') {
      ctx.fillStyle = 'rgba(18, 15, 26, 0.5)'
      ctx.fillRect(0, 0, VIEW_W, VIEW_H)
    }

    if (state === 'playing') {
      timeEl.textContent = String(Math.ceil(timeLeft))
    }
  }

  function frame(now: number): void {
    window.requestAnimationFrame(frame)
    const delta = Math.min(0.05, (now - lastFrame) / 1000)
    lastFrame = now
    update(delta, now)
    draw(now)
  }

  function mapPaddle(clientX: number): void {
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0) return
    const ratio = (clientX - rect.left) / rect.width
    paddle = Math.min(0.9, Math.max(0.1, ratio))
  }

  canvas.addEventListener('mousemove', (event) => mapPaddle(event.clientX))
  canvas.addEventListener('touchmove', (event) => {
    const touch = event.touches[0]
    if (touch) mapPaddle(touch.clientX)
  })

  window.requestAnimationFrame(frame)

  void (async () => {
    const save = await window.hamster.getSave()
    config = save?.config ?? null
    bestScore = save?.bestScore ?? (await window.hamster.getBestScore())
    bestEl.textContent = String(bestScore)
    if (!config) {
      state = 'over'
      showOverlay('还没有宠物', ['先去设置里创建一只小金丝熊吧'], [
        { label: '打开设置', primary: true, onClick: () => void window.hamster.openSettings() },
        { label: '关闭', onClick: () => void window.hamster.closeWindow() }
      ])
      return
    }
    state = 'ready'
    showOverlay('准备好了吗？', [
      `限时 ${GAME_SECONDS} 秒，移动鼠标接住落下的向日葵籽`,
      '每接住一颗得 1 分，心情和饱食度都会提升'
    ], [
      { label: '开始游戏', primary: true, onClick: () => resetGame() },
      { label: '关闭', onClick: () => void window.hamster.closeWindow() }
    ])
  })()
}
