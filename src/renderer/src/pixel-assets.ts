import front from './assets/pixel/character/front.png'
import side from './assets/pixel/character/side.png'
import back from './assets/pixel/character/back.png'
import face from './assets/pixel/character/face.png'
import wheel from './assets/pixel/props/wheel.png'
import bowl from './assets/pixel/props/bowl.png'
import seed from './assets/pixel/props/seed.png'
import carrot from './assets/pixel/props/carrot.png'
import peanut from './assets/pixel/props/peanut.png'
import chewBlock from './assets/pixel/props/chew_block.png'
import tunnel from './assets/pixel/props/tunnel.png'
import ball from './assets/pixel/props/ball.png'
import nest from './assets/pixel/props/nest.png'
import desk from './assets/pixel/scenes/desk.png'

export type PixelClipId =
  | 'idle'
  | 'walk_down'
  | 'walk_up'
  | 'walk_left'
  | 'walk_right'
  | 'run'
  | 'eat'
  | 'groom'
  | 'sleep'
  | 'sniff'
  | 'dig'
  | 'stretch'
  | 'drag'
  | 'happy'
  | 'play'
  | 'sad'

const animationModules = import.meta.glob('./assets/pixel/animations/*.png', {
  eager: true,
  query: '?url',
  import: 'default'
}) as Record<string, string>

const CLIP_IDS: PixelClipId[] = [
  'idle',
  'walk_down',
  'walk_up',
  'walk_left',
  'walk_right',
  'run',
  'eat',
  'groom',
  'sleep',
  'sniff',
  'dig',
  'stretch',
  'drag',
  'happy',
  'play',
  'sad'
]

function framesFor(clip: PixelClipId): string[] {
  return Object.entries(animationModules)
    .filter(([path]) => path.includes(`/${clip}_`))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, url]) => url)
}

const idleFrames = framesFor('idle')
const clips = Object.fromEntries(
  CLIP_IDS.map((clip) => {
    const frames = framesFor(clip)
    return [clip, frames.length > 0 ? frames : idleFrames]
  })
) as Record<PixelClipId, string[]>

export const PIXEL_ASSET_URLS = {
  character: { front, side, back, face },
  clips,
  props: { wheel, bowl, seed, carrot, peanut, chewBlock, tunnel, ball, nest },
  scene: desk
}
