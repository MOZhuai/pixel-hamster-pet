export interface Rgb {
  r: number
  g: number
  b: number
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function hexToRgb(hex: string): Rgb {
  const normalized = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : 'e0a03c'
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16)
  }
}

export function rgbToHex(rgb: Rgb): string {
  const toHex = (value: number): string => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`
}

export function mix(colorA: string, colorB: string, amount: number): string {
  const a = hexToRgb(colorA)
  const b = hexToRgb(colorB)
  const t = clamp(amount, 0, 1)
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t
  })
}

export function lighten(color: string, amount: number): string {
  return mix(color, '#ffffff', amount)
}

export function darken(color: string, amount: number): string {
  return mix(color, '#000000', amount)
}

export function withAlpha(color: string, alpha: number): string {
  const { r, g, b } = hexToRgb(color)
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`
}
