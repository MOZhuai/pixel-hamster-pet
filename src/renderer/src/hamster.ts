import { hexToRgb } from '../../shared/color'
import type { Appearance, Facing, PoseState, Stage, ViewAngle } from '../../shared/types'
import { PIXEL_ASSET_URLS, type PixelClipId } from './pixel-assets'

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

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface SpriteAsset {
  key: string
  image: HTMLImageElement
  bbox: Rect
  view: ViewAngle
}

interface ClipAsset {
  frames: SpriteAsset[]
  union: Rect
}

let ready = false
let character: Record<'front' | 'side' | 'back' | 'face', SpriteAsset> | null = null
let clips: Record<PixelClipId, ClipAsset> | null = null
let props: Record<string, SpriteAsset> | null = null

const spriteDataCache = new Map<string, { classification: Uint8Array; mask: HTMLCanvasElement }>()
const processedCache = new Map<string, HTMLCanvasElement>()
let appearanceCacheKey = ''

export async function initPixelAssets(): Promise<void> {
  if (ready) return
  const loadImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error(`Failed to load ${url}`))
      image.src = url
    })

  const loadSprite = async (key: string, url: string, view: ViewAngle): Promise<SpriteAsset> => {
    const image = await loadImage(url)
    return { key, image, bbox: computeAlphaBBox(image), view }
  }

  const [front, side, back, face] = await Promise.all([
    loadSprite('character/front', PIXEL_ASSET_URLS.character.front, 'front'),
    loadSprite('character/side', PIXEL_ASSET_URLS.character.side, 'side'),
    loadSprite('character/back', PIXEL_ASSET_URLS.character.back, 'back'),
    loadSprite('character/face', PIXEL_ASSET_URLS.character.face, 'front')
  ])
  character = { front, side, back, face }

  const clipEntries = await Promise.all(
    (Object.keys(PIXEL_ASSET_URLS.clips) as PixelClipId[]).map(async (clipId) => {
      const urls = PIXEL_ASSET_URLS.clips[clipId]
      const view: ViewAngle = clipId === 'idle' ? 'front' : 'side'
      const frames = await Promise.all(
        urls.map((url, index) => loadSprite(`clip/${clipId}/${index}`, url, view))
      )
      return [clipId, { frames, union: unionRect(frames.map((item) => item.bbox)) }] as const
    })
  )
  clips = Object.fromEntries(clipEntries) as Record<PixelClipId, ClipAsset>

  const propEntries = await Promise.all(
    Object.entries(PIXEL_ASSET_URLS.props).map(async ([name, url]) => {
      const sprite = await loadSprite(`prop/${name}`, url, 'front')
      return [name, sprite] as const
    })
  )
  props = Object.fromEntries(propEntries)

  ready = true
}

export function isPixelAssetsReady(): boolean {
  return ready
}

export function getPropSprite(name: string): SpriteAsset | null {
  return props?.[name] ?? null
}

function computeAlphaBBox(image: HTMLImageElement): Rect {
  const width = image.naturalWidth
  const height = image.naturalHeight
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return { x: 0, y: 0, w: width, h: height }
  ctx.drawImage(image, 0, 0)
  const data = ctx.getImageData(0, 0, width, height).data
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w: width, h: height }
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

function unionRect(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x))
  const y = Math.min(...rects.map((r) => r.y))
  const right = Math.max(...rects.map((r) => r.x + r.w))
  const bottom = Math.max(...rects.map((r) => r.y + r.h))
  return { x, y, w: right - x, h: bottom - y }
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
  }
  return [h, s, l]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = ((h % 360) + 360) % 360 / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r = 0
  let g = 0
  let b = 0
  if (hp < 1) {
    r = c
    g = x
  } else if (hp < 2) {
    r = x
    g = c
  } else if (hp < 3) {
    g = c
    b = x
  } else if (hp < 4) {
    g = x
    b = c
  } else if (hp < 5) {
    r = x
    b = c
  } else {
    r = c
    b = x
  }
  const m = l - c / 2
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]
}

