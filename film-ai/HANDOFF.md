# `film-ai/` 最终交付说明（GitHub Copilot 续作指引）

> **铁律 / Scope Guardrail**：后续所有优化**仅限修改 `film-ai/` 目录**，严禁改动 `film/`、`focus/`、`grok/`（`film-ai/` 仅以只读方式复用 `../film/copy.json`、`../film/assets/` 下的公共字体、Logo、3D 模型与 Three.js）。

## 1. 当前版本状态（已完成并验收）

本版本在原 `09acf3c` 基础上完成了画面、3D 替换与声音三大升级，成片规格 `1920×1080 / 30fps / 91.5s`：

| 文件 | 变更 | 说明 |
| :--- | :--- | :--- |
| `film-ai/index.html` | 修改 | 挂载 `#s7-3d` 3D 容器、`<audio id="master-audio" src="audio-master.m4a">`（静音 `#film` 原旧鼓点音轨），并只读引入 `../film/assets/vendor/three.min.js` 与 `ampoule-shape.js`。 |
| `film-ai/ai.js` | 修改 | 接入 `SEG7_3D.build()` 预加载；同步 `master-audio` 的播放/暂停/空格/拖动进度；保留 `AI_SFX` 作为无母带时的降级方案。 |
| `film-ai/ai.css` | 修改 | 增加 `#s7-3d` 与按压金色箭头样式；加强 `.sub`、`#t-sub4`、`#lines .ht` 在高光背景下的对比度与柔光护底；新增尾卡 `#fin .f-name` 样式。 |
| `film-ai/seg2.js` | 修改 | 优化 `00:21–00:23` 骨片/血片/粉片停留时长、字色深度与淡出透明度（0.4 → 0.62），三层清晰可读。 |
| `film-ai/seg6.js` | 修改 | 加深双仓标注字色，将「双仓分隔，鲜活留到你打开的那一秒」提前至 `54.95s` 出现。 |
| `film-ai/seg7.js` | 修改 | 对齐四步操作时间点 `[57.9, 60.1, 63.55, 65.67]`，驱动 `SEG7_3D.render(t)`。 |
| `film-ai/seg7-3d.js` | **新增** | **暖象牙香槟影棚 3D 透视次抛瓶层**（`57.25s–70.35s` 叠盖原发灰穿帮实拍），只读复用 `../film/assets/models/ampoule.glb` 与 `studio.hdr`，完整还原拉环 → 按压落粉 → 摇匀 → 掰断滴落；WebGL 不可用时自动降级回原视频。 |
| `film-ai/seg9.js` | 修改 | 尾卡双标下方补齐 `s8-name`（`韶初泌语 小鹿精华 / 鹿茸凝时抗皱冻干精华液`），统一瓶身与落版品牌名。 |
| `film-ai/audio-master.m4a` | **新增** | 251 kbps AAC 精混母带（定制极简钢琴/大提琴科研护肤 BGM + 8 段知性女声精准卡点旁白 + 自动闪避 Auto-Ducking + 8 处关键节点拟音）。 |
| `film-ai/sfx.js` | **新增** | Web Audio API 程序化拟音模块（母带缺失时的降级音效引擎，亦记录全部 8 处拟音 cue 参数）。 |

## 2. 推荐交给 GitHub Copilot 继续打磨的方向

1. **暖象牙 3D 瓶体立体感微调（`film-ai/seg7-3d.js`）**
   - `58s–61s` 白色磨砂瓶身在浅暖背景上非常干净，可在 `seg7-3d.js` 的片元着色器或环境贴图光比上微调边缘微暗（Fresnel rim darkening）或添加极柔和地面接触阴影，进一步增强实体浮雕感。
2. **`#t-sub4` 护底羽化优化（`film-ai/ai.css`）**
   - `43.7s–45.7s`《Science》右侧说明的浅暖底色可由 `linear-gradient` 调整为更柔和的 `radial-gradient` 或取消 `border-radius` 边界感，使文字完全融于阳光桌布。
3. **移动端竖屏 / 小屏阅读体验（`film-ai/ai.css`）**
   - 目前通过 `#stage` 等比缩放适配 16:9，小屏横屏下 `d-note`、`enote`、`s6-schema` 等 20–24px 小字可按需适度增大字号或增加描边权重。
4. **播放器交互增强（`film-ai/index.html`、`film-ai/ai.js`）**
   - 可增加轻量静音开关、可拖动进度条（目前 `#bar` 仅展示进度）与字幕/配音开关，方便客户在线审片。
5. **30 秒短视频精简版模式（可选，`?cut=social`）**
   - 可参考 `../film/assets/js/cues.js` 的 URL 参数机制，在 `film-ai/` 内做一份 30–40 秒快节奏版（将 2% 蜡片 + -40℃ 冻干 + 28 天淡纹 30.96% 前置）。

## 3. 本地预览方式

在仓库根目录启动支持 Range 请求的静态服务即可预览：

```bash
npx serve . -l 8765
# 浏览器打开 http://localhost:8765/film-ai/
# 支持 ?t=61.5 直接定位到指定秒数，?debug=1 显示帧号与 cue HUD
```
