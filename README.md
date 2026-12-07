# Pixel Hamster Pet

一只住在 Windows 桌面上的像素风金丝熊仓鼠。可以自定义毛色、体型、性别、性格、名字和年龄，看它理毛、嗅探、伸懒腰，拿出跑轮让它跑一会儿，或在桌面撒点零食等它自己跑过去吃。

<p align="center">
  <img src="docs/media/idle.gif" width="180" alt="idle" />
  <img src="docs/media/walk.gif" width="180" alt="walk" />
  <img src="docs/media/run.gif" width="180" alt="run" />
</p>
<p align="center">
  <img src="docs/media/eat.gif" width="180" alt="eat" />
  <img src="docs/media/groom.gif" width="180" alt="groom" />
  <img src="docs/media/sleep.gif" width="180" alt="sleep" />
</p>
<p align="center"><sub>待机 · 溜达 · 跑轮 / 吃东西 · 理毛 · 睡觉</sub></p>

## 功能

- 透明无边框置顶窗口，桌宠可拖拽、到处溜达、缩放显示
- 16x16 低分辨率像素 sprite + 每个动作 12 帧 + 运行时调色 + 跑轮/零食/场景道具
- 角色支持正面、侧面、背面视图；走路/跑轮使用四肢交替的侧视循环，转向时会镜像
- 丰富的动作：呼吸、眨眼、走路、奔跑、理毛、嗅探、伸懒腰、打哈欠、刨坑、吃东西、藏食、被拎起、睡觉、开心等
- 创建/编辑宠物：
  - 名字、性别（♀ / ♂）
  - 5 种预设性格：活泼、慵懒、傲娇、温柔、胆小，拥有各自的台词库与状态衰减速度
  - 8 套毛色预设 + 自定义主毛色/耳内色
  - 体型圆润度、身高滑杆 + 4 种体型模板
  - 配饰：蝴蝶结 / 小叶子 / 围巾
  - 年龄手动设置，可冻结年龄（不随真实时间增长）
- 数值系统：饱食、心情、清洁、精力；离线也会按时间衰减（最多计算 48 小时）
- 桌面场景互动：
  - 「拿出跑轮」：跑轮出现在桌面上，仓鼠会爬上去跑一段时间
  - 「在桌面放点吃的」：零食出现在桌面另一处，仓鼠会自己跑过去吃
  - 平时会自己理毛、嗅探、伸懒腰、打哈欠、刨小坑、到处溜达
- 抚摸、喂食、清洁、逗它玩、睡觉；右键菜单与系统托盘菜单
- 配置导入 / 导出（JSON）、自动保存、最近 10 份自动备份
- Windows 安装包（NSIS，支持卸载）+ 免安装便携版（zip）
- 完全本地运行，不联网、不上传任何数据

> 13 个动作全部升级为 12 帧（156 张 16x16 精灵帧），使用不超过 8 色的奶白/浅橘配色，无蓝色描边，硬边、无抗锯齿；走路/跑轮改为四肢交替的侧视循环，整体播放速度放慢。后续继续补状态过渡帧和更多场景/道具。花纹叠加当前暂时移除，后续重新设计后再启用。

## 技术栈

- Electron + TypeScript
- electron-vite + Vite
- Canvas 2D 16x16 像素 sprite 动画（AI 生成素材 + 固定 8 色调色板）
- electron-builder（NSIS / zip）+ electron-updater（GitHub Releases 自动更新）
- Vitest 单元测试

## 目录结构

```
.
├─ build/                  # 打包资源（icon.png / icon.ico）
├─ resources/              # 运行时资源（icon、托盘图标）
├─ scripts/                # 资源生成脚本
├─ src/
│  ├─ main/                # 主进程：窗口、托盘、IPC、持久化
│  ├─ preload/             # 预加载脚本，暴露安全 API
│  ├─ renderer/            # 渲染进程：桌宠、设置、跑轮与零食场景
│  │  └─ src/assets/pixel/ # 像素角色、动画帧、道具、场景素材
│  └─ shared/              # 主/渲染进程共享的类型与逻辑
├─ docs/                   # 资产规划、预览动图、像素资产 manifest
├─ tests/                  # Vitest 单元测试
├─ electron-builder.yml    # 打包配置
└─ package.json
```

## 像素素材

- 完整资产规划见 [docs/ASSET_PLAN.md](docs/ASSET_PLAN.md)
- 当前批次资产清单与生成参数见 [docs/pixel-assets-manifest.json](docs/pixel-assets-manifest.json)
- 角色/动画/道具源文件位于 `src/renderer/src/assets/pixel/`
- 当前动画：13 个动作 × 12 帧 = 156 张 16x16 精灵帧，≤8 色、无蓝色描边

## 开发

环境要求：Node.js 20.19+ / 22.12+（推荐 LTS），Windows 10/11 x64。

```bash
npm install
npm run assets      # 生成图标（仓库已包含生成结果）
npm run dev         # 启动调试
npm test            # 单元测试
npm run lint        # ESLint
npm run typecheck   # TypeScript 类型检查
```

## 下载与安装

发布产物在 GitHub Releases 页面：

- `PixelHamsterPet-Setup-<version>-x64.exe`：双击安装，按向导选择安装目录；安装完成后从开始菜单或桌面运行「金丝熊桌宠」
- `PixelHamsterPet-Portable-<version>-x64.zip`：解压到任意目录，直接运行 `Pixel Hamster Pet.exe`，无需安装
- 卸载：Windows「设置 → 应用 → 已安装的应用」中找到「Pixel Hamster Pet」卸载，或运行安装目录下的 `Uninstall Pixel Hamster Pet.exe`

## 自动更新

- **安装版**会通过 GitHub Releases 自动检查更新：启动后自动检查一次，之后每 6 小时检查一次；发现新版本会在后台下载，下载完成后提示重启安装。也可以从托盘/右键菜单「检查更新」手动触发。
- **便携版（zip）**不支持自动更新，请手动下载新版本替换。
- 更新只替换程序文件，`%APPDATA%/Pixel Hamster Pet` 下的宠物数据会保留。
- 首个带自动更新功能的版本是 `v1.1.0`；之前安装的 `v1.0.0` 需要手动安装一次 `v1.1.0`，之后才能接收自动更新。

## 构建安装包

```bash
npm run dist
```

产物位于 `dist/`：

- `PixelHamsterPet-Setup-<version>-x64.exe`：NSIS 安装程序，可从「设置 → 应用」或安装目录卸载
- `PixelHamsterPet-Portable-<version>-x64.zip`：免安装便携版，解压后运行 `Pixel Hamster Pet.exe`

`npm run dist` 只负责打包，不会自动安装到系统。

## 数据与备份

- 配置保存在 `%APPDATA%/Pixel Hamster Pet/save.json`
- 自动备份保存在同目录的 `backups/`，最多保留 10 份
- 设置页支持导出/导入 JSON，便于备份或分享宠物配置
- 卸载时默认保留用户数据；如需彻底删除，可手动删除上述目录

## 隐私

本程序不需要账号，不收集、不上传任何用户数据。宠物配置与状态仅保存在本机。安装版会自动向 GitHub Releases 发起更新检查（可在托盘/右键菜单手动检查，不包含任何用户信息）；便携版不发起更新请求。

## License

MIT
