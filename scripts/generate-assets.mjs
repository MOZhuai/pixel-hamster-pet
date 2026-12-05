import { deflateSync } from 'node:zlib'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const GRID = 64
const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const colors = {
  outline: '#2b1d12',
  fur: '#e0a03c',
  furLight: '#f0bf6e',
  furDark: '#c1852c',
  ear: '#f2c6a0',
  cream: '#fff0d2',
  pink: '#e58a9e',
  eye: '#241710',
  white: '#fffaf0'
}

const pixels = new Uint8Array(GRID * GRID * 4)

function parseHex(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ]
}

function put(x, y, hex, alpha = 255) {
  const px = Math.round(x)
  const py = Math.round(y)
  if (px < 0 || py < 0 || px >= GRID || py >= GRID) return
  const index = (py * GRID + px) * 4
  const [r, g, b] = parseHex(hex)
  pixels[index] = r
  pixels[index + 1] = g
  pixels[index + 2] = b
  pixels[index + 3] = alpha
}

function circle(cx, cy, radius, hex) {
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      if (dx * dx + dy * dy <= radius * radius) {
        put(x, y, hex)
      }
    }
  }
}

function ellipse(cx, cy, rx, ry, hex) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
      const dx = (x + 0.5 - cx) / rx
      const dy = (y + 0.5 - cy) / ry
      if (dx * dx + dy * dy <= 1) {
        put(x, y, hex)
      }
    }
  }
}

function rect(x, y, w, h, hex) {
  for (let iy = 0; iy < h; iy += 1) {
    for (let ix = 0; ix < w; ix += 1) {
      put(x + ix, y + iy, hex)
    }
  }
}

function drawArt() {
  circle(17, 14, 9, colors.outline)
  circle(47, 14, 9, colors.outline)
  circle(17, 14, 6.5, colors.fur)
  circle(47, 14, 6.5, colors.fur)
  circle(17, 14, 3.4, colors.ear)
  circle(47, 14, 3.4, colors.ear)

  circle(32, 34, 28, colors.outline)
  circle(32, 34, 25.5, colors.fur)
  circle(32, 30, 22, colors.furLight)

  circle(19, 43, 11, colors.fur)
  circle(45, 43, 11, colors.fur)
  circle(19, 42, 9, colors.furLight)
  circle(45, 42, 9, colors.furLight)

  ellipse(32, 45, 11, 8.5, colors.cream)

  rect(29, 36, 6, 4, colors.pink)
  rect(31, 35, 2, 1, colors.pink)

  rect(23, 30, 4, 4, colors.eye)
  rect(37, 30, 4, 4, colors.eye)
  rect(23, 30, 1, 1, colors.white)
  rect(37, 30, 1, 1, colors.white)

  rect(31, 41, 2, 1, colors.outline)
  rect(29, 43, 1, 1, colors.outline)
  rect(34, 43, 1, 1, colors.outline)

  rect(11, 40, 5, 1, colors.furDark)
  rect(12, 43, 4, 1, colors.furDark)
  rect(48, 40, 5, 1, colors.furDark)
  rect(48, 43, 4, 1, colors.furDark)

  circle(19, 36, 1.6, colors.ear)
  circle(45, 36, 1.6, colors.ear)
}

function colorAt(index) {
  const offset = index * 4
  return [pixels[offset], pixels[offset + 1], pixels[offset + 2], pixels[offset + 3]]
}

function render(size) {
  const output = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const gx = Math.min(GRID - 1, Math.floor(((x + 0.5) * GRID) / size))
      const gy = Math.min(GRID - 1, Math.floor(((y + 0.5) * GRID) / size))
      const [r, g, b, a] = colorAt(gy * GRID + gx)
      const offset = (y * size + x) * 4
      output[offset] = r
      output[offset + 1] = g
      output[offset + 2] = b
      output[offset + 3] = a
    }
  }
  return output
}

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const typeBuffer = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePng(size, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const idat = deflateSync(raw, { level: 9 })
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

function encodeIco(pngs) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(pngs.length, 4)
  const entries = []
  let offset = 6 + pngs.length * 16
  for (const { size, data } of pngs) {
    const entry = Buffer.alloc(16)
    entry[0] = size >= 256 ? 0 : size
    entry[1] = size >= 256 ? 0 : size
    entry[2] = 0
    entry[3] = 0
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(data.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += data.length
  }
  return Buffer.concat([header, ...entries, ...pngs.map((item) => item.data)])
}

drawArt()

const icon256 = encodePng(256, render(256))
const tray32 = encodePng(32, render(32))
const tray64 = encodePng(64, render(64))
const icoSizes = [16, 24, 32, 48, 64, 128, 256]
const ico = encodeIco(icoSizes.map((size) => ({ size, data: encodePng(size, render(size)) })))

await mkdir(join(root, 'build'), { recursive: true })
await mkdir(join(root, 'resources'), { recursive: true })
await writeFile(join(root, 'build', 'icon.png'), icon256)
await writeFile(join(root, 'build', 'icon.ico'), ico)
await writeFile(join(root, 'resources', 'icon.png'), icon256)
await writeFile(join(root, 'resources', 'tray.png'), tray32)
await writeFile(join(root, 'resources', 'tray@2x.png'), tray64)

console.log('assets generated: build/icon.png, build/icon.ico, resources/icon.png, resources/tray.png')