function appearanceKey(appearance: Appearance): string {
  return `${appearance.furColor}|${appearance.accentColor}|${appearance.pattern}|${appearance.patternColor}`
}

function getSpriteData(sprite: SpriteAsset): { classification: Uint8Array; mask: HTMLCanvasElement } {
  const cached = spriteDataCache.get(sprite.key)
  if (cached) return cached
  const width = sprite.image.naturalWidth
  const height = sprite.image.naturalHeight
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('2d context unavailable')
  ctx.drawImage(sprite.image, 0, 0)
  const source = ctx.getImageData(0, 0, width, height)
  const pixels = source.data
  const classification = new Uint8Array(width * height)

  const mask = document.createElement('canvas')
  mask.width = width
  mask.height = height
  const maskCtx = mask.getContext('2d')
  if (!maskCtx) throw new Error('2d context unavailable')
  const maskImage = maskCtx.createImageData(width, height)
  const maskPixels = maskImage.data

  for (let i = 0; i < classification.length; i += 1) {
    const offset = i * 4
    if (pixels[offset + 3] === 0) continue
    const [h, s, l] = rgbToHsl(pixels[offset], pixels[offset + 1], pixels[offset + 2])
    const isFur = s > 0.3 && l > 0.2 && l < 0.95 && h >= 15 && h <= 68
    const isAccent = s > 0.18 && l > 0.28 && (h >= 295 || h <= 16)
    if (isFur) {
      classification[i] = 1
      maskPixels[offset] = 255
      maskPixels[offset + 1] = 255
      maskPixels[offset + 2] = 255
      maskPixels[offset + 3] = 255
    } else if (isAccent) {
      classification[i] = 2
    }
  }
  maskCtx.putImageData(maskImage, 0, 0)
  const result = { classification, mask }
  spriteDataCache.set(sprite.key, result)
  return result
}

function getProcessedSprite(sprite: SpriteAsset, appearance: Appearance): HTMLCanvasElement {
  const key = `${appearanceCacheKey}|${sprite.key}`
  const cached = processedCache.get(key)
  if (cached) return cached
  const { classification, mask } = getSpriteData(sprite)
  const width = sprite.image.naturalWidth
  const height = sprite.image.naturalHeight
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('2d context unavailable')
  ctx.drawImage(sprite.image, 0, 0)
  const image = ctx.getImageData(0, 0, width, height)
  const pixels = image.data
  const fur = hexToRgb(appearance.furColor)
  const accent = hexToRgb(appearance.accentColor)
  const furHsl = rgbToHsl(fur.r, fur.g, fur.b)
  const accentHsl = rgbToHsl(accent.r, accent.g, accent.b)

  for (let i = 0; i < classification.length; i += 1) {
    const kind = classification[i]
    if (kind === 0) continue
    const offset = i * 4
    const [, s, l] = rgbToHsl(pixels[offset], pixels[offset + 1], pixels[offset + 2])
    const target = kind === 1 ? furHsl : accentHsl
    const [r, g, b] = hslToRgb(target[0], target[1] * (0.75 + s * 0.25), l)
    pixels[offset] = r
    pixels[offset + 1] = g
    pixels[offset + 2] = b
  }
  ctx.putImageData(image, 0, 0)

  if (appearance.pattern !== 'none') {
    const pattern = document.createElement('canvas')
    pattern.width = width
    pattern.height = height
    const pctx = pattern.getContext('2d')
    if (pctx) {
      drawPattern(pctx, sprite, appearance)
      pctx.globalCompositeOperation = 'destination-in'
      pctx.drawImage(mask, 0, 0)
      ctx.globalAlpha = 0.88
      ctx.drawImage(pattern, 0, 0)
      ctx.globalAlpha = 1
    }
  }
  processedCache.set(key, canvas)
  return canvas
}

