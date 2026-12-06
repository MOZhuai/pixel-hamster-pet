import { darken, lighten, mix, withAlpha } from '../../shared/color'
import type { Appearance, Facing, PoseState, Stage, ViewAngle } from '../../shared/types'

const VIEW = 240
const GROUND = 212

export interface DrawOptions {
  blink?: boolean
  mood?: number
  view?: ViewAngle
  facing?: Facing
  stage?: Stage
  wheel?: boolean
  wheelPhase?: number
}

type EyeMode = 'open' | 'closed' | 'happy' | 'wide' | 'sad' | 'sleep'
type MouthMode = 'closed' | 'smile' | 'chew' | 'open' | 'talk'

interface Palette {
  base: string
  light: string
  lighter: string
  shade: string
  deep: string
  belly: string
  cream: string
  pattern: string
  patternDark: string
  innerEar: string
  nose: string
  eye: string
  outline: string
  whisker: string
}

interface Anim {
  bob: number
  breathe: number
  lean: number
  legPhase: number
  earTwitch: number
  tailPhase: number
  headDrop: number
  headTilt: number
  pawsUp: number
  frontReach: number
  stretch: number
  cheekPuff: number
  eye: EyeMode
  mouth: MouthMode
  blush: boolean
  hearts: boolean
  zzz: boolean
  sparkle: boolean
  motion: boolean
  food: boolean
  sleeping: boolean
}

interface Geo {
  bodyCx: number
  bodyCy: number
  bodyRx: number
  bodyRy: number
  headCx: number
  headCy: number
  headRx: number
  headRy: number
}

export function drawHamster(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  pose: PoseState,
  timeMs: number,
  options: DrawOptions = {}
): void {
  const scale = ctx.canvas.width / VIEW
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const P = makePalette(appearance)
  const t = timeMs / 1000
  const stage = options.stage ?? 'adult'
  const poseView = options.view ?? viewForPose(pose)
  const facing = options.facing ?? 'right'
  const anim = computeAnim(pose, t, options, stage)

  drawShadow(ctx, anim.bob)

  if (options.wheel) {
    drawWheelBack(ctx, anim.bob, options.wheelPhase ?? t * 6)
  }

  ctx.save()
  ctx.translate(0, anim.bob)
  if (anim.lean !== 0 && poseView === 'side') {
    const sign = facing === 'right' ? 1 : -1
    ctx.translate(anim.lean * sign, 0)
  }

  if (poseView === 'side') {
    drawSide(ctx, appearance, P, anim, t, facing, stage)
  } else if (poseView === 'back') {
    drawBack(ctx, appearance, P, anim, t, stage)
  } else {
    drawFront(ctx, appearance, P, anim, t, stage)
  }
  ctx.restore()

  if (options.wheel) {
    drawWheelFront(ctx, anim.bob, options.wheelPhase ?? t * 6)
  }

  if (anim.zzz) drawZzz(ctx, t, poseView, facing)
  if (anim.sparkle) drawSparkles(ctx, t)
  if (anim.hearts) drawHearts(ctx, t)
  if (anim.motion) drawMotionLines(ctx, t, facing)
}

function viewForPose(pose: PoseState): ViewAngle {
  if (pose === 'walk' || pose === 'run' || pose === 'sniff' || pose === 'stretch' || pose === 'dig') {
    return 'side'
  }
  if (pose === 'sleep') return 'side'
  return 'front'
}

function makePalette(appearance: Appearance): Palette {
  const base = appearance.furColor
  const pattern = appearance.patternColor
  return {
    base,
    light: lighten(base, 0.22),
    lighter: lighten(base, 0.42),
    shade: darken(base, 0.16),
    deep: darken(base, 0.32),
    belly: mix(base, '#fff7ec', 0.76),
    cream: mix(base, '#fffdf6', 0.88),
    pattern,
    patternDark: darken(pattern, 0.18),
    innerEar: mix(appearance.accentColor, '#ffa8b4', 0.45),
    nose: mix(appearance.accentColor, '#ff7f98', 0.62),
    eye: '#2a180e',
    outline: mix(darken(base, 0.45), '#2c1c12', 0.45),
    whisker: withAlpha(darken(base, 0.42), 0.55)
  }
}

