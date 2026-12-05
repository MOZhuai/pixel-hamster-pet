import { darken, lighten, mix, withAlpha } from '../../shared/color'
import type { Appearance, PoseState } from '../../shared/types'

const GRID = 64

interface DrawOptions {
  blink?: boolean
  mood?: number
}

type EyeMode = 'open' | 'closed' | 'happy' | 'wide' | 'sad' | 'sleep'

export function drawHamster(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  pose: PoseState,
  timeMs: number,
  options: DrawOptions = {}
): void {
  const scale = ctx.canvas.width / GRID
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.scale(scale, scale)
  ctx.imageSmoothingEnabled = false

  const fur = appearance.furColor
  const furDark = darken(fur, 0.34)
  const furLight = lighten(fur, 0.2)
  const belly = mix(fur, '#fff6e2', 0.62)
  const accent = appearance.accentColor
  const accentDark = darken(accent, 0.18)
  const nose = mix(accent, '#ff87a4', 0.55)
  const ink = '#2b1d12'
  const white = '#fff8ec'

  let bob = 0
  let breathe = 0
  const earTwitch = Math.sin(timeMs / 1100) * 0.35
  let eyeMode: EyeMode = 'open'
  let legPhase = 0
  let cheekPuff = 0
  let blush = false
  let showZzz = false
  let sparkle = false
  let showSeed = false
  let lean = 0

  switch (pose) {
    case 'idle':
      bob = Math.sin(timeMs / 480) * 0.8
      breathe = Math.sin(timeMs / 620) * 0.03
      if (options.blink) eyeMode = 'closed'
      break
    case 'walk':
      bob = -Math.abs(Math.sin(timeMs / 150)) * 2
      legPhase = timeMs / 150
      lean = Math.sin(timeMs / 300) * 1
      break
    case 'eat':
      bob = Math.sin(timeMs / 220) * 0.7
      cheekPuff = 1
      showSeed = true
      eyeMode = 'happy'
      break
    case 'pet':
      bob = -1
      blush = true
      eyeMode = 'happy'
      break
    case 'sleep':
      bob = 2
      breathe = Math.sin(timeMs / 900) * 0.05
      eyeMode = 'sleep'
      showZzz = true
      break
    case 'drag':
      bob = -2 + Math.sin(timeMs / 90)
      eyeMode = 'wide'
      legPhase = Math.PI / 2
      break
    case 'happy':
      bob = -Math.abs(Math.sin(timeMs / 260)) * 5
      eyeMode = 'happy'
      sparkle = true
      blush = true
      break
    case 'play':
      bob = -Math.abs(Math.sin(timeMs / 200)) * 3
      eyeMode = 'happy'
      break
    case 'sad':
      bob = 1.5
      eyeMode = 'sad'
      break
    default:
      break
  }

  const round = appearance.bodyRoundness / 100
  const heightScale = appearance.bodyHeight / 100

  drawShadow(ctx, bob)

  ctx.save()
  ctx.translate(0, bob)
  if (lean !== 0) {
    ctx.translate(lean, 0)
  }

  const bodyRx = 13 + 6 * round
  const bodyRy = (10 + 4 * round) * heightScale * (1 + breathe)
  const bodyCy = 43 - (heightScale - 1) * 4
  const headRx = 12 + 2 * round
  const headRy = 10 + 2 * round
  const headCy = bodyCy - bodyRy + 2

  drawTail(ctx, bodyRx, bodyCy, furDark)

  ellipsePx(ctx, 32, bodyCy, bodyRx + 1, bodyRy + 1, furDark, true)
  ellipsePx(ctx, 32, bodyCy, bodyRx, bodyRy, fur)
  ellipsePx(ctx, 32, bodyCy + bodyRy * 0.35, bodyRx * 0.55, bodyRy * 0.45, belly)

  drawFeet(ctx, bodyCy, bodyRy, bodyRx, accent, furDark, legPhase, pose)

  ellipsePx(ctx, 32, headCy, headRx + 1, headRy + 1, furDark, true)
  ellipsePx(ctx, 32, headCy, headRx, headRy, fur)
  ellipsePx(ctx, 32, headCy - headRy * 0.25, headRx * 0.8, headRy * 0.5, furLight, false, 0.55)
  drawEars(ctx, headCy, headRx, headRy, fur, accent, accentDark, earTwitch)

  const cheekRx = 6 + 3 * round + cheekPuff * 2
  const cheekRy = 5 + 2 * round + cheekPuff * 1.5
  const cheekY = headCy + 4
  ellipsePx(ctx, 32 - (headRx * 0.62), cheekY, cheekRx, cheekRy, fur)
  ellipsePx(ctx, 32 + headRx * 0.62, cheekY, cheekRx, cheekRy, fur)
  if (cheekPuff > 0) {
    ellipsePx(ctx, 32 - headRx * 0.62, cheekY, cheekRx * 0.6, cheekRy * 0.6, furLight)
    ellipsePx(ctx, 32 + headRx * 0.62, cheekY, cheekRx * 0.6, cheekRy * 0.6, furLight)
  }

  ellipsePx(ctx, 32, headCy + 4, 6, 4.2, belly)

  drawEyes(ctx, headCy, headRx, eyeMode, ink, white)
  drawWhiskers(ctx, headCy, headRx, furDark)
  drawNoseMouth(ctx, headCy, nose, ink)

  drawPaws(ctx, bodyCy, bodyRy, furLight, furDark, pose, legPhase)

  if (blush) {
    ctx.fillStyle = withAlpha('#e0577a', 0.38)
    ctx.fillRect(Math.round(32 - headRx * 0.78), Math.round(headCy + 6), 3, 1)
    ctx.fillRect(Math.round(32 + headRx * 0.78) - 2, Math.round(headCy + 6), 3, 1)
  }

  drawAccessory(ctx, appearance, headCy, headRx, headRy)
  if (showSeed) drawSeed(ctx, 32, bodyCy + bodyRy * 0.3)
  if (showZzz) drawZzz(ctx, 32 + headRx + 4, headCy - headRy - 2, timeMs)
  if (sparkle) drawSparkles(ctx, headCy, headRx, timeMs)

  ctx.restore()
  ctx.restore()
}

