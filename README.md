# Folia

网页电子书阅读引擎：先是一本好读的书，再按需加上知识卡片、拼音注音和克制的视听效果。

> Folia 是暂定名称。代码、存储键与书籍格式都不依赖这个名字。

仓库自带一本原创示范书《林间来信》，三章，可以直接打开阅读。

![宽屏阅读，右侧打开“老槐”的知识卡片](docs/images/desktop-card.webp)

![手机上的扉页、深色主题下的火焰特效与插图](docs/images/mobile.webp)

## 运行

需要 Node.js 22。

```bash
npm ci
npm run dev        # 打开终端里显示的地址
```

## 能做什么

- **连续阅读**：用 Markdown 写书，全部章节在一页内自然滚动；正文是真正的网页文字，可选择、复制、查找。
- **记得位置**：关掉再打开，回到上次那一行；改字号、换设备宽度也不会丢。支持目录、书签和“返回刚才的位置”。
- **合适的版面**：浅色、羊皮纸、深色三种纸色，字号、行距、正文宽度可调并自动保存。
- **知识卡片**：点正文中带下划线的名字，查看人物、地点、物品。
- **注音**：作者手工标注的拼音或假名，读者可随时开关，复制时不会混入。
- **火焰与音效**：点带圆点的词语触发。音效默认关闭；系统设置了“减少动态效果”时，火焰改为静态变色。
- **纯文本**：一个开关隐藏所有增强，书仍然完整。

## 写一本书

见[写书指南](docs/AUTHORING-GUIDE.md)。最短的例子：

```markdown
[林遥]{ref="character/linyao"}举起灯，[凤凰]{ruby="fèng huáng"}抖了抖羽毛。

“[明火]{fx="fire" sound="spell-cast"}。”她说。
```

写完检查一遍：`npm run book:check`。写错的标注只会失去效果，不会丢失文字，检查结果会指出文件和行号。

## 部署

```bash
npm run build      # 输出到 dist/
```

把 `dist/` 整个目录上传到任意静态托管（GitHub Pages、Cloudflare Pages、Vercel 等）。全部使用相对路径，放在子路径下也能工作；不需要数据库、账号服务或 AI 接口。

不能直接双击 `index.html` 打开：浏览器不允许本地文件加载模块和数据。本地预览构建结果用 `npm run preview`。

## 命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 开发阅读器，书籍内容改动后自动刷新 |
| `npm run build` | 类型检查并构建静态网站到 `dist/` |
| `npm run preview` | 本地预览 `dist/` |
| `npm run book:check` | 检查 `books/` 下的书；机器可读结果用 `npm run -s book:check -- --json` |
| `npm run typecheck` | 类型检查 |
| `npm test` | 单元测试 |
| `npm run test:e2e` | 浏览器测试；首次运行前执行 `npx playwright install` |
| `npm run dev:studio`、`build:studio` | 旧版 SushiBook Studio，入口为 `/studio.html` |

## 接着开发

先读 [AGENTS.md](AGENTS.md)，再看 [docs/PROGRESS.md](docs/PROGRESS.md) 了解做到哪里、验证过什么、下一步是什么。设计文档索引在 [docs/README.md](docs/README.md)。

旧版 SushiBook（场景式粒子动画创作工具）的代码和说明原样保留，见 [docs/legacy/SUSHIBOOK-STUDIO.md](docs/legacy/SUSHIBOOK-STUDIO.md)。