function computeAnim(pose: PoseState, t: number, options: DrawOptions, stage: Stage): Anim {
  const anim: Anim = {
    bob: 0,
    breathe: Math.sin(t * 1.4) * 0.4,
    lean: 0,
    legPhase: 0,
    earTwitch: Math.sin(t * 2.1) * 0.06,
    tailPhase: Math.sin(t * 1.7) * 0.2,
    headDrop: 0,
    headTilt: 0,
    pawsUp: 0,
    frontReach: 0,
    stretch: 1,
    cheekPuff: 0,
    eye: 'open',
    mouth: 'closed',
    blush: false,
    hearts: false,
    zzz: false,
    sparkle: false,
    motion: false,
    food: false,
    sleeping: false
  }

  switch (pose) {
    case 'idle':
      anim.bob = Math.sin(t * 1.8) * 1.6
      anim.breathe = Math.sin(t * 1.3) * 0.7
      break
    case 'walk':
      anim.bob = -Math.abs(Math.sin(t * 7)) * 2.6
      anim.legPhase = t * 15
      anim.lean = 2
      anim.earTwitch = Math.sin(t * 3.4) * 0.08
      anim.tailPhase = Math.sin(t * 4.5) * 0.4
      break
    case 'run':
      anim.bob = -Math.abs(Math.sin(t * 18)) * 1.6
      anim.legPhase = t * 48
      anim.lean = 6
      anim.eye = 'happy'
      anim.motion = true
      anim.earTwitch = Math.sin(t * 9) * 0.12
      break
    case 'eat':
      anim.cheekPuff = 0.9
      anim.pawsUp = 1
      anim.food = true
      anim.eye = 'happy'
      anim.mouth = 'chew'
      anim.bob = Math.sin(t * 9) * 0.9
      break
    case 'chew':
      anim.cheekPuff = 0.75
      anim.pawsUp = 0.75
      anim.food = true
      anim.eye = 'happy'
      anim.mouth = 'chew'
      anim.bob = Math.sin(t * 8) * 0.7
      break
    case 'groom':
      anim.pawsUp = 0.9
      anim.eye = 'happy'
      anim.mouth = 'talk'
      anim.headTilt = Math.sin(t * 2.2) * 0.08
      anim.bob = Math.sin(t * 2.4) * 0.7
      break
    case 'sniff':
      anim.headDrop = 7
      anim.lean = 2
      anim.mouth = 'talk'
      anim.earTwitch = Math.sin(t * 4) * 0.1
      anim.legPhase = t * 4
      break
    case 'stretch':
      anim.stretch = 1.14
      anim.frontReach = 1
      anim.eye = 'closed'
      anim.mouth = 'open'
      anim.bob = -1
      break
    case 'yawn':
      anim.eye = 'closed'
      anim.mouth = 'open'
      anim.stretch = 1.04
      anim.bob = -1.5
      break
    case 'dig':
      anim.pawsUp = 1
      anim.lean = 5
      anim.headDrop = 8
      anim.mouth = 'talk'
      anim.legPhase = t * 20
      anim.eye = 'wide'
      break
    case 'pet':
      anim.eye = 'happy'
      anim.blush = true
      anim.hearts = true
      anim.lean = -2
      anim.bob = Math.sin(t * 2) * 1
      break
    case 'sleep':
      anim.eye = 'sleep'
      anim.zzz = true
      anim.sleeping = true
      anim.breathe = Math.sin(t * 0.9) * 1.2
      anim.bob = 2
      break
    case 'drag':
      anim.eye = 'wide'
      anim.bob = Math.sin(t * 6) * 2
      anim.headDrop = -2
      break
    case 'happy':
      anim.bob = -Math.abs(Math.sin(t * 6)) * 10
      anim.eye = 'happy'
      anim.sparkle = true
      anim.blush = true
      break
    case 'play':
      anim.bob = -Math.abs(Math.sin(t * 4.5)) * 6
      anim.eye = 'happy'
      anim.earTwitch = Math.sin(t * 6) * 0.14
      break
    case 'sad':
      anim.eye = 'sad'
      anim.headDrop = 4
      anim.lean = -1
      anim.bob = 1
      break
    default:
      break
  }

  if (options.blink && (anim.eye === 'open' || anim.eye === 'wide')) {
    anim.eye = 'closed'
  }
  if (stage === 'senior' && anim.eye === 'open') {
    anim.headDrop += 1
  }
  return anim
}

function stageScale(stage: Stage): number {
  if (stage === 'baby') return 0.84
  if (stage === 'juvenile') return 0.93
  if (stage === 'senior') return 1.01
  return 1
}

function frontGeometry(appearance: Appearance, anim: Anim, stage: Stage): Geo {
  const roundness = appearance.bodyRoundness / 100
  const heightScale = appearance.bodyHeight / 100
  const scale = stageScale(stage)
  const headExtra = stage === 'baby' ? 1.1 : 1
  const bodyRx = (29 + 14 * roundness) * scale * 1.2
  const bodyRy = (35 + 11 * roundness) * heightScale * scale * 1.2 * (1 + anim.breathe * 0.01)
  const bodyCy = GROUND - bodyRy + 4
  const headRx = (26 + 7 * roundness) * scale * 1.2 * headExtra
  const headRy = (24 + 5 * roundness) * scale * 1.2 * headExtra
  const headCy = bodyCy - bodyRy * 0.72 + anim.headDrop - (anim.stretch - 1) * 6
  return { bodyCx: 120, bodyCy, bodyRx, bodyRy, headCx: 120, headCy, headRx, headRy }
}

function sideGeometry(appearance: Appearance, anim: Anim, stage: Stage): Geo {
  const roundness = appearance.bodyRoundness / 100
  const heightScale = appearance.bodyHeight / 100
  const scale = stageScale(stage)
  const bodyRx = (43 + 10 * roundness) * scale * 1.15 * anim.stretch
  const bodyRy = (28 + 9 * roundness) * heightScale * scale * 1.2
  const bodyCy = GROUND - bodyRy + 4 + (anim.sleeping ? 10 : 0)
  const headRx = (25 + 5 * roundness) * scale * 1.15
  const headRy = (22 + 4 * roundness) * scale * 1.2
  const headCx = 105 + bodyRx * 0.63 + (anim.sleeping ? -8 : 0)
  const headCy = bodyCy - bodyRy * 0.54 + anim.headDrop + (anim.sleeping ? bodyRy * 0.4 : 0)
  return { bodyCx: 105, bodyCy, bodyRx, bodyRy, headCx, headCy, headRx, headRy }
}