function ellipsePx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  ring = false,
  alpha = 1
): void {
  ctx.fillStyle = ring ? color : withAlpha(color, alpha)
  const x0 = Math.floor(cx - rx)
  const x1 = Math.ceil(cx + rx)
  const y0 = Math.floor(cy - ry)
  const y1 = Math.ceil(cy + ry)
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const nx = (x + 0.5 - cx) / rx
      const ny = (y + 0.5 - cy) / ry
      const dist = nx * nx + ny * ny
      if (dist <= 1) {
        ctx.fillRect(x, y, 1, 1)
      }
    }
  }
}

function drawShadow(ctx: CanvasRenderingContext2D, bob: number): void {
  const scale = ctx.canvas.width / GRID
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.scale(scale, scale)
  ctx.fillStyle = 'rgba(24, 16, 8, 0.22)'
  const cy = 58 - bob * 0.4
  for (let y = Math.floor(cy - 3); y <= Math.ceil(cy + 3); y += 1) {
    for (let x = 12; x <= 52; x += 1) {
      const nx = (x + 0.5 - 32) / 20
      const ny = (y + 0.5 - cy) / 3.4
      if (nx * nx + ny * ny <= 1) ctx.fillRect(x, y, 1, 1)
    }
  }
  ctx.restore()
}

function drawTail(ctx: CanvasRenderingContext2D, bodyRx: number, bodyCy: number, color: string): void {
  const x = Math.round(32 - bodyRx - 1)
  ctx.fillStyle = color
  ctx.fillRect(x, Math.round(bodyCy + 1), 3, 3)
  ctx.fillRect(x + 1, Math.round(bodyCy), 2, 1)
}

