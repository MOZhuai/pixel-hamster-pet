import front from './assets/pixel/character/front.png'
import side from './assets/pixel/character/side.png'
import back from './assets/pixel/character/back.png'
import face from './assets/pixel/character/face.png'
import idle01 from './assets/pixel/animations/idle_01.png'
import idle02 from './assets/pixel/animations/idle_02.png'
import idle03 from './assets/pixel/animations/idle_03.png'
import idle04 from './assets/pixel/animations/idle_04.png'
import walk01 from './assets/pixel/animations/walk_01.png'
import walk02 from './assets/pixel/animations/walk_02.png'
import walk03 from './assets/pixel/animations/walk_03.png'
import walk04 from './assets/pixel/animations/walk_04.png'
import run01 from './assets/pixel/animations/run_01.png'
import run02 from './assets/pixel/animations/run_02.png'
import run03 from './assets/pixel/animations/run_03.png'
import run04 from './assets/pixel/animations/run_04.png'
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

export type PixelClipId = 'idle' | 'walk' | 'run'

export const PIXEL_ASSET_URLS = {
  character: { front, side, back, face },
  clips: {
    idle: [idle01, idle02, idle03, idle04],
    walk: [walk01, walk02, walk03, walk04],
    run: [run01, run02, run03, run04]
  } as Record<PixelClipId, string[]>,
  props: { wheel, bowl, seed, carrot, peanut, chewBlock, tunnel, ball, nest },
  scene: desk
}