function drawShadow(ctx: CanvasRenderingContext2D, bob: number): void {
  const cy = GROUND + 4 - bob * 0.25
  const g = ctx.createRadialGradient(120, cy, 4, 120, cy, 62)
  g.addColorStop(0, 'rgba(28, 18, 8, 0.34)')
  g.addColorStop(0.6, 'rgba(28, 18, 8, 0.18)')
  g.addColorStop(1, 'rgba(28, 18, 8, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(120, cy, 60, 11, 0, 0, Math.PI * 2)
  ctx.fill()
}

function bodyPath(geo: Geo): Path2D {
  const path = new Path2D()
  path.ellipse(geo.bodyCx, geo.bodyCy, geo.bodyRx, geo.bodyRy, 0, 0, Math.PI * 2)
  return path
}

function headPath(geo: Geo): Path2D {
  const path = new Path2D()
  path.ellipse(geo.headCx, geo.headCy, geo.headRx, geo.headRy, 0, 0, Math.PI * 2)
  return path
}

function unionPath(geo: Geo): Path2D {
  const path = new Path2D()
  path.addPath(bodyPath(geo))
  path.addPath(headPath(geo))
  return path
}

function fillGradient(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette, isHead: boolean): void {
  const cx = isHead ? geo.headCx : geo.bodyCx
  const cy = isHead ? geo.headCy : geo.bodyCy
  const rx = isHead ? geo.headRx : geo.bodyRx
  const ry = isHead ? geo.headRy : geo.bodyRy
  const g = ctx.createRadialGradient(cx - rx * 0.32, cy - ry * 0.42, rx * 0.15, cx, cy, Math.max(rx, ry) * 1.25)
  g.addColorStop(0, P.light)
  g.addColorStop(0.42, P.base)
  g.addColorStop(0.82, P.shade)
  g.addColorStop(1, P.deep)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function outlineShapes(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette, drawHead = true): void {
  ctx.strokeStyle = withAlpha(P.outline, 0.75)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.ellipse(geo.bodyCx, geo.bodyCy, geo.bodyRx, geo.bodyRy, 0, 0, Math.PI * 2)
  ctx.stroke()
  if (drawHead) {
    ctx.beginPath()
    ctx.ellipse(geo.headCx, geo.headCy, geo.headRx, geo.headRy, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
}

function clipPattern(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette, pattern: Appearance['pattern'], view: ViewAngle): void {
  if (pattern === 'none') return
  const clip = unionPath(geo)
  ctx.save()
  ctx.clip(clip)
  ctx.fillStyle = withAlpha(P.pattern, 0.9)

  const bodyTop = geo.bodyCy - geo.bodyRy
  const bodyBottom = geo.bodyCy + geo.bodyRy
  const bodyLeft = geo.bodyCx - geo.bodyRx
  const bodyRight = geo.bodyCx + geo.bodyRx

  if (pattern === 'banded') {
    if (view === 'side') {
      for (let i = 0; i < 3; i += 1) {
        const x = geo.bodyCx - geo.bodyRx * 0.45 + i * geo.bodyRx * 0.45
        blob(ctx, x, geo.bodyCy - geo.bodyRy * 0.1, geo.bodyRx * 0.16, geo.bodyRy * 1.05)
      }
      blob(ctx, geo.headCx - geo.headRx * 0.3, geo.headCy - geo.headRy * 0.75, geo.headRx * 0.5, geo.headRy * 0.34)
    } else {
      ctx.fillRect(geo.headCx - 3.4, geo.headCy - geo.headRy, 6.8, bodyBottom - (geo.headCy - geo.headRy))
      blob(ctx, geo.bodyCx - geo.bodyRx * 0.62, geo.bodyCy + geo.bodyRy * 0.05, geo.bodyRx * 0.3, geo.bodyRy * 0.5)
      blob(ctx, geo.bodyCx + geo.bodyRx * 0.62, geo.bodyCy + geo.bodyRy * 0.05, geo.bodyRx * 0.3, geo.bodyRy * 0.5)
    }
  } else if (pattern === 'saddle') {
    if (view === 'side') {
      blob(ctx, geo.bodyCx + geo.bodyRx * 0.24, geo.bodyCy - geo.bodyRy * 0.42, geo.bodyRx * 0.72, geo.bodyRy * 0.64)
      blob(ctx, geo.headCx - geo.headRx * 0.1, geo.headCy - geo.headRy * 0.55, geo.headRx * 0.92, geo.headRy * 0.5)
    } else {
      blob(ctx, geo.bodyCx, geo.bodyCy - geo.bodyRy * 0.48, geo.bodyRx * 0.96, geo.bodyRy * 0.5)
      blob(ctx, geo.headCx, geo.headCy - geo.headRy * 0.34, geo.headRx * 0.9, geo.headRy * 0.54)
    }
  } else if (pattern === 'speckled') {
    drawSpeckles(ctx, geo, P)
  } else if (pattern === 'masked') {
    if (view === 'side') {
      blob(ctx, geo.headCx + geo.headRx * 0.24, geo.headCy - geo.headRy * 0.02, geo.headRx * 0.62, geo.headRy * 0.52)
      blob(ctx, geo.headCx + geo.headRx * 0.02, geo.headCy + geo.headRy * 0.2, geo.headRx * 0.36, geo.headRy * 0.3)
    } else {
      blob(ctx, geo.headCx, geo.headCy + geo.headRy * 0.02, geo.headRx * 1.02, geo.headRy * 0.42)
      blob(ctx, geo.headCx - geo.headRx * 0.62, geo.headCy + geo.headRy * 0.2, geo.headRx * 0.34, geo.headRy * 0.28)
      blob(ctx, geo.headCx + geo.headRx * 0.62, geo.headCy + geo.headRy * 0.2, geo.headRx * 0.34, geo.headRy * 0.28)
    }
  } else if (pattern === 'patch') {
    if (view === 'side') {
      blob(ctx, geo.bodyCx - geo.bodyRx * 0.56, geo.bodyCy - geo.bodyRy * 0.08, geo.bodyRx * 0.44, geo.bodyRy * 0.66)
      blob(ctx, geo.headCx + geo.headRx * 0.2, geo.headCy - geo.headRy * 0.24, geo.headRx * 0.5, geo.headRy * 0.44)
    } else {
      blob(ctx, geo.headCx - geo.headRx * 0.58, geo.headCy - geo.headRy * 0.3, geo.headRx * 0.42, geo.headRy * 0.42)
      blob(ctx, geo.bodyCx + geo.bodyRx * 0.52, geo.bodyCy + geo.bodyRy * 0.12, geo.bodyRx * 0.42, geo.bodyRy * 0.48)
      blob(ctx, geo.headCx + geo.headRx * 0.62, geo.headCy + geo.headRy * 0.1, geo.headRx * 0.24, geo.headRy * 0.24)
    }
  }

  drawFurTexture(ctx, P, bodyLeft, bodyRight, bodyTop, bodyBottom)
  ctx.restore()
}

function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawSpeckles(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette): void {
  let seed = 987654321
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  const left = Math.min(geo.bodyCx - geo.bodyRx, geo.headCx - geo.headRx)
  const right = Math.max(geo.bodyCx + geo.bodyRx, geo.headCx + geo.headRx)
  const top = Math.min(geo.bodyCy - geo.bodyRy, geo.headCy - geo.headRy)
  const bottom = Math.max(geo.bodyCy + geo.bodyRy, geo.headCy + geo.headRy)
  ctx.fillStyle = withAlpha(P.pattern, 0.85)
  for (let i = 0; i < 34; i += 1) {
    const x = left + rnd() * (right - left)
    const y = top + rnd() * (bottom - top)
    const r = 1.4 + rnd() * 3.4
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * (0.7 + rnd() * 0.5), rnd() * 3.14, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawFurTexture(
  ctx: CanvasRenderingContext2D,
  P: Palette,
  left: number,
  right: number,
  top: number,
  bottom: number
): void {
  let seed = 424242
  const rnd = (): number => {
    seed = (seed * 16807 + 11) & 0x7fffffff
    return seed / 0x7fffffff
  }
  ctx.lineWidth = 0.8
  for (let i = 0; i < 46; i += 1) {
    const x = left + rnd() * (right - left)
    const y = top + rnd() * (bottom - top)
    const len = 2 + rnd() * 5
    ctx.strokeStyle = withAlpha(rnd() > 0.5 ? P.lighter : P.deep, 0.1 + rnd() * 0.08)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + (rnd() - 0.5) * 2, y + len)
    ctx.stroke()
  }
}

function drawFront(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  P: Palette,
  anim: Anim,
  t: number,
  stage: Stage
): void {
  const geo = frontGeometry(appearance, anim, stage)
  const { bodyCx, bodyCy, bodyRx, bodyRy, headCx, headCy, headRx, headRy } = geo

  drawTailFront(ctx, geo, P)
  fillGradient(ctx, geo, P, false)

  drawEar(ctx, headCx - headRx * 0.72, headCy - headRy * 0.66, headRx * 0.34, headRy * 0.42, P, -0.18 + anim.earTwitch, false)
  drawEar(ctx, headCx + headRx * 0.72, headCy - headRy * 0.66, headRx * 0.34, headRy * 0.42, P, 0.18 - anim.earTwitch, true)

  fillGradient(ctx, geo, P, true)
  clipPattern(ctx, geo, P, appearance.pattern, 'front')

  drawBelly(ctx, bodyCx, bodyCy + bodyRy * 0.3, bodyRx * 0.62, bodyRy * 0.56, P)
  drawChest(ctx, headCx, headCy + headRy * 0.64, headRx * 0.5, headRy * 0.42, P)

  drawFeetFront(ctx, geo, P)
  outlineShapes(ctx, geo, P, true)

  const cheekRx = headRx * (0.4 + anim.cheekPuff * 0.1)
  const cheekRy = headRy * (0.36 + anim.cheekPuff * 0.08)
  const cheekY = headCy + headRy * 0.18
  drawCheek(ctx, headCx - headRx * 0.58, cheekY, cheekRx, cheekRy, P)
  drawCheek(ctx, headCx + headRx * 0.58, cheekY, cheekRx, cheekRy, P)

  drawMuzzle(ctx, headCx, headCy + headRy * 0.42, headRx * 0.36, headRy * 0.3, P)

  ctx.save()
  ctx.translate(headCx, headCy)
  ctx.rotate(anim.headTilt)
  ctx.translate(-headCx, -headCy)
  drawEye(ctx, headCx - headRx * 0.36, headCy - headRy * 0.06, headRx * 0.17, headRy * 0.22, anim.eye, P, stage)
  drawEye(ctx, headCx + headRx * 0.36, headCy - headRy * 0.06, headRx * 0.17, headRy * 0.22, anim.eye, P, stage)
  drawNose(ctx, headCx, headCy + headRy * 0.3, headRx * 0.11, P)
  drawMouth(ctx, headCx, headCy + headRy * 0.52, headRx, anim.mouth, anim.cheekPuff, P, t)
  drawWhiskers(ctx, headCx, headCy + headRy * 0.36, headRx, P, t)
  ctx.restore()

  drawBlush(ctx, headCx, headCy, headRx, headRy, anim.blush)

  const chestY = bodyCy - bodyRy * 0.12
  const mouthY = headCy + headRy * 0.62
  const pawY = chestY + (mouthY - chestY) * anim.pawsUp
  drawPaw(ctx, headCx - headRx * 0.26, pawY, headRx * 0.16, P, anim.pawsUp)
  drawPaw(ctx, headCx + headRx * 0.26, pawY, headRx * 0.16, P, anim.pawsUp)

  if (anim.food) drawSeedFood(ctx, headCx, pawY - headRy * 0.06, t)
  drawAccessory(ctx, appearance, headCx, headCy, headRx, headRy, P)
}

function drawSide(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  P: Palette,
  anim: Anim,
  t: number,
  facing: Facing,
  stage: Stage
): void {
  ctx.save()
  if (facing === 'left') {
    ctx.translate(VIEW, 0)
    ctx.scale(-1, 1)
  }

  const geo = sideGeometry(appearance, anim, stage)
  const { bodyCx, bodyCy, bodyRx, bodyRy, headCx, headCy, headRx, headRy } = geo

  drawTailSide(ctx, bodyCx - bodyRx, bodyCy - bodyRy * 0.08, P, anim.tailPhase)
  drawLegs(ctx, geo, P, anim, false)
  fillGradient(ctx, geo, P, false)

  drawEar(ctx, headCx - headRx * 0.45, headCy - headRy * 0.62, headRx * 0.26, headRy * 0.36, P, -0.32 + anim.earTwitch, false)
  drawEar(ctx, headCx + headRx * 0.02, headCy - headRy * 0.8, headRx * 0.32, headRy * 0.42, P, 0.06 - anim.earTwitch, true)

  fillGradient(ctx, geo, P, true)
  clipPattern(ctx, geo, P, appearance.pattern, 'side')

  drawBelly(ctx, bodyCx - bodyRx * 0.08, bodyCy + bodyRy * 0.36, bodyRx * 0.58, bodyRy * 0.46, P)
  drawLegs(ctx, geo, P, anim, true)
  outlineShapes(ctx, geo, P, true)

  const cheekX = headCx + headRx * 0.5
  const cheekY = headCy + headRy * 0.34
  drawCheek(ctx, cheekX, cheekY, headRx * (0.36 + anim.cheekPuff * 0.12), headRy * (0.34 + anim.cheekPuff * 0.1), P)
  drawMuzzle(ctx, headCx + headRx * 0.72, headCy + headRy * 0.24, headRx * 0.34, headRy * 0.28, P)

  const eyeX = headCx + headRx * 0.3
  const eyeY = headCy - headRy * 0.04
  drawEye(ctx, eyeX, eyeY, headRx * 0.15, headRy * 0.2, anim.eye, P, stage)
  drawNose(ctx, headCx + headRx * 0.92, headCy + headRy * 0.16, headRx * 0.1, P)
  drawMouth(ctx, headCx + headRx * 0.78, headCy + headRy * 0.44, headRx, anim.mouth, anim.cheekPuff, P, t)
  drawWhiskers(ctx, headCx + headRx * 0.82, headCy + headRy * 0.28, headRx, P, t)

  drawBlush(ctx, headCx + headRx * 0.1, headCy, headRx, headRy, anim.blush)

  if (anim.pawsUp > 0.2) {
    const pawX = headCx + headRx * 0.5
    const pawY = headCy + headRy * (0.7 - anim.pawsUp * 0.18)
    drawPaw(ctx, pawX, pawY, headRx * 0.18, P, anim.pawsUp)
    if (anim.food) drawSeedFood(ctx, pawX + headRx * 0.12, pawY - headRy * 0.1, t)
  }
  if (anim.frontReach > 0) {
    drawReachingPaws(ctx, geo, P, anim.frontReach)
  }
  if (anim.sleeping) {
    drawSleepTailWrap(ctx, geo, P)
  }

  drawAccessory(ctx, appearance, headCx, headCy, headRx, headRy, P)
  ctx.restore()
}

function drawBack(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  P: Palette,
  anim: Anim,
  t: number,
  stage: Stage
): void {
  const geo = frontGeometry(appearance, anim, stage)
  const { bodyCx, bodyCy, bodyRy, headCx, headCy, headRx, headRy } = geo

  drawTailFront(ctx, geo, P)
  fillGradient(ctx, geo, P, false)
  drawEar(ctx, headCx - headRx * 0.72, headCy - headRy * 0.66, headRx * 0.34, headRy * 0.42, P, -0.18 + anim.earTwitch, false)
  drawEar(ctx, headCx + headRx * 0.72, headCy - headRy * 0.66, headRx * 0.34, headRy * 0.42, P, 0.18 - anim.earTwitch, true)
  fillGradient(ctx, geo, P, true)
  clipPattern(ctx, geo, P, appearance.pattern === 'masked' ? 'saddle' : appearance.pattern, 'back')
  drawBackFur(ctx, geo, P, t)
  outlineShapes(ctx, geo, P, true)
  drawFeetFront(ctx, geo, P)
  drawTailBack(ctx, bodyCx, bodyCy + bodyRy * 0.7, P, anim.tailPhase)
  drawAccessory(ctx, appearance, headCx, headCy, headRx, headRy, P)
}

function drawBelly(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, P: Palette): void {
  const g = ctx.createRadialGradient(cx - rx * 0.2, cy - ry * 0.25, 2, cx, cy, Math.max(rx, ry))
  g.addColorStop(0, P.cream)
  g.addColorStop(0.7, P.belly)
  g.addColorStop(1, withAlpha(P.belly, 0.85))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawChest(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, P: Palette): void {
  ctx.fillStyle = withAlpha(P.cream, 0.92)
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawCheek(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, P: Palette): void {
  const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, 1, cx, cy, Math.max(rx, ry))
  g.addColorStop(0, P.light)
  g.addColorStop(0.7, P.base)
  g.addColorStop(1, P.shade)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawMuzzle(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, P: Palette): void {
  const g = ctx.createRadialGradient(cx, cy - ry * 0.4, 1, cx, cy, Math.max(rx, ry))
  g.addColorStop(0, P.cream)
  g.addColorStop(1, withAlpha(P.belly, 0.92))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawEar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  P: Palette,
  tilt: number,
  near: boolean
): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  const outer = ctx.createRadialGradient(0, -ry * 0.2, 1, 0, 0, Math.max(rx, ry))
  outer.addColorStop(0, near ? P.light : P.shade)
  outer.addColorStop(1, near ? P.shade : P.deep)
  ctx.fillStyle = outer
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = withAlpha(P.outline, 0.5)
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = withAlpha(P.innerEar, 0.9)
  ctx.beginPath()
  ctx.ellipse(0, ry * 0.08, rx * 0.56, ry * 0.58, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = withAlpha('#fff1f2', 0.3)
  ctx.beginPath()
  ctx.ellipse(-rx * 0.16, -ry * 0.12, rx * 0.2, ry * 0.24, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  mode: EyeMode,
  P: Palette,
  stage: Stage
): void {
  const size = stage === 'baby' ? 1.16 : 1
  ctx.save()
  ctx.strokeStyle = withAlpha(P.outline, 0.9)
  ctx.lineWidth = Math.max(1.2, rx * 0.22)

  if (mode === 'open' || mode === 'wide') {
    const scale = mode === 'wide' ? 1.16 : size
    const g = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.3, rx * 0.1, cx, cy, Math.max(rx, ry) * scale)
    g.addColorStop(0, '#6b4a36')
    g.addColorStop(0.4, P.eye)
    g.addColorStop(1, '#120a06')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx * scale, ry * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = withAlpha(P.outline, 0.75)
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.beginPath()
    ctx.ellipse(cx - rx * 0.34, cy - ry * 0.42, rx * 0.34, ry * 0.32, -0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,240,220,0.4)'
    ctx.beginPath()
    ctx.ellipse(cx + rx * 0.26, cy + ry * 0.36, rx * 0.16, ry * 0.14, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (mode === 'happy') {
    ctx.strokeStyle = P.eye
    ctx.lineWidth = Math.max(1.4, rx * 0.34)
    ctx.beginPath()
    ctx.moveTo(cx - rx, cy + ry * 0.18)
    ctx.quadraticCurveTo(cx, cy - ry * 0.75, cx + rx, cy + ry * 0.18)
    ctx.stroke()
  } else if (mode === 'sad') {
    ctx.fillStyle = P.eye
    ctx.beginPath()
    ctx.ellipse(cx, cy + ry * 0.22, rx * 0.86, ry * 0.62, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = withAlpha(P.outline, 0.55)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(cx - rx, cy - ry * 0.2)
    ctx.lineTo(cx + rx, cy - ry * 0.58)
    ctx.stroke()
  } else if (mode === 'sleep') {
    ctx.strokeStyle = withAlpha(P.outline, 0.8)
    ctx.lineWidth = Math.max(1.2, rx * 0.28)
    ctx.beginPath()
    ctx.moveTo(cx - rx, cy)
    ctx.quadraticCurveTo(cx, cy + ry * 0.5, cx + rx, cy)
    ctx.stroke()
  } else {
    ctx.strokeStyle = P.eye
    ctx.lineWidth = Math.max(1.4, rx * 0.3)
    ctx.beginPath()
    ctx.moveTo(cx - rx, cy + ry * 0.08)
    ctx.quadraticCurveTo(cx, cy + ry * 0.22, cx + rx, cy + ry * 0.08)
    ctx.stroke()
  }
  ctx.restore()
}

function drawNose(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, P: Palette): void {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0.5, cx, cy, r * 1.3)
  g.addColorStop(0, lighten(P.nose, 0.35))
  g.addColorStop(0.6, P.nose)
  g.addColorStop(1, darken(P.nose, 0.2))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(cx - r * 1.1, cy - r * 0.45)
  ctx.quadraticCurveTo(cx, cy - r * 0.95, cx + r * 1.1, cy - r * 0.45)
  ctx.quadraticCurveTo(cx + r * 0.8, cy + r * 0.85, cx, cy + r * 0.95)
  ctx.quadraticCurveTo(cx - r * 0.8, cy + r * 0.85, cx - r * 1.1, cy - r * 0.45)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.beginPath()
  ctx.ellipse(cx - r * 0.25, cy - r * 0.3, r * 0.26, r * 0.18, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawMouth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headRx: number,
  mode: MouthMode,
  cheekPuff: number,
  P: Palette,
  t: number
): void {
  ctx.strokeStyle = withAlpha(P.outline, 0.82)
  ctx.lineWidth = 1.2
  const w = headRx * 0.13

  if (mode === 'open') {
    ctx.fillStyle = '#5d2f34'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 1, w * 1.2, w * 1.7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8899c'
    ctx.beginPath()
    ctx.ellipse(cx, cy + w * 0.9, w * 0.8, w * 0.6, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (mode === 'chew') {
    const open = 0.5 + Math.abs(Math.sin(t * 9)) * 0.8
    ctx.fillStyle = '#5d2f34'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 1, w * 0.9, w * open, 0, 0, Math.PI * 2)
    ctx.fill()
    if (cheekPuff > 0.4) {
      ctx.fillStyle = withAlpha(P.nose, 0.5)
      ctx.beginPath()
      ctx.ellipse(cx, cy + w * 0.4, w * 0.5, w * 0.28, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (mode === 'smile') {
    ctx.beginPath()
    ctx.moveTo(cx - w, cy)
    ctx.quadraticCurveTo(cx, cy + w * 1.1, cx + w, cy)
    ctx.stroke()
  } else if (mode === 'talk') {
    const open = 0.35 + Math.abs(Math.sin(t * 6)) * 0.3
    ctx.fillStyle = '#5d2f34'
    ctx.beginPath()
    ctx.ellipse(cx, cy + 0.5, w * 0.7, w * open, 0, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.moveTo(cx - w, cy)
    ctx.quadraticCurveTo(cx - w * 0.5, cy + w * 0.7, cx, cy + w * 0.2)
    ctx.quadraticCurveTo(cx + w * 0.5, cy + w * 0.7, cx + w, cy)
    ctx.stroke()
  }
}

function drawWhiskers(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  headRx: number,
  P: Palette,
  t: number
): void {
  const sway = Math.sin(t * 1.8) * 1.2
  ctx.strokeStyle = P.whisker
  ctx.lineWidth = 0.9
  for (let i = 0; i < 3; i += 1) {
    const y = cy + (i - 1) * 3.2
    const reach = headRx * 0.72
    ctx.beginPath()
    ctx.moveTo(cx + 3, y)
    ctx.quadraticCurveTo(cx + reach * 0.55, y - 2 + sway * (i - 1) * 0.3, cx + reach, y - 4 + i * 2.4 + sway)
    ctx.stroke()
  }
}

function drawBlush(
  ctx: CanvasRenderingContext2D,
  headCx: number,
  headCy: number,
  headRx: number,
  headRy: number,
  visible: boolean
): void {
  if (!visible) return
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, headRx * 0.22)
  g.addColorStop(0, 'rgba(240, 120, 150, 0.5)')
  g.addColorStop(1, 'rgba(240, 120, 150, 0)')
  ctx.fillStyle = g
  for (const sign of [-1, 1]) {
    ctx.save()
    ctx.translate(headCx + sign * headRx * 0.62, headCy + headRy * 0.24)
    ctx.beginPath()
    ctx.ellipse(0, 0, headRx * 0.2, headRy * 0.13, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

function drawPaw(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  P: Palette,
  lift: number
): void {
  ctx.fillStyle = P.belly
  ctx.strokeStyle = withAlpha(P.outline, 0.45)
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.ellipse(cx, cy, r, r * 0.82, lift * 0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = withAlpha(P.shade, 0.7)
  ctx.lineWidth = 0.8
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath()
    ctx.moveTo(cx + i * r * 0.42, cy + r * 0.1)
    ctx.lineTo(cx + i * r * 0.42, cy + r * 0.62)
    ctx.stroke()
  }
}

function drawFeetFront(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette): void {
  const y = GROUND + 3
  for (const sign of [-1, 1]) {
    const x = geo.bodyCx + sign * geo.bodyRx * 0.44
    ctx.fillStyle = P.belly
    ctx.strokeStyle = withAlpha(P.outline, 0.4)
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.ellipse(x, y, geo.bodyRx * 0.15, geo.bodyRy * 0.09, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = withAlpha(P.shade, 0.65)
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath()
      ctx.moveTo(x + i * 3.1, y + 1)
      ctx.lineTo(x + i * 3.1, y + 4)
      ctx.stroke()
    }
  }
}

function drawLegs(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette, anim: Anim, near: boolean): void {
  if (anim.sleeping) return
  const baseY = GROUND + 2
  const color = near ? P.belly : P.shade
  const outline = withAlpha(P.outline, near ? 0.35 : 0.2)
  const positions = near
    ? [
        { x: geo.bodyCx + geo.bodyRx * 0.56, phase: 0 },
        { x: geo.bodyCx - geo.bodyRx * 0.5, phase: Math.PI }
      ]
    : [
        { x: geo.bodyCx + geo.bodyRx * 0.44, phase: Math.PI },
        { x: geo.bodyCx - geo.bodyRx * 0.6, phase: 0 }
      ]
  for (const item of positions) {
    const swing = Math.sin(anim.legPhase + item.phase) * (anim.motion ? 7 : 4)
    const lift = Math.max(0, Math.cos(anim.legPhase + item.phase)) * (anim.motion ? 5 : 2)
    ctx.fillStyle = color
    ctx.strokeStyle = outline
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.ellipse(item.x + swing, baseY - lift, 5.4, 3.4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
}

function drawReachingPaws(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette, amount: number): void {
  const x = geo.headCx + geo.headRx * (0.7 + amount * 0.6)
  const y = GROUND + 3
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = P.belly
    ctx.strokeStyle = withAlpha(P.outline, 0.35)
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.ellipse(x + i * 7, y - i * 1, 5, 3.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
}

function drawTailFront(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette): void {
  ctx.fillStyle = P.shade
  ctx.strokeStyle = withAlpha(P.outline, 0.4)
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.ellipse(geo.bodyCx + geo.bodyRx * 0.92, geo.bodyCy + geo.bodyRy * 0.46, 5, 3.4, -0.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
}

function drawTailSide(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  P: Palette,
  phase: number
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(phase * 0.35 - 0.3)
  ctx.fillStyle = P.shade
  ctx.strokeStyle = withAlpha(P.outline, 0.4)
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.ellipse(-2, 0, 5.4, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawTailBack(ctx: CanvasRenderingContext2D, cx: number, cy: number, P: Palette, phase: number): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(phase * 0.2)
  ctx.fillStyle = P.shade
  ctx.beginPath()
  ctx.ellipse(0, 0, 4.6, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawSleepTailWrap(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette): void {
  ctx.strokeStyle = withAlpha(P.shade, 0.9)
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(geo.bodyCx - geo.bodyRx * 0.7, geo.bodyCy + geo.bodyRy * 0.5)
  ctx.quadraticCurveTo(
    geo.bodyCx - geo.bodyRx * 0.2,
    geo.bodyCy + geo.bodyRy * 1.15,
    geo.headCx + geo.headRx * 0.25,
    geo.headCy + geo.headRy * 0.85
  )
  ctx.stroke()
  ctx.strokeStyle = withAlpha(P.outline, 0.25)
  ctx.lineWidth = 1
  ctx.stroke()
}

function drawBackFur(ctx: CanvasRenderingContext2D, geo: Geo, P: Palette, t: number): void {
  ctx.strokeStyle = withAlpha(P.shade, 0.35)
  ctx.lineWidth = 1
  for (let i = -3; i <= 3; i += 1) {
    const x = geo.bodyCx + i * geo.bodyRx * 0.18
    ctx.beginPath()
    ctx.moveTo(x, geo.bodyCy - geo.bodyRy * 0.2 + Math.sin(t * 1.5 + i) * 1.2)
    ctx.quadraticCurveTo(x, geo.bodyCy + geo.bodyRy * 0.3, x + 1.5, geo.bodyCy + geo.bodyRy * 0.62)
    ctx.stroke()
  }
}

function drawSeedFood(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number): void {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(Math.sin(t * 4) * 0.12)
  ctx.fillStyle = '#4a2f1b'
  ctx.beginPath()
  ctx.ellipse(0, 0, 4.4, 6.6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#e7c98f'
  ctx.beginPath()
  ctx.ellipse(0, 0, 1.5, 5.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#8a5f34'
  ctx.beginPath()
  ctx.ellipse(0, -4.6, 3.6, 1.6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  headCx: number,
  headCy: number,
  headRx: number,
  headRy: number,
  P: Palette
): void {
  if (appearance.accessory === 'none') return
  const x = headCx + headRx * 0.66
  const y = headCy - headRy * 0.88

  if (appearance.accessory === 'bow') {
    const g = ctx.createLinearGradient(x - 10, y - 5, x + 10, y + 5)
    g.addColorStop(0, '#ff9eb2')
    g.addColorStop(1, '#c73d5f')
    ctx.fillStyle = g
    ctx.strokeStyle = '#7d2138'
    ctx.lineWidth = 0.8
    for (const sign of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(x + sign * 6, y, 6, 4.2, sign * 0.35, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.fillStyle = '#ffd9e2'
    ctx.beginPath()
    ctx.arc(x, y, 2, 0, Math.PI * 2)
    ctx.fill()
  } else if (appearance.accessory === 'leaf') {
    ctx.fillStyle = '#4f9e66'
    ctx.strokeStyle = '#28643c'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.ellipse(x, y, 5.4, 3.4, -0.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#7cc98d'
    ctx.beginPath()
    ctx.moveTo(x - 4, y + 1)
    ctx.lineTo(x + 4, y - 1)
    ctx.stroke()
  } else if (appearance.accessory === 'scarf') {
    const scarfY = headCy + headRy * 0.74
    const g = ctx.createLinearGradient(0, scarfY, 0, scarfY + 8)
    g.addColorStop(0, '#e2728a')
    g.addColorStop(1, '#a83a52')
    ctx.fillStyle = g
    ctx.strokeStyle = '#6f2234'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.ellipse(headCx, scarfY, headRx * 0.82, 4.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#c14e68'
    ctx.beginPath()
    ctx.ellipse(headCx + headRx * 0.6, scarfY + 6, 4.2, 6, 0.15, 0, Math.PI * 2)
    ctx.fill()
  }
  void P
}

function drawZzz(ctx: CanvasRenderingContext2D, t: number, view: ViewAngle, facing: Facing): void {
  const baseX = view === 'front' ? 150 : facing === 'right' ? 170 : VIEW - 170
  const baseY = 82
  ctx.save()
  ctx.font = '600 13px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  for (let i = 0; i < 3; i += 1) {
    const phase = (t * 0.35 + i * 0.33) % 1
    ctx.fillStyle = withAlpha('#b9a4ff', 0.65 * (1 - phase))
    ctx.font = `${10 + i * 2}px "Segoe UI", sans-serif`
    ctx.fillText('Z', baseX + phase * 16 + i * 2, baseY - phase * 26 - i * 6)
  }
  ctx.restore()
}

function drawSparkles(ctx: CanvasRenderingContext2D, t: number): void {
  const spots: Array<[number, number, number]> = [
    [58, 96, 0],
    [186, 78, 1.4],
    [196, 132, 2.6]
  ]
  for (const [x, y, offset] of spots) {
    const pulse = 0.55 + Math.sin(t * 4 + offset) * 0.45
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(t * 1.5 + offset)
    ctx.fillStyle = withAlpha('#ffe6a3', pulse)
    ctx.beginPath()
    ctx.moveTo(0, -6)
    ctx.quadraticCurveTo(1.2, -1.2, 6, 0)
    ctx.quadraticCurveTo(1.2, 1.2, 0, 6)
    ctx.quadraticCurveTo(-1.2, 1.2, -6, 0)
    ctx.quadraticCurveTo(-1.2, -1.2, 0, -6)
    ctx.fill()
    ctx.restore()
  }
}

function drawHearts(ctx: CanvasRenderingContext2D, t: number): void {
  for (let i = 0; i < 2; i += 1) {
    const phase = (t * 0.6 + i * 0.5) % 1
    const x = 78 + i * 84 + Math.sin(t * 2 + i) * 4
    const y = 112 - phase * 42
    const s = 3.4 + i * 1.2
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = withAlpha('#f2708f', 0.75 * (1 - phase))
    ctx.beginPath()
    ctx.moveTo(0, s * 0.7)
    ctx.bezierCurveTo(-s * 1.4, -s * 0.3, -s * 0.6, -s * 1.2, 0, -s * 0.4)
    ctx.bezierCurveTo(s * 0.6, -s * 1.2, s * 1.4, -s * 0.3, 0, s * 0.7)
    ctx.fill()
    ctx.restore()
  }
}

function drawMotionLines(ctx: CanvasRenderingContext2D, t: number, facing: Facing): void {
  const dir = facing === 'right' ? -1 : 1
  const ox = facing === 'right' ? 56 : VIEW - 56
  ctx.strokeStyle = withAlpha('#c8a15a', 0.35)
  ctx.lineWidth = 1.6
  for (let i = 0; i < 3; i += 1) {
    const y = 150 + i * 14 + Math.sin(t * 12 + i) * 2
    const len = 10 + Math.sin(t * 10 + i) * 4
    const x = ox + dir * (i * 4)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + dir * len, y)
    ctx.stroke()
  }
}

function drawWheelBack(ctx: CanvasRenderingContext2D, bob: number, phase: number): void {
  const cx = 120
  const cy = 146 - bob
  const r = 84
  ctx.save()
  ctx.strokeStyle = '#9b7a55'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.55, cy + r * 0.72)
  ctx.lineTo(cx - r * 0.72, GROUND + 10)
  ctx.moveTo(cx + r * 0.55, cy + r * 0.72)
  ctx.lineTo(cx + r * 0.72, GROUND + 10)
  ctx.stroke()
  ctx.strokeStyle = '#c79a63'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.86, GROUND + 10)
  ctx.lineTo(cx + r * 0.86, GROUND + 10)
  ctx.stroke()

  ctx.strokeStyle = '#b07c45'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#e0b47f'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, r - 5, 0, Math.PI * 2)
  ctx.stroke()

  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(phase)
  ctx.strokeStyle = 'rgba(150, 108, 62, 0.85)'
  ctx.lineWidth = 2.4
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10)
    ctx.lineTo(Math.cos(angle) * (r - 7), Math.sin(angle) * (r - 7))
    ctx.stroke()
  }
  ctx.fillStyle = '#8a5a33'
  ctx.beginPath()
  ctx.arc(0, 0, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.restore()
}

function drawWheelFront(ctx: CanvasRenderingContext2D, bob: number, phase: number): void {
  const cx = 120
  const cy = 146 - bob
  const r = 84
  ctx.save()
  ctx.strokeStyle = 'rgba(206, 167, 116, 0.72)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(cx, cy, r - 2, Math.PI * 0.12, Math.PI * 0.88)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 226, 183, 0.35)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(cx, cy, r - 6, Math.PI * 0.16, Math.PI * 0.84)
  ctx.stroke()
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(phase)
  ctx.strokeStyle = 'rgba(180, 128, 72, 0.35)'
  ctx.lineWidth = 2
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2
    if (Math.sin(angle) > -0.2) continue
    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10)
    ctx.lineTo(Math.cos(angle) * (r - 7), Math.sin(angle) * (r - 7))
    ctx.stroke()
  }
  ctx.restore()
  ctx.restore()
}
