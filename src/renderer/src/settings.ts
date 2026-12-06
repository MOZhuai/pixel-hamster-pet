import {
  ACCESSORIES,
  BODY_PRESETS,
  createDefaultConfig,
  GENDERS,
  PALETTES,
  PATTERNS,
  PERSONALITIES,
  personalityById
} from '../../shared/defaults'
import { getAgeInfo, withBaseAgeDays, withFrozenAge } from '../../shared/age'
import { clamp } from '../../shared/color'
import { moodLabel } from '../../shared/stats'
import type { AgeInfo, Facing, PetConfig, PetStats, PoseState, UpdateState, ViewAngle } from '../../shared/types'
import { drawHamster, initPixelAssets } from './hamster'
import { PIXEL_ASSET_URLS } from './pixel-assets'

const SIDE_POSES: PoseState[] = ['walk', 'run', 'sniff', 'stretch', 'dig', 'sleep']

export function mountSettings(root: HTMLElement): void {
  root.innerHTML = `
    <div class="settings-root">
      <aside class="preview-column">
        <div class="brand pixel-panel">
          <div class="brand-mark"></div>
          <div>
            <div class="brand-title">金丝熊桌宠</div>
            <div class="brand-sub">手绘质感 · 生动互动版</div>
          </div>
        </div>
        <div class="preview-card">
          <canvas id="preview-canvas" class="preview-canvas" width="576" height="576"></canvas>
          <div class="pose-row" id="pose-row">
            <button class="pose-chip active" data-pose="idle">待机</button>
            <button class="pose-chip" data-pose="walk">走路</button>
            <button class="pose-chip" data-pose="run">跑轮</button>
            <button class="pose-chip" data-pose="groom">理毛</button>
            <button class="pose-chip" data-pose="sniff">嗅嗅</button>
            <button class="pose-chip" data-pose="stretch">伸懒腰</button>
            <button class="pose-chip" data-pose="eat">吃东西</button>
            <button class="pose-chip" data-pose="sleep">睡觉</button>
            <button class="pose-chip" data-pose="happy">开心</button>
            <button class="pose-chip flip" id="pose-flip" type="button" title="切换朝向">换一面 ↔</button>
          </div>
          <div class="preview-meta">
            <div class="meta-line"><span>名字</span><strong id="meta-name">小金</strong></div>
            <div class="meta-line"><span>年龄</span><strong id="meta-age">0 天 · 幼年</strong></div>
            <div class="meta-line"><span>性格</span><strong id="meta-personality">活泼</strong></div>
          </div>
        </div>
        <div class="stats-card pixel-panel">
          <div class="stats-title">当前状态</div>
          <div class="stat-row"><span>饱食</span><div class="bar hunger"><i id="bar-hunger"></i></div><span id="val-hunger">--</span></div>
          <div class="stat-row"><span>心情</span><div class="bar mood"><i id="bar-mood"></i></div><span id="val-mood">--</span></div>
          <div class="stat-row"><span>清洁</span><div class="bar hygiene"><i id="bar-hygiene"></i></div><span id="val-hygiene">--</span></div>
          <div class="stat-row"><span>精力</span><div class="bar energy"><i id="bar-energy"></i></div><span id="val-energy">--</span></div>
          <div class="action-row" id="action-row">
            <button class="pixel-btn" data-action="feed">喂食</button>
            <button class="pixel-btn" data-action="pet">抚摸</button>
            <button class="pixel-btn" data-action="clean">清洁</button>
            <button class="pixel-btn" data-action="play">逗它玩</button>
            <button class="pixel-btn" data-action="wheel">跑轮</button>
            <button class="pixel-btn" data-action="treat">放零食</button>
            <button class="pixel-btn" data-action="sleep">睡觉</button>
          </div>
        </div>
      </aside>
      <section class="form-column">
        <div class="form-scroll">
          <div class="section pixel-panel">
            <div class="section-head">
              <div class="section-title">基本资料</div>
              <div class="section-hint">取个好听的名字吧</div>
            </div>
            <div class="field-grid">
              <div class="field-label">名字</div>
              <input id="input-name" class="text-input" maxlength="20" placeholder="小金" />
              <div class="field-label">性别</div>
              <div class="segmented" id="gender-group">
                ${GENDERS.map((item) => `<button data-gender="${item.id}">${item.label} ${item.symbol}</button>`).join('')}
              </div>
              <div class="field-label">性格</div>
              <div class="personality-grid" id="personality-group">
                ${PERSONALITIES.map(
                  (item) => `
                  <button class="personality-card" data-personality="${item.id}" title="${item.description}">
                    <span>${item.label}</span>
                    <small>${item.description}</small>
                  </button>`
                ).join('')}
              </div>
            </div>
          </div>

          <div class="section pixel-panel">
            <div class="section-head">
              <div class="section-title">外观定制</div>
              <div class="section-hint">毛色、花纹与体型都会实时预览</div>
            </div>
            <div class="field-grid">
              <div class="field-label">毛色预设</div>
              <div class="palette-row" id="palette-row">
                ${PALETTES.map(
                  (item) =>
                    `<button class="swatch" data-palette="${item.id}" title="${item.label}" style="background:${item.furColor}"></button>`
                ).join('')}
              </div>
              <div class="field-label">自定义颜色</div>
              <div class="palette-row">
                <input id="input-fur" class="color-input" type="color" title="主毛色" />
                <span class="toggle-hint">主毛色</span>
                <input id="input-accent" class="color-input" type="color" title="耳内 / 脸颊" />
                <span class="toggle-hint">耳内与脸颊</span>
              </div>
              <div class="field-label">花纹</div>
              <div class="segmented pattern-grid" id="pattern-group">
                ${PATTERNS.map((item) => `<button data-pattern="${item.id}" title="${item.description}">${item.label}</button>`).join('')}
              </div>
              <div class="field-label">花纹颜色</div>
              <div class="palette-row">
                <input id="input-pattern-color" class="color-input" type="color" title="花纹颜色" />
                <span class="toggle-hint">花纹 / 斑点颜色</span>
              </div>
              <div class="field-label">体型预设</div>
              <div class="segmented" id="body-preset-group">
                ${BODY_PRESETS.map((item) => `<button data-preset="${item.id}">${item.label}</button>`).join('')}
              </div>
              <div class="field-label">圆润度</div>
              <div class="range-row">
                <input id="input-roundness" type="range" min="0" max="100" step="1" />
                <span class="range-value" id="val-roundness">60</span>
              </div>
              <div class="field-label">身高</div>
              <div class="range-row">
                <input id="input-height" type="range" min="70" max="130" step="1" />
                <span class="range-value" id="val-height">100</span>
              </div>
              <div class="field-label">配饰</div>
              <select id="input-accessory" class="select-input">
                ${ACCESSORIES.map((item) => `<option value="${item.id}">${item.label}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="section pixel-panel">
            <div class="section-head">
              <div class="section-title">年龄</div>
              <div class="age-display" id="age-display">0 天 · 幼年</div>
            </div>
            <div class="field-grid">
              <div class="field-label">年龄（天）</div>
              <input id="input-age" class="text-input" type="number" min="0" max="100000" step="1" />
              <div class="field-label">年龄冻结</div>
              <div>
                <label class="check-row">
                  <input id="input-frozen" type="checkbox" />
                  年龄保持不变（不随真实时间增长）
                </label>
              </div>
            </div>
            <div class="hint-text">默认每过 1 天真实时间，仓鼠长大 1 天。幼年 &lt; 21 天，少年 &lt; 90 天，成年 &lt; 540 天，之后为老年。</div>
          </div>

          <div class="section pixel-panel">
            <div class="section-head">
              <div class="section-title">桌宠设置</div>
              <div class="section-hint">保存后立即生效</div>
            </div>
            <div class="field-grid">
              <div class="field-label">显示大小</div>
              <div class="range-row">
                <input id="input-scale" type="range" min="0.6" max="1.6" step="0.05" />
                <span class="range-value" id="val-scale">1.00x</span>
              </div>
              <div class="field-label">行为</div>
              <div>
                <label class="check-row"><input id="input-top" type="checkbox" /> 始终显示在最上层</label>
                <label class="check-row"><input id="input-click" type="checkbox" /> 鼠标穿透（点击落到桌面，可从托盘关闭）</label>
                <label class="check-row"><input id="input-wander" type="checkbox" /> 让它在桌面上到处溜达</label>
                <label class="check-row"><input id="input-nameplate" type="checkbox" /> 显示名字牌</label>
                <label class="check-row"><input id="input-autolaunch" type="checkbox" /> 开机自动启动（安装版生效）</label>
              </div>
            </div>
          </div>

          <div class="section pixel-panel">
            <div class="section-head">
              <div class="section-title">版本与更新</div>
              <div class="section-hint" id="update-current">当前版本 --</div>
            </div>
            <div class="data-row">
              <button class="pixel-btn" id="btn-update">检查更新</button>
              <button class="pixel-btn primary" id="btn-install-update" hidden>重启并安装</button>
            </div>
            <div class="hint-text" id="update-status">安装版支持自动检查更新；便携版请手动下载新版本。</div>
          </div>

          <div class="section pixel-panel">
            <div class="section-head">
              <div class="section-title">互动与数据</div>
              <div class="section-hint">右键桌宠可以随时投喂和互动</div>
            </div>
            <div class="data-row">
              <button class="pixel-btn" id="btn-export">导出配置</button>
              <button class="pixel-btn" id="btn-import">导入配置</button>
              <button class="pixel-btn danger" id="btn-reset">重置宠物</button>
            </div>
            <div class="hint-text">让它拿出跑轮跑一会儿，或在桌面撒点零食，它会自己跑过去吃。平时还会理毛、嗅探、伸懒腰、挖小坑。配置保存在本机用户目录，并自动保留最近 10 份备份。</div>
          </div>
        </div>
        <div class="footer-bar pixel-panel">
          <span class="footer-status" id="footer-status"></span>
          <div class="footer-actions">
            <button class="pixel-btn" id="btn-close">关闭</button>
            <button class="pixel-btn primary" id="btn-save">创建宠物</button>
          </div>
        </div>
      </section>
    </div>
  `

  const el = <T extends Element>(selector: string): T => {
    const node = root.querySelector(selector)
    if (!node) throw new Error(`missing element: ${selector}`)
    return node as T
  }

  const canvas = el<HTMLCanvasElement>('#preview-canvas')
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const previewCard = root.querySelector<HTMLElement>('.preview-card')
  if (previewCard) {
    previewCard.style.backgroundImage = `linear-gradient(180deg, rgba(23, 19, 31, 0.24), rgba(23, 19, 31, 0.62)), url(${PIXEL_ASSET_URLS.scene})`
    previewCard.style.backgroundSize = 'cover'
    previewCard.style.backgroundPosition = 'center'
  }

  const nameInput = el<HTMLInputElement>('#input-name')
  const furInput = el<HTMLInputElement>('#input-fur')
  const accentInput = el<HTMLInputElement>('#input-accent')
  const patternColorInput = el<HTMLInputElement>('#input-pattern-color')
  const roundnessInput = el<HTMLInputElement>('#input-roundness')
  const heightInput = el<HTMLInputElement>('#input-height')
  const accessoryInput = el<HTMLSelectElement>('#input-accessory')
  const ageInput = el<HTMLInputElement>('#input-age')
  const frozenInput = el<HTMLInputElement>('#input-frozen')
  const scaleInput = el<HTMLInputElement>('#input-scale')
  const topInput = el<HTMLInputElement>('#input-top')
  const clickInput = el<HTMLInputElement>('#input-click')
  const wanderInput = el<HTMLInputElement>('#input-wander')
  const nameplateInput = el<HTMLInputElement>('#input-nameplate')
  const autolaunchInput = el<HTMLInputElement>('#input-autolaunch')
  const ageDisplay = el<HTMLDivElement>('#age-display')
  const statusEl = el<HTMLSpanElement>('#footer-status')
  const saveButton = el<HTMLButtonElement>('#btn-save')
  const roundnessValue = el<HTMLSpanElement>('#val-roundness')
  const heightValue = el<HTMLSpanElement>('#val-height')
  const scaleValue = el<HTMLSpanElement>('#val-scale')
  const updateCurrentEl = el<HTMLDivElement>('#update-current')
  const updateStatusEl = el<HTMLDivElement>('#update-status')
  const updateButton = el<HTMLButtonElement>('#btn-update')
  const installUpdateButton = el<HTMLButtonElement>('#btn-install-update')

  let original: PetConfig | null = null
  let draft: PetConfig = createDefaultConfig()
  let stats: PetStats | null = null
  let ageInfo: AgeInfo | null = null
  let isNew = true
  let wasExisting = false
  let previewPose: PoseState = 'idle'
  let previewFacing: Facing = 'right'
  let statusTimer = 0

  function previewView(): ViewAngle {
    if (previewPose === 'run') return 'side'
    return SIDE_POSES.includes(previewPose) ? 'side' : 'front'
  }

  function setStatus(text: string, kind: 'ok' | 'error' | '' = ''): void {
    statusEl.textContent = text
    statusEl.className = `footer-status ${kind}`.trim()
    window.clearTimeout(statusTimer)
    if (text) {
      statusTimer = window.setTimeout(() => {
        statusEl.textContent = ''
        statusEl.className = 'footer-status'
      }, 6000)
    }
  }

  function setActiveGroup(selector: string, attribute: string, value: string): void {
    root.querySelectorAll<HTMLElement>(selector).forEach((node) => {
      node.classList.toggle('active', node.getAttribute(attribute) === value)
    })
  }

  function refreshAge(): void {
    ageInfo = getAgeInfo(draft)
    const label = `${ageInfo.ageLabel} · ${ageInfo.stageLabel}${ageInfo.frozen ? ' · 已冻结' : ''}`
    ageDisplay.textContent = label
    el<HTMLElement>('#meta-age').textContent = `${ageInfo.ageLabel} · ${ageInfo.stageLabel}`
    if (document.activeElement !== ageInput) {
      ageInput.value = String(Math.floor(ageInfo.days))
    }
  }

  function updateMeta(): void {
    el<HTMLElement>('#meta-name').textContent = draft.name || '未命名'
    const personality = personalityById(draft.personality)
    el<HTMLElement>('#meta-personality').textContent = personality.label
    refreshAge()
  }

  function updateStatsView(): void {
    const values: Array<[string, number]> = [
      ['hunger', stats?.hunger ?? 0],
      ['mood', stats?.mood ?? 0],
      ['hygiene', stats?.hygiene ?? 0],
      ['energy', stats?.energy ?? 0]
    ]
    for (const [key, value] of values) {
      const bar = el<HTMLElement>(`#bar-${key}`)
      bar.style.width = `${clamp(value, 0, 100)}%`
      const label = key === 'mood' ? moodLabel(value) : `${Math.round(value)}`
      el<HTMLElement>(`#val-${key}`).textContent = label
    }
    root.querySelectorAll<HTMLButtonElement>('#action-row button').forEach((button) => {
      button.disabled = isNew || !stats
    })
  }

  function renderUpdate(state: UpdateState): void {
    updateCurrentEl.textContent = `当前版本 v${state.currentVersion}`
    installUpdateButton.hidden = state.status !== 'downloaded'
    updateButton.disabled =
      !state.supported || state.status === 'checking' || state.status === 'downloading'
    let text: string
    switch (state.status) {
      case 'checking':
        text = '正在检查更新…'
        break
      case 'available':
        text = `发现新版本 v${state.version ?? ''}，正在后台下载…`
        break
      case 'downloading':
        text = `正在下载更新 ${state.percent ?? 0}%`
        break
      case 'downloaded':
        text = `新版本 v${state.version ?? ''} 已下载完成，重启应用即可安装`
        break
      case 'not-available':
        text = '已是最新版本'
        break
      case 'error':
        text = `检查更新失败：${state.error ?? '未知错误'}`
        break
      default:
        text = state.supported ? '点击检查更新' : '开发模式下不支持自动更新，安装版可用'
    }
    updateStatusEl.textContent = text
    const kind = state.status === 'error' ? 'error-text' : state.status === 'not-available' ? 'ok-text' : ''
    updateStatusEl.className = `hint-text ${kind}`.trim()
  }

  function syncForm(): void {
    nameInput.value = draft.name
    furInput.value = draft.appearance.furColor
    accentInput.value = draft.appearance.accentColor
    patternColorInput.value = draft.appearance.patternColor
    roundnessInput.value = String(draft.appearance.bodyRoundness)
    heightInput.value = String(draft.appearance.bodyHeight)
    accessoryInput.value = draft.appearance.accessory
    frozenInput.checked = draft.age.frozen
    scaleInput.value = String(draft.preferences.scale)
    topInput.checked = draft.preferences.alwaysOnTop
    clickInput.checked = draft.preferences.clickThrough
    wanderInput.checked = draft.preferences.wander
    nameplateInput.checked = draft.preferences.showName
    autolaunchInput.checked = draft.preferences.autoLaunch
    roundnessValue.textContent = String(Math.round(draft.appearance.bodyRoundness))
    heightValue.textContent = String(Math.round(draft.appearance.bodyHeight))
    scaleValue.textContent = `${draft.preferences.scale.toFixed(2)}x`
    setActiveGroup('#gender-group button', 'data-gender', draft.gender)
    setActiveGroup('#personality-group button', 'data-personality', draft.personality)
    setActiveGroup('#body-preset-group button', 'data-preset', '')
    setActiveGroup('#pattern-group button', 'data-pattern', draft.appearance.pattern)
    const matchedPalette = PALETTES.find(
      (item) =>
        item.furColor === draft.appearance.furColor.toLowerCase() &&
        item.accentColor === draft.appearance.accentColor.toLowerCase()
    )
    setActiveGroup('#palette-row button', 'data-palette', matchedPalette?.id ?? '')
    saveButton.textContent = isNew ? '创建宠物' : '保存设置'
    updateMeta()
    updateStatsView()
  }

  function loadConfig(next: PetConfig, isNewPet: boolean): void {
    original = next
    draft = JSON.parse(JSON.stringify(next)) as PetConfig
    isNew = isNewPet
    syncForm()
  }

  nameInput.addEventListener('input', () => {
    draft.name = nameInput.value
    updateMeta()
  })

  root.querySelectorAll<HTMLButtonElement>('#gender-group button').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.getAttribute('data-gender')
      if (value !== 'male' && value !== 'female') return
      draft.gender = value
      setActiveGroup('#gender-group button', 'data-gender', value)
      updateMeta()
    })
  })

  root.querySelectorAll<HTMLButtonElement>('#personality-group button').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.getAttribute('data-personality')
      const found = PERSONALITIES.find((item) => item.id === value)
      if (!found) return
      draft.personality = found.id
      setActiveGroup('#personality-group button', 'data-personality', found.id)
      updateMeta()
    })
  })

  root.querySelectorAll<HTMLButtonElement>('#palette-row button').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.getAttribute('data-palette')
      const palette = PALETTES.find((item) => item.id === value)
      if (!palette) return
      draft.appearance.furColor = palette.furColor
      draft.appearance.accentColor = palette.accentColor
      furInput.value = palette.furColor
      accentInput.value = palette.accentColor
      setActiveGroup('#palette-row button', 'data-palette', palette.id)
    })
  })

  furInput.addEventListener('input', () => {
    draft.appearance.furColor = furInput.value
    setActiveGroup('#palette-row button', 'data-palette', '')
  })

  accentInput.addEventListener('input', () => {
    draft.appearance.accentColor = accentInput.value
    setActiveGroup('#palette-row button', 'data-palette', '')
  })

  patternColorInput.addEventListener('input', () => {
    draft.appearance.patternColor = patternColorInput.value
  })

  root.querySelectorAll<HTMLButtonElement>('#pattern-group button').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.getAttribute('data-pattern')
      const found = PATTERNS.find((item) => item.id === value)
      if (!found) return
      draft.appearance.pattern = found.id
      setActiveGroup('#pattern-group button', 'data-pattern', found.id)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('#body-preset-group button').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.getAttribute('data-preset')
      const preset = BODY_PRESETS.find((item) => item.id === value)
      if (!preset) return
      draft.appearance.bodyRoundness = preset.bodyRoundness
      draft.appearance.bodyHeight = preset.bodyHeight
      roundnessInput.value = String(preset.bodyRoundness)
      heightInput.value = String(preset.bodyHeight)
      roundnessValue.textContent = String(preset.bodyRoundness)
      heightValue.textContent = String(preset.bodyHeight)
      setActiveGroup('#body-preset-group button', 'data-preset', preset.id)
    })
  })

  roundnessInput.addEventListener('input', () => {
    draft.appearance.bodyRoundness = Number(roundnessInput.value)
    roundnessValue.textContent = roundnessInput.value
    setActiveGroup('#body-preset-group button', 'data-preset', '')
  })

  heightInput.addEventListener('input', () => {
    draft.appearance.bodyHeight = Number(heightInput.value)
    heightValue.textContent = heightInput.value
    setActiveGroup('#body-preset-group button', 'data-preset', '')
  })

  accessoryInput.addEventListener('change', () => {
    const value = accessoryInput.value
    const found = ACCESSORIES.find((item) => item.id === value)
    if (found) draft.appearance.accessory = found.id
  })

  ageInput.addEventListener('input', () => {
    const value = Number(ageInput.value)
    if (!Number.isFinite(value)) return
    draft = withBaseAgeDays(draft, value)
    refreshAge()
  })

  frozenInput.addEventListener('change', () => {
    draft = withFrozenAge(draft, frozenInput.checked)
    refreshAge()
    updateMeta()
  })

  scaleInput.addEventListener('input', () => {
    draft.preferences.scale = Number(scaleInput.value)
    scaleValue.textContent = `${draft.preferences.scale.toFixed(2)}x`
  })

  topInput.addEventListener('change', () => {
    draft.preferences.alwaysOnTop = topInput.checked
  })
  clickInput.addEventListener('change', () => {
    draft.preferences.clickThrough = clickInput.checked
  })
  wanderInput.addEventListener('change', () => {
    draft.preferences.wander = wanderInput.checked
  })
  nameplateInput.addEventListener('change', () => {
    draft.preferences.showName = nameplateInput.checked
  })
  autolaunchInput.addEventListener('change', () => {
    draft.preferences.autoLaunch = autolaunchInput.checked
  })

  root.querySelectorAll<HTMLButtonElement>('#pose-row button[data-pose]').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.getAttribute('data-pose') as PoseState | null
      if (!value) return
      previewPose = value
      root.querySelectorAll('#pose-row button[data-pose]').forEach((node) => node.classList.remove('active'))
      button.classList.add('active')
    })
  })

  el<HTMLButtonElement>('#pose-flip').addEventListener('click', () => {
    previewFacing = previewFacing === 'right' ? 'left' : 'right'
  })

  root.querySelectorAll<HTMLButtonElement>('#action-row button').forEach((button) => {
    button.addEventListener('click', async () => {
      const action = button.getAttribute('data-action')
      if (!action) return
      if (action === 'treat') {
        await window.hamster.placeTreat()
        return
      }
      const result = await window.hamster.action(
        action as 'feed' | 'pet' | 'clean' | 'play' | 'sleep' | 'wheel'
      )
      if (result?.stats) {
        stats = result.stats
        updateStatsView()
      }
    })
  })

  updateButton.addEventListener('click', async () => {
    const state = await window.hamster.checkForUpdates()
    renderUpdate(state)
  })

  installUpdateButton.addEventListener('click', () => {
    void window.hamster.installUpdate()
  })

  el<HTMLButtonElement>('#btn-export').addEventListener('click', async () => {
    const result = await window.hamster.exportConfig()
    if (result.ok) {
      setStatus(`已导出到 ${result.path ?? ''}`, 'ok')
    } else if (!result.canceled) {
      setStatus(result.error ?? '导出失败', 'error')
    }
  })

  el<HTMLButtonElement>('#btn-import').addEventListener('click', async () => {
    const result = await window.hamster.importConfig()
    if (result.ok && result.config) {
      loadConfig(result.config, false)
      const save = await window.hamster.getSave()
      stats = save?.stats ?? null
      updateStatsView()
      setStatus('导入成功，配置已应用', 'ok')
    } else if (!result.canceled) {
      setStatus(result.error ?? '导入失败', 'error')
    }
  })

  el<HTMLButtonElement>('#btn-reset').addEventListener('click', async () => {
    if (!window.confirm('确定要重置宠物吗？当前配置和状态会被清空。')) return
    await window.hamster.resetPet()
    loadConfig(createDefaultConfig(), true)
    stats = null
    updateStatsView()
    setStatus('已重置，可以重新创建宠物', 'ok')
  })

  el<HTMLButtonElement>('#btn-close').addEventListener('click', () => {
    void window.hamster.closeWindow()
  })

  saveButton.addEventListener('click', async () => {
    if (!draft.name.trim()) {
      setStatus('请先给仓鼠取个名字', 'error')
      nameInput.focus()
      return
    }
    saveButton.disabled = true
    try {
      const saved = await window.hamster.saveConfig(draft)
      loadConfig(saved, false)
      if (ageInfo?.frozen) {
        ageInput.value = String(Math.floor(ageInfo.days))
      }
      setStatus('已保存，桌宠会马上更新', 'ok')
      if (original && !stats) {
        stats = await window.hamster.getStats()
        updateStatsView()
      }
      if (!wasExisting) {
        window.setTimeout(() => void window.hamster.closeWindow(), 600)
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '保存失败', 'error')
    } finally {
      saveButton.disabled = false
    }
  })

  window.hamster.onStatsChanged((next) => {
    stats = next
    updateStatsView()
  })

  window.hamster.onUpdateChanged(renderUpdate)

  window.requestAnimationFrame(function frame(now) {
    window.requestAnimationFrame(frame)
    drawHamster(ctx, draft.appearance, previewPose, now, {
      view: previewView(),
      facing: previewFacing,
      stage: ageInfo?.stage,
      wheel: previewPose === 'run',
      wheelPhase: now / 1000 * 8
    })
  })

  void (async () => {
    try {
      await initPixelAssets()
    } catch (error) {
      console.error('pixel assets failed to load', error)
    }
    const save = await window.hamster.getSave()
    if (save?.config) {
      wasExisting = true
      loadConfig(save.config, false)
      stats = save.stats
    } else {
      wasExisting = false
      loadConfig(createDefaultConfig(), true)
      stats = await window.hamster.getStats()
    }
    updateStatsView()
    renderUpdate(await window.hamster.getUpdateState())
    window.setInterval(() => {
      if (!draft.age.frozen) {
        refreshAge()
      }
    }, 20000)
  })()
}
