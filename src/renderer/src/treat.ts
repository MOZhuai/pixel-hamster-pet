import { WINDOW } from '../../shared/constants'
import { getPropSprite, initPixelAssets, type SpriteAsset } from './hamster'

const VIEW = WINDOW.treatSize
const FOODS = ['seed', 'carrot', 'peanut'] as const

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

  let ready = false
  void initPixelAssets()
    .then(() => {
      ready = true
    })
    .catch((error) => console.error('treat assets failed to load', error))

  function drawSprite(sprite: SpriteAsset, targetW: number, targetH: number, cx: number, cy: number): void {
    const scale = Math.min(targetW / sprite.bbox.w, targetH / sprite.bbox.h)
    const w = sprite.bbox.w * scale
    const h = sprite.bbox.h * scale
    ctx.drawImage(
      sprite.image,
      sprite.bbox.x,
      sprite.bbox.y,
      sprite.bbox.w,
      sprite.bbox.h,
      Math.round(cx - w / 2),
      Math.round(cy - h / 2),
      Math.round(w),
      Math.round(h)
    )
  }

  function drawFallback(): void {
    const cx = VIEW / 2
    const cy = VIEW / 2 + 10
    ctx.fillStyle = '#f3e7d3'
    ctx.beginPath()
    ctx.ellipse(cx, cy, 26, 11, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#4a2f1b'
    ctx.fillRect(cx - 10, cy - 6, 5, 8)
    ctx.fillRect(cx + 6, cy - 5, 4, 8)
  }

  function frame(now: number): void {
    window.requestAnimationFrame(frame)
    const t = now / 1000
    const scale = canvas.width / VIEW
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.imageSmoothingEnabled = false

    const cx = VIEW / 2
    const glow = ctx.createRadialGradient(cx, VIEW / 2 + 8, 2, cx, VIEW / 2 + 8, 36)
    glow.addColorStop(0, 'rgba(255, 214, 128, 0.28)')
    glow.addColorStop(1, 'rgba(255, 214, 128, 0)')
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.ellipse(cx, VIEW / 2 + 8, 36, 26, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = 'rgba(30, 18, 8, 0.18)'
    ctx.beginPath()
    ctx.ellipse(cx, VIEW / 2 + 26, 24, 5, 0, 0, Math.PI * 2)
    ctx.fill()

    if (ready) {
      const bowl = getPropSprite('bowl')
      if (bowl) {
        drawSprite(bowl, 74, 46, cx, 70)
      }
      FOODS.forEach((name, index) => {
        const sprite = getPropSprite(name)
        if (!sprite) return
        const bob = Math.sin(t * 2.2 + index * 1.7) * 1.3
        const x = cx - 11 + index * 11
        const y = 58 + (index % 2) * 3 + bob
        drawSprite(sprite, 18, 24, x, y)
      })
    } else {
      drawFallback()
    }

    for (let i = 0; i < 3; i += 1) {
      const phase = (t * 0.7 + i * 0.33) % 1
      const x = cx + Math.sin(t * 1.6 + i * 2.1) * 22
      const y = 54 - phase * 20
      ctx.fillStyle = `rgba(255, 226, 150, ${0.5 * (1 - phase)})`
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2)
    }
  }

  window.requestAnimationFrame(frame)
}