function drawPattern(ctx: CanvasRenderingContext2D, sprite: SpriteAsset, appearance: Appearance): void {
  const b = sprite.bbox
  ctx.fillStyle = appearance.patternColor
  const side = sprite.view === 'side'

  if (appearance.pattern === 'banded') {
    if (side) {
      ctx.fillRect(b.x + b.w * 0.22, b.y + b.h * 0.16, b.w * 0.1, b.h * 0.62)
      ctx.fillRect(b.x + b.w * 0.52, b.y + b.h * 0.16, b.w * 0.1, b.h * 0.62)
      ctx.fillRect(b.x + b.w * 0.68, b.y + b.h * 0.1, b.w * 0.08, b.h * 0.22)
    } else {
      ctx.fillRect(b.x + b.w * 0.46, b.y, b.w * 0.08, b.h * 0.42)
      ctx.fillRect(b.x, b.y + b.h * 0.45, b.w, b.h * 0.08)
      ctx.fillRect(b.x, b.y + b.h * 0.62, b.w, b.h * 0.07)
    }
  } else if (appearance.pattern === 'saddle') {
    ctx.beginPath()
    ctx.ellipse(b.x + b.w * 0.5, b.y + b.h * 0.34, b.w * 0.38, b.h * 0.22, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (appearance.pattern === 'speckled') {
    let seed = 1234567
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      return seed / 0x7fffffff
    }
    for (let i = 0; i < 34; i += 1) {
      const x = b.x + rnd() * b.w
      const y = b.y + rnd() * b.h
      const size = 2 + rnd() * 4
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(size), Math.round(size))
    }
  } else if (appearance.pattern === 'masked') {
    if (side) {
      ctx.beginPath()
      ctx.ellipse(b.x + b.w * 0.72, b.y + b.h * 0.2, b.w * 0.18, b.h * 0.14, 0, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillRect(b.x + b.w * 0.18, b.y + b.h * 0.12, b.w * 0.64, b.h * 0.12)
    }
  } else if (appearance.pattern === 'patch') {
    ctx.beginPath()
    ctx.ellipse(b.x + b.w * 0.3, b.y + b.h * 0.28, b.w * 0.16, b.h * 0.14, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(b.x + b.w * 0.7, b.y + b.h * 0.58, b.w * 0.2, b.h * 0.16, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawRegion(
  ctx: CanvasRenderingContext2D,
  processed: HTMLCanvasElement,
  region: Rect,
  targetW: number,
  targetH: number,
  bottomY: number,
  flip: boolean,
  options: { scaleX?: number; scaleY?: number; dy?: number; rot?: number } = {}
): Rect {
  const scaleX = options.scaleX ?? 1
  const scaleY = options.scaleY ?? 1
  const dy = options.dy ?? 0
  const rot = options.rot ?? 0
  const scale = Math.min(targetW / region.w, targetH / region.h)
  const w = region.w * scale * scaleX
  const h = region.h * scale * scaleY
  const cx = 120
  const x = cx - w / 2
  const y = bottomY - h + dy

  ctx.save()
  if (rot !== 0) {
    ctx.translate(cx, bottomY)
    ctx.rotate(rot)
    ctx.translate(-cx, -bottomY)
  }
  if (flip) {
    ctx.translate(cx, 0)
    ctx.scale(-1, 1)
    ctx.translate(-cx, 0)
  }
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(
    processed,
    region.x,
    region.y,
    region.w,
    region.h,
    Math.round(x),
    Math.round(y),
    Math.round(w),
    Math.round(h)
  )
  ctx.restore()
  return { x, y, w, h }
}

function drawShadow(ctx: CanvasRenderingContext2D, width: number): void {
  ctx.save()
  ctx.fillStyle = 'rgba(24, 16, 8, 0.26)'
  ctx.beginPath()
  ctx.ellipse(120, GROUND + 6, width, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  sprite: SpriteAsset,
  targetW: number,
  targetH: number,
  centerX: number,
  bottomY: number
): void {
  const scale = Math.min(targetW / sprite.bbox.w, targetH / sprite.bbox.h)
  const w = sprite.bbox.w * scale
  const h = sprite.bbox.h * scale
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(
    sprite.image,
    sprite.bbox.x,
    sprite.bbox.y,
    sprite.bbox.w,
    sprite.bbox.h,
    Math.round(centerX - w / 2),
    Math.round(bottomY - h),
    Math.round(w),
    Math.round(h)
  )
  ctx.restore()
}

function viewForPose(pose: PoseState): ViewAngle {
  if (pose === 'walk' || pose === 'run' || pose === 'sniff' || pose === 'dig') return 'side'
  if (pose === 'sleep') return 'front'
  return 'front'
}

function pickFrame<T>(items: T[], timeMs: number, interval: number): T {
  return items[Math.floor(timeMs / interval) % items.length]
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
  ctx.imageSmoothingEnabled = false

  if (!ready || !character || !clips) return

  const key = appearanceKey(appearance)
  if (key !== appearanceCacheKey) {
    appearanceCacheKey = key
    processedCache.clear()
  }

  const stageScale =
    options.stage === 'baby' ? 0.86 : options.stage === 'juvenile' ? 0.94 : options.stage === 'senior' ? 0.98 : 1
  const bodyScaleX = 0.9 + (appearance.bodyRoundness / 100) * 0.2
  const bodyScaleY = 0.96 + (appearance.bodyHeight / 100) * 0.08
  const view = options.view ?? viewForPose(pose)
  const facing = options.facing ?? 'right'
  const flip = facing === 'left' && view === 'side'
  const t = timeMs / 1000
  const baseW = 150 * stageScale * bodyScaleX
  const baseH = 160 * stageScale * bodyScaleY

  drawShadow(ctx, pose === 'sleep' ? 46 : 58)

  let drawnRect: Rect

  const drawClip = (
    clipId: PixelClipId,
    interval: number,
    targetW: number,
    targetH: number,
    bottomY: number,
    flipFrame = false,
    extra: { scaleX?: number; scaleY?: number; dy?: number; rot?: number } = {}
  ): Rect => {
    const clip = clips![clipId]
    const frame = pickFrame(clip.frames, timeMs, interval)
    const processed = getProcessedSprite(frame, appearance)
    return drawRegion(ctx, processed, clip.union, targetW, targetH, bottomY, flipFrame, extra)
  }

  const drawStatic = (
    viewName: 'front' | 'side' | 'back' | 'face',
    targetW: number,
    targetH: number,
    bottomY: number,
    flipStatic = false,
    extra: { scaleX?: number; scaleY?: number; dy?: number; rot?: number } = {}
  ): Rect => {
    const sprite = character![viewName]
    const processed = getProcessedSprite(sprite, appearance)
    return drawRegion(ctx, processed, sprite.bbox, targetW, targetH, bottomY, flipStatic, extra)
  }

  switch (pose) {
    case 'walk': {
      drawnRect = drawClip('walk', 100, 180 * stageScale * bodyScaleX, 130 * stageScale * bodyScaleY, GROUND, flip)
      break
    }
    case 'run': {
      if (options.wheel && props?.['wheel']) {
        drawProp(ctx, props['wheel'], 214, 214, 120, GROUND + 2)
      }
      drawnRect = drawClip('run', 70, 150 * stageScale * bodyScaleX, 126 * stageScale * bodyScaleY, GROUND - 6, flip)
      break
    }
    case 'eat':
    case 'chew': {
      const bob = Math.sin(t * 9) * 1.6
      drawnRect = drawClip('idle', 150, baseW, baseH, GROUND, false, { dy: bob })
      const seed = props?.['seed']
      if (seed) {
        drawProp(ctx, seed, 30, 30, 120, GROUND - 52 + bob)
      }
      break
    }
    case 'groom': {
      const rot = Math.sin(t * 2.2) * 0.05
      drawnRect = drawClip('idle', 220, baseW, baseH, GROUND, false, { rot, dy: Math.sin(t * 2.4) * 1.2 })
      break
    }
    case 'sniff': {
      const dy = 4 + Math.sin(t * 6) * 1.2
      drawnRect = drawClip('walk', 180, 170 * stageScale * bodyScaleX, 126 * stageScale * bodyScaleY, GROUND, flip, { dy })
      break
    }
    case 'stretch': {
      const s = 1 + Math.sin(t * 2) * 0.05
      drawnRect = drawStatic('side', 180 * stageScale * bodyScaleX, 130 * stageScale * bodyScaleY, GROUND, false, {
        scaleX: s,
        scaleY: 2 - s,
        dy: 2
      })
      break
    }
    case 'yawn': {
      const s = 1 + Math.sin(t * 2.4) * 0.03
      const processed = getProcessedSprite(clips['idle'].frames[2], appearance)
      drawnRect = drawRegion(ctx, processed, clips['idle'].union, baseW, baseH, GROUND, false, {
        scaleX: s,
        scaleY: 2 - s,
        dy: -1
      })
      break
    }
    case 'dig': {
      drawnRect = drawClip('walk', 90, 170 * stageScale * bodyScaleX, 126 * stageScale * bodyScaleY, GROUND, flip, { dy: 6 })
      drawShavings(ctx, drawnRect, t)
      break
    }
    case 'sleep': {
      const processed = getProcessedSprite(clips['idle'].frames[2], appearance)
      drawnRect = drawRegion(ctx, processed, clips['idle'].union, baseW * 0.96, baseH * 0.96, GROUND + 3, false, {
        scaleY: 1 + Math.sin(t * 0.9) * 0.015
      })
      drawZzz(ctx, drawnRect.x + drawnRect.w * 0.8, drawnRect.y + 12, t)
      break
    }
    case 'drag': {
      drawnRect = drawStatic('front', baseW, baseH, GROUND, false, {
        rot: Math.sin(t * 4) * 0.05,
        dy: 2,
        scaleY: 1.04
      })
      break
    }
    case 'happy': {
      const hop = -Math.abs(Math.sin(t * 6)) * 10
      drawnRect = drawClip('idle', 110, baseW, baseH, GROUND, false, { dy: hop })
      drawSparkles(ctx, drawnRect, t)
      drawHearts(ctx, drawnRect, t)
      break
    }
    case 'play': {
      const hop = -Math.abs(Math.sin(t * 4.5)) * 6
      drawnRect = drawClip('idle', 130, baseW, baseH, GROUND, false, { dy: hop, rot: Math.sin(t * 5) * 0.03 })
      drawSparkles(ctx, drawnRect, t)
      break
    }
    case 'sad': {
      drawnRect = drawStatic('front', baseW, baseH, GROUND + 3, false, { scaleY: 0.98 })
      break
    }
    case 'idle':
    default: {
      if (view === 'back') {
        drawnRect = drawStatic('back', baseW, baseH, GROUND, false, {
          scaleY: 1 + Math.sin(t * 1.3) * 0.01
        })
      } else if (view === 'side') {
        drawnRect = drawStatic('side', 170 * stageScale * bodyScaleX, 126 * stageScale * bodyScaleY, GROUND, flip, {
          scaleY: 1 + Math.sin(t * 1.3) * 0.01
        })
      } else {
        drawnRect = drawClip('idle', 140, baseW, baseH, GROUND, false)
      }
      break
    }
  }

  drawAccessory(ctx, appearance, drawnRect, view, flip)
  void options.blink
  void options.mood
  void options.wheelPhase
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  appearance: Appearance,
  rect: Rect,
  view: ViewAngle,
  flip: boolean
): void {
  if (appearance.accessory === 'none') return
  const p = Math.max(2, Math.round(rect.w / 46))
  const x = view === 'side' ? rect.x + rect.w * (flip ? 0.28 : 0.72) : rect.x + rect.w * 0.5
  const y = view === 'side' ? rect.y + rect.h * 0.12 : rect.y + rect.h * 0.06

  ctx.save()
  ctx.imageSmoothingEnabled = false
  if (appearance.accessory === 'bow') {
    ctx.fillStyle = '#c73d5f'
    ctx.fillRect(Math.round(x - p * 3), Math.round(y), p * 2, p * 2)
    ctx.fillRect(Math.round(x + p), Math.round(y), p * 2, p * 2)
    ctx.fillStyle = '#ff9eb2'
    ctx.fillRect(Math.round(x - p * 2), Math.round(y + p * 0.4), p, p)
    ctx.fillRect(Math.round(x + p), Math.round(y + p * 0.4), p, p)
    ctx.fillStyle = '#ffd9e2'
    ctx.fillRect(Math.round(x - p * 0.5), Math.round(y + p * 0.4), p, p)
  } else if (appearance.accessory === 'leaf') {
    ctx.fillStyle = '#3f8f5a'
    ctx.fillRect(Math.round(x - p), Math.round(y - p), p * 2, p * 2)
    ctx.fillStyle = '#79c98d'
    ctx.fillRect(Math.round(x - p * 0.5), Math.round(y - p * 0.5), p, p)
  } else if (appearance.accessory === 'scarf') {
    const scarfY = rect.y + rect.h * 0.42
    ctx.fillStyle = '#b8465a'
    ctx.fillRect(Math.round(rect.x + rect.w * 0.22), Math.round(scarfY), Math.round(rect.w * 0.56), p * 2)
    ctx.fillStyle = '#e2728a'
    ctx.fillRect(Math.round(rect.x + rect.w * 0.22), Math.round(scarfY), Math.round(rect.w * 0.56), p)
    ctx.fillStyle = '#b8465a'
    const tailX = flip ? rect.x + rect.w * 0.3 : rect.x + rect.w * 0.66
    ctx.fillRect(Math.round(tailX), Math.round(scarfY + p * 2), p * 3, p * 4)
  }
  ctx.restore()
}

function drawZzz(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  ctx.save()
  ctx.fillStyle = '#cbb8ff'
  const drawZ = (zx: number, zy: number, size: number): void => {
    ctx.fillRect(zx, zy, size, 1)
    ctx.fillRect(zx + size - 1, zy + 1, 1, 1)
    ctx.fillRect(zx, zy + size - 1, size, 1)
  }
  const drift = Math.floor((t * 2) % 3)
  drawZ(Math.round(x), Math.round(y - drift), 3)
  drawZ(Math.round(x + 4), Math.round(y - 5 - drift), 2)
  ctx.restore()
}

function drawSparkles(ctx: CanvasRenderingContext2D, rect: Rect, t: number): void {
  ctx.save()
  ctx.fillStyle = '#ffe9a8'
  const positions = [
    [rect.x - 6, rect.y + rect.h * 0.2],
    [rect.x + rect.w + 4, rect.y + rect.h * 0.1],
    [rect.x + rect.w + 8, rect.y + rect.h * 0.45]
  ]
  positions.forEach(([x, y], index) => {
    if ((index + Math.floor(t * 4)) % 2 === 0) {
      ctx.fillRect(Math.round(x), Math.round(y) - 2, 1, 5)
      ctx.fillRect(Math.round(x) - 2, Math.round(y), 5, 1)
    }
  })
  ctx.restore()
}

function drawHearts(ctx: CanvasRenderingContext2D, rect: Rect, t: number): void {
  ctx.save()
  ctx.fillStyle = '#f2708f'
  const phase = Math.floor((t * 2) % 3)
  const x = Math.round(rect.x + rect.w + 2)
  const y = Math.round(rect.y + rect.h * 0.25 - phase)
  ctx.fillRect(x, y, 1, 1)
  ctx.fillRect(x + 2, y, 1, 1)
  ctx.fillRect(x - 1, y + 1, 5, 1)
  ctx.fillRect(x, y + 2, 3, 1)
  ctx.fillRect(x + 1, y + 3, 1, 1)
  ctx.restore()
}

function drawShavings(ctx: CanvasRenderingContext2D, rect: Rect, t: number): void {
  ctx.save()
  ctx.fillStyle = '#b98a55'
  for (let i = 0; i < 5; i += 1) {
    const x = rect.x + rect.w * 0.2 + ((i * 37 + Math.floor(t * 40)) % Math.round(rect.w * 0.5))
    const y = rect.y + rect.h - ((Math.floor(t * 30) + i * 9) % 24)
    ctx.fillRect(Math.round(x), Math.round(y), 2, 1)
  }
  ctx.restore()
}
