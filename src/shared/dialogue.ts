import type { ActionType, PersonalityId, PoseState } from './types'

type LineKey = PoseState | ActionType | 'hungry' | 'dirty' | 'sleepy' | 'lonely' | 'gameWin' | 'gameLose'

const LINES: Record<PersonalityId, Partial<Record<LineKey, string[]>>> = {
  lively: {
    idle: ['今天也要元气满满！', '陪我玩一会儿嘛！', '窗外好像有鸟！', '跑轮！跑轮！'],
    walk: ['溜达溜达～', '这里看看，那里闻闻。'],
    eat: ['好吃好吃！还有吗？', '瓜子是我的最爱！'],
    pet: ['嘿嘿，再来一下！', '摸头最棒了！'],
    clean: ['毛毛蓬松！', '洗完澡超舒服！'],
    play: ['接住啦！', '再来再来！'],
    sleep: ['才不困呢……呼……', '玩累了，眯一会儿。'],
    drag: ['哇！飞起来啦！', '轻点轻点！'],
    happy: ['耶！', '今天超开心！'],
    sad: ['没力气了……', '陪陪我嘛……'],
    hungry: ['肚子咕咕叫了！', '开饭了吗开饭了吗？'],
    dirty: ['毛毛乱糟糟的……', '该洗澡啦！'],
    sleepy: ['眼皮好重……', '让我靠一会儿……'],
    lonely: ['你去哪儿了呀……', '有点想你了。'],
    gameWin: ['我超厉害的对不对！', '瓜子大丰收！'],
    gameLose: ['下次一定接住！', '再来一局！']
  },
  lazy: {
    idle: ['再睡五分钟……', '不想动……', '床好舒服。', '呼——'],
    walk: ['慢慢走……慢慢走……'],
    eat: ['饭来张口，真好。', '吃完继续躺。'],
    pet: ['嗯……舒服。', '就保持这样。'],
    clean: ['洗个澡，继续睡。', '干净了，躺。'],
    play: ['玩一下下就好……', '太累了……'],
    sleep: ['呼……呼……', '别叫我……'],
    drag: ['放我下来……', '困……'],
    happy: ['今天心情不错。', '躺赢。'],
    sad: ['懒得难过……', '唉。'],
    hungry: ['饿了……有吃的吗？', '不想动，你喂我。'],
    dirty: ['懒得洗……', '好像有点脏了。'],
    sleepy: ['我已经睡着了。', '呼……'],
    lonely: ['你回来啦……', '陪我躺会儿。'],
    gameWin: ['随便玩玩就赢了。', '还不错吧。'],
    gameLose: ['太累了，不玩了。', '下次再说。']
  },
  tsundere: {
    idle: ['哼，才不是想你呢。', '你别老盯着我看。', '我、我才不无聊！'],
    walk: ['我只是路过而已。', '别跟着我！'],
    eat: ['味道……还行吧。', '才没有很开心。'],
    pet: ['谁、谁准你摸了！', '……再摸一下也不是不行。'],
    clean: ['我本来就很干净！', '哼，勉强谢谢你。'],
    play: ['陪你玩一下下。', '别误会，我只是无聊。'],
    sleep: ['我才不困！', '……别走开。'],
    drag: ['放、放我下来！', '笨蛋！'],
    happy: ['哼，今天心情不错。', '才没有在等你。'],
    sad: ['……没事。', '才不需要你安慰。'],
    hungry: ['我、我才不饿！', '……饭呢？'],
    dirty: ['我毛乱了？都怪你！', '帮我理理毛。'],
    sleepy: ['说了不困！', '……啊，好困。'],
    lonely: ['你去哪了，才没找你。', '哼，回来得真慢。'],
    gameWin: ['看到没，我超强。', '哼，小意思。'],
    gameLose: ['只是没认真而已！', '再来！']
  },
  gentle: {
    idle: ['你在的话，我就很安心。', '今天也谢谢你照顾我。', '安静待着也很好。'],
    walk: ['我在这儿呢。', '慢慢走一走。'],
    eat: ['谢谢你，很好吃。', '一起吃吧。'],
    pet: ['好温暖……', '最喜欢你了。'],
    clean: ['谢谢你，感觉清爽多了。', '毛毛变软了。'],
    play: ['和你玩真开心。', '慢一点也没关系。'],
    sleep: ['晚安。', '做个好梦。'],
    drag: ['小心一点哦。', '我会抱紧你的。'],
    happy: ['心里暖暖的。', '今天真好。'],
    sad: ['没关系，我等你。', '有点寂寞。'],
    hungry: ['可以给我一点吃的吗？', '肚子有点空了。'],
    dirty: ['能帮我清理一下吗？', '毛毛有点乱。'],
    sleepy: ['我有点困了。', '想休息一下。'],
    lonely: ['你回来了，真好。', '我一直在等你。'],
    gameWin: ['和你一起真好。', '谢谢陪我玩。'],
    gameLose: ['没关系，下次再试。', '我很开心了。']
  },
  timid: {
    idle: ['刚刚是不是有奇怪的声音……', '你、你在吗？', '这里安全吗？'],
    walk: ['小、小心一点……', '我贴边走。'],
    eat: ['谢谢……我慢慢吃。', '好吃……真的。'],
    pet: ['诶！……原来是摸头。', '轻、轻一点。'],
    clean: ['谢谢你……', '干净了就不怕了。'],
    play: ['我会努力的！', '别突然出现啦！'],
    sleep: ['可以陪着我吗？', '别关灯……'],
    drag: ['呀！好高！', '放我下来好不好……'],
    happy: ['今天没有可怕的事。', '安心了。'],
    sad: ['我是不是做错了……', '有点害怕。'],
    hungry: ['肚、肚子饿了……', '可以吃点东西吗？'],
    dirty: ['身上不舒服……', '能帮我洗洗吗？'],
    sleepy: ['眼皮打架了……', '想躲起来睡。'],
    lonely: ['你、你去哪儿了……', '别丢下我。'],
    gameWin: ['我做到了！', '好像没那么可怕。'],
    gameLose: ['对不起……', '下次我会更勇敢。']
  }
}

export function randomLine(personality: PersonalityId, key: LineKey, random = Math.random): string {
  const lines = LINES[personality][key] ?? LINES[personality].idle ?? ['...']
  return lines[Math.floor(random() * lines.length)] ?? '...'
}

export function actionLine(personality: PersonalityId, type: ActionType, random = Math.random): string {
  return randomLine(personality, type, random)
}