function drawEars(
  ctx: CanvasRenderingContext2D,
  headCy: number,
  headRx: number,
  headRy: number,
  fur: string,
  accent: string,
  accentDark: string,
  twitch: number
): void {
  const earY = headCy - headRy + 2 + twitch
  const offset = 0.66
  const left = 32 - headRx * offset
  const right = 32 + headRx * offset
  ellipsePx(ctx, left, earY, 5.2, 4.8, darken(fur, 0.34))
  ellipsePx(ctx, right, earY, 5.2, 4.8, darken(fur, 0.34))
  ellipsePx(ctx, left, earY, 4.2, 3.8, fur)
  ellipsePx(ctx, right, earY, 4.2, 3.8, fur)
  ellipsePx(ctx, left, earY + 0.4, 2.5, 2.2, accent)
  ellipsePx(ctx, right, earY + 0.4, 2.5, 2.2, accent)
  ctx.fillStyle = accentDark
  ctx.fillRect(Math.round(left), Math.round(earY + 1), 1, 1)
  ctx.fillRect(Math.round(right), Math.round(earY + 1), 1, 1)
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  headCy: number,
  headRx: number,
  mode: EyeMode,
  ink: string,
  white: string
): void {
  const eyeY = Math.round(headCy - 1)
  const left = Math.round(32 - headRx * 0.4)
  const right = Math.round(32 + headRx * 0.4)
  ctx.fillStyle = ink
  if (mode === 'open') {
    ctx.fillRect(left, eyeY, 2, 2)
    ctx.fillRect(right, eyeY, 2, 2)
    ctx.fillStyle = white
    ctx.fillRect(left, eyeY, 1, 1)
    ctx.fillRect(right, eyeY, 1, 1)
  } else if (mode === 'wide') {
    ctx.fillRect(left - 1, eyeY - 1, 3, 3)
    ctx.fillRect(right - 1, eyeY - 1, 3, 3)
    ctx.fillStyle = white
    ctx.fillRect(left - 1, eyeY - 1, 1, 2)
    ctx.fillRect(right - 1, eyeY - 1, 1, 2)
  } else if (mode === 'closed' || mode === 'sleep') {
    ctx.fillRect(left - 1, eyeY + 1, 3, 1)
    ctx.fillRect(right - 1, eyeY + 1, 3, 1)
  } else if (mode === 'happy') {
    ctx.fillRect(left - 1, eyeY + 1, 1, 1)
    ctx.fillRect(left, eyeY, 1, 1)
    ctx.fillRect(left + 1, eyeY + 1, 1, 1)
    ctx.fillRect(right - 1, eyeY + 1, 1, 1)
    ctx.fillRect(right, eyeY, 1, 1)
    ctx.fillRect(right + 1, eyeY + 1, 1, 1)
  } else if (mode === 'sad') {
    ctx.fillRect(left - 1, eyeY + 1, 2, 2)
    ctx.fillRect(right, eyeY + 1, 2, 2)
    ctx.fillRect(left + 1, eyeY, 1, 1)
    ctx.fillRect(right - 1, eyeY, 1, 1)
  }
}

function drawWhiskers(ctx: CanvasRenderingContext2D, headCy: number, headRx: number, color: string): void {
  ctx.fillStyle = color
  const y = Math.round(headCy + 5)
  ctx.fillRect(Math.round(32 - headRx - 5), y, 5, 1)
  ctx.fillRect(Math.round(32 - headRx - 4), y + 2, 4, 1)
  ctx.fillRect(Math.round(32 + headRx + 1), y, 5, 1)
  ctx.fillRect(Math.round(32 + headRx + 1), y + 2, 4, 1)
}

function drawNoseMouth(ctx: CanvasRenderingContext2D, headCy: number, nose: string, ink: string): void {
  const y = Math.round(headCy + 3)
  ctx.fillStyle = nose
  ctx.fillRect(31, y, 2, 1)
  ctx.fillStyle = ink
  ctx.fillRect(31, y + 1, 1, 1)
  ctx.fillRect(32, y + 1, 1, 1)
  ctx.fillRect(30, y + 2, 1, 1)
  ctx.fillRect(32, y + 2, 1, 1)
}

function drawFeet(
  ctx: CanvasRenderingContext2D,
  bodyCy: number,
  bodyRy: number,
  bodyRx: number,
  accent: string,
  furDark: string,
  legPhase: number,
  pose: PoseState
): void {
  const baseY = bodyCy + bodyRy - 1
  const swing = pose === 'walk' ? Math.sin(legPhase) * 1.5 : 0
  const dangle = pose === 'drag' ? 2 : 0
  const footY = Math.round(baseY + dangle)
  const leftX = Math.round(32 - bodyRx * 0.42)
  const rightX = Math.round(32 + bodyRx * 0.42)
  ellipsePx(ctx, leftX, footY + swing, 3, 1.6, furDark)
  ellipsePx(ctx, rightX, footY - swing, 3, 1.6, furDark)
  ctx.fillStyle = accent
  ctx.fillRect(leftX - 1, footY + Math.round(swing), 2, 1)
  ctx.fillRect(rightX - 1, footY - Math.round(swing), 2, 1)
}

