# 金丝熊桌宠（Pixel Hamster Pet）

一只住在 Windows 桌面上、手绘质感更生动的金丝熊仓鼠。可以自定义毛色、花纹、体型、性别、性格、名字和年龄，看它理毛、嗅探、伸懒腰，拿出跑轮让它跑一会儿，或在桌面撒点零食等它自己跑过去吃。

## 功能

- 透明无边框置顶窗口，桌宠可拖拽、到处溜达、缩放显示
- 手绘质感的程序化绘制，无需外部美术资源：柔和的毛色渐变、绒毛纹理、胡须、湿润的眼睛与耳朵内侧
- 正面、侧面、背面多视角，走路会转向、迈步，跑轮时切换成侧面奔跑形态
- 丰富的动作：呼吸、眨眼、走路、奔跑、理毛、嗅探、伸懒腰、打哈欠、刨坑、吃东西、藏食、被拎起、睡觉、开心等
- 创建/编辑宠物：
  - 名字、性别（♀ / ♂）
  - 5 种预设性格：活泼、慵懒、傲娇、温柔、胆小，拥有各自的台词库与状态衰减速度
  - 8 套毛色预设 + 自定义主毛色/耳内色
  - 6 种花纹（纯色、虎纹、披肩、芝麻点、眼罩、拼色）+ 花纹颜色自定义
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

## 技术栈

- Electron + TypeScript
- electron-vite + Vite
- Canvas 2D 程序化绘制（平滑渐变与多层笔触，非像素画）
- electron-builder（NSIS / zip）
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
│  └─ shared/              # 主/渲染进程共享的类型与逻辑
├─ tests/                  # Vitest 单元测试
├─ electron-builder.yml    # 打包配置
└─ package.json
```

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

> 仓库为私有仓库，下载 Release 资源需要登录有权限的 GitHub 账号。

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

本程序不发起任何网络请求，不需要账号，不收集任何数据。所有宠物配置与状态仅保存在本机。

## License

MIT
