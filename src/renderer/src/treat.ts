import { WINDOW } from '../../shared/constants'

const VIEW = WINDOW.treatSize

interface Food {
  kind: 'seed' | 'pumpkin' | 'carrot' | 'peanut'
  x: number
  y: number
  rot: number
  scale: number
}

export function mountTreat(root: HTMLElement): void {
  root.innerHTML = `
    <div class="treat-stage">
      <canvas id="treat-canvas" class="treat-canvas" width="312" height="312"></canvas>
    </div>
  `

  const canvasNode = root.querySelector<HTMLCanvasElement>('#treat-canvas')
  if (!canvasNode) return
  const canvas: HTMLCanvasElement = canvasNode
  const context = canvas.getContext('2d')
  if (!context) return
  const ctx: CanvasRenderingContext2D = context

  const foods: Food[] = [
    { kind: 'seed', x: -13, y: -2, rot: -0.35, scale: 1 },
    { kind: 'seed', x: 2, y: 6, rot: 0.25, scale: 0.9 },
    { kind: 'pumpkin', x: 14, y: -3, rot: 0.5, scale: 1 },
    { kind: 'carrot', x: -2, y: -9, rot: -0.15, scale: 1 }
  ]

  function drawFood(food: Food): void {
    ctx.save()
    ctx.translate(food.x, food.y)
    ctx.rotate(food.rot)
    ctx.scale(food.scale, food.scale)
    if (food.kind === 'seed') {
      const g = ctx.createLinearGradient(-4, -8, 4, 8)
      g.addColorStop(0, '#3a2414')
      g.addColorStop(0.5, '#5d3d22')
      g.addColorStop(1, '#2e1b0e')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(0, 0, 4.6, 7.4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#e7c98f'
      ctx.beginPath()
      ctx.ellipse(0, 0, 1.5, 5.6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#f7e3b8'
      ctx.beginPath()
      ctx.ellipse(-0.6, -1, 0.5, 2.6, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (food.kind === 'pumpkin') {
      const g = ctx.createLinearGradient(-5, -6, 5, 6)
      g.addColorStop(0, '#6e8a45')
      g.addColorStop(1, '#44602d')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.ellipse(0, 0, 4.8, 6.2, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(240, 245, 220, 0.55)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.ellipse(0, 0, 2.4, 5.2, 0, 0, Math.PI * 2)
      ctx.stroke()
    } else if (food.kind === 'carrot') {
      const g = ctx.createLinearGradient(0, -6, 0, 6)
      g.addColorStop(0, '#f7a24a')
      g.addColorStop(1, '#d96b26')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(-4, -4)
      ctx.quadraticCurveTo(4, -3, 3, 6)
      ctx.quadraticCurveTo(0, 8, -3, 6)
      ctx.quadraticCurveTo(-4, 0, -4, -4)
      ctx.fill()
      ctx.fillStyle = '#5e9a48'
      ctx.beginPath()
      ctx.ellipse(-1, -6, 2, 3.2, -0.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 220, 160, 0.6)'
      ctx.lineWidth = 0.7
      ctx.beginPath()
      ctx.moveTo(-1, -2)
      ctx.lineTo(-2, 4)
      ctx.stroke()
    }
    ctx.restore()
    void food.kind
  }

  function frame(now: number): void {
    window.requestAnimationFrame(frame)
    const t = now / 1000
    const scale = canvas.width / VIEW
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.imageSmoothingEnabled = true

    const bob = Math.sin(t * 2.2) * 1.6
    const cx = VIEW / 2
    const cy = VIEW / 2 + 6 + bob

    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34)
    glow.addColorStop(0, 'rgba(255, 214, 128, 0.28)')
    glow.addColorStop(1, 'rgba(255, 214, 128, 0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.ellipse(cx, cy, 34, 24, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = 'rgba(30, 18, 8, 0.18)'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 15, 22, 5, 0, 0, Math.PI * 2)
    ctx.fill()

    const plate = ctx.createLinearGradient(cx, cy - 10, cx, cy + 12)
    plate.addColorStop(0, '#f3e7d3')
    plate.addColorStop(1, '#cdb79a')
    ctx.fillStyle = plate
    ctx.beginPath()
    ctx.ellipse(cx, cy + 4, 26, 11, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 92, 62, 0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
    ctx.beginPath()
    ctx.ellipse(cx - 4, cy + 2, 19, 6, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.save()
    ctx.translate(cx, cy)
    for (const food of foods) drawFood(food)
    ctx.restore()

    for (let i = 0; i < 3; i += 1) {
      const phase = (t * 0.7 + i * 0.33) % 1
      const x = cx + Math.sin(t * 1.6 + i * 2.1) * 22
      const y = cy - 12 - phase * 20
      ctx.fillStyle = `rgba(255, 226, 150, ${0.5 * (1 - phase)})`
      ctx.beginPath()
      ctx.arc(x, y, 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  window.requestAnimationFrame(frame)
}