function drawPaws(
  ctx: CanvasRenderingContext2D,
  bodyCy: number,
  bodyRy: number,
  furLight: string,
  furDark: string,
  pose: PoseState,
  legPhase: number
): void {
  const lift = pose === 'eat' ? -2 : pose === 'walk' ? Math.round(Math.sin(legPhase) * 1) : 0
  const y = Math.round(bodyCy + bodyRy * 0.32 + lift)
  ellipsePx(ctx, 25, y, 3, 2, furDark)
  ellipsePx(ctx, 39, y, 3, 2, furDark)
  ellipsePx(ctx, 25, y, 2.4, 1.5, furLight)
  ellipsePx(ctx, 39, y, 2.4, 1.5, furLight)
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  headCy: number,
  headRx: number,
  headRy: number
): void {
  const x = Math.round(32 + headRx * 0.62)
  const y = Math.round(headCy - headRy + 1)
  if (appearance.accessory === 'bow') {
    const bow = '#e0577a'
    const bowDark = '#9c2f4c'
    ctx.fillStyle = bowDark
    ctx.fillRect(x - 4, y - 2, 9, 5)
    ctx.fillStyle = bow
    ctx.fillRect(x - 3, y - 1, 3, 3)
    ctx.fillRect(x + 1, y - 1, 3, 3)
    ctx.fillStyle = '#ffd0dd'
    ctx.fillRect(x - 3, y - 1, 1, 1)
    ctx.fillRect(x + 1, y - 1, 1, 1)
    ctx.fillStyle = bowDark
    ctx.fillRect(x, y, 1, 1)
  } else if (appearance.accessory === 'leaf') {
    ctx.fillStyle = '#3f8f5a'
    ctx.fillRect(x - 2, y - 3, 3, 5)
    ctx.fillRect(x - 1, y - 2, 4, 3)
    ctx.fillStyle = '#79c98d'
    ctx.fillRect(x - 1, y - 2, 1, 1)
    ctx.fillStyle = '#2c6b42'
    ctx.fillRect(x, y - 2, 1, 4)
  } else if (appearance.accessory === 'scarf') {
    const scarfY = Math.round(headCy + headRy - 2)
    ctx.fillStyle = '#b8465a'
    ctx.fillRect(32 - 9, scarfY, 18, 3)
    ctx.fillStyle = '#e2728a'
    ctx.fillRect(32 - 9, scarfY, 18, 1)
    ctx.fillStyle = '#b8465a'
    ctx.fillRect(32 + 4, scarfY + 3, 4, 4)
    ctx.fillStyle = '#e2728a'
    ctx.fillRect(32 + 4, scarfY + 3, 4, 1)
  }
}

function drawSeed(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const x = Math.round(cx)
  const y = Math.round(cy)
  ctx.fillStyle = '#5f3d24'
  ctx.fillRect(x - 1, y, 2, 3)
  ctx.fillRect(x, y - 1, 1, 1)
  ctx.fillStyle = '#e7c98f'
  ctx.fillRect(x - 1, y + 1, 1, 1)
}

function drawZzz(ctx: CanvasRenderingContext2D, x: number, y: number, timeMs: number): void {
  const drift = Math.floor((timeMs / 600) % 3)
  ctx.fillStyle = '#cbb8ff'
  const drawZ = (zx: number, zy: number, size: number): void => {
    ctx.fillRect(zx, zy, size, 1)
    ctx.fillRect(zx + size - 1, zy + 1, 1, 1)
    ctx.fillRect(zx, zy + size - 1, size, 1)
  }
  drawZ(Math.round(x), Math.round(y - drift), 3)
  drawZ(Math.round(x + 3), Math.round(y - 5 - drift), 2)
}

function drawSparkles(ctx: CanvasRenderingContext2D, headCy: number, headRx: number, timeMs: number): void {
  const phase = Math.floor(timeMs / 220) % 2
  ctx.fillStyle = '#ffe9a8'
  const positions = [
    [Math.round(32 - headRx - 3), Math.round(headCy - 6)],
    [Math.round(32 + headRx + 2), Math.round(headCy - 9)],
    [Math.round(32 + headRx + 5), Math.round(headCy + 2)]
  ]
  positions.forEach(([x, y], index) => {
    if ((index + phase) % 2 === 0) {
      ctx.fillRect(x, y - 1, 1, 3)
      ctx.fillRect(x - 1, y, 3, 1)
    }
  })
}
