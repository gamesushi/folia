# 写书指南

面向作者。这里只写**已经实现并测试过**的写法；尚在设计中的内容见 [CONTENT-FORMAT.md](CONTENT-FORMAT.md)。

## 一本书的目录

```
books/我的书/
  book.yaml            书名、章节顺序、音效
  chapters/001.md      每章一个 Markdown 文件
  entities/*.yaml      人物、地点、物品，每个条目一个文件，可分子目录
  assets/              图片与音频
```

最快的做法是复制 `books/letters-in-the-forest` 再改。然后：

1. 在 `vite.config.ts` 的 `booksPlugin([...])` 中加入新目录。
2. 把 `index.html` 里 `reader-book` 的值改成新目录名，它决定默认打开哪本书。

同一个网站可以放多本书，用 `?book=目录名` 打开指定的一本。目录名只能用英文字母、数字、`-` 和 `_`。

## book.yaml

```yaml
format: enhanced-book
formatVersion: "0.1"

book:
  id: demo.letters-in-the-forest   # 必填。发布后不要改，读者的进度和书签靠它识别
  title: 林间来信                   # 必填
  language: zh-CN                  # 必填。中文、日文书的扉页会竖排
  version: 1.0.0
  author: 作者
  description: 显示在扉页的一句话

reading:
  defaultTheme: parchment          # light / parchment / dark

chapters:                          # 按这里的顺序显示
  - id: chapter-001                # 发布后不要改
    source: chapters/001.md
  - id: chapter-002
    source: chapters/002.md
    title: 目录里的短标题           # 可选，默认取章节文件的一级标题

sounds:                            # 可选
  spell-cast:
    source: assets/audio/spell-cast.wav
```

## 正文

普通 Markdown：标题、段落、**加粗**、*强调*、~~删除线~~、链接、引用、有序与无序列表、图片、行内代码、代码块、分隔线。

- 每章以一个一级标题 `#` 开头，章内小节用 `##`。
- 中文段落可以在源文件里随意换行，显示时不会多出空格。
- 图片单独成段时显示为插图，引号里的文字是图注：`![替代文字](../assets/images/a.svg "图注")`。只能使用本书 `assets/` 里的文件。
- 链接到另一章：`[第一章](001.md)`。外部链接只接受 `https`、`http`、`mailto`。

不支持：表格、脚注、原始 HTML（会当作普通文字显示；`<!-- 注释 -->` 会被忽略）。

## 增强标注

写法是 `[显示的文字]{属性="值"}`，`]` 和 `{` 之间不能有空格，整个标注写在一行内，属性值用英文直引号。

| 想要的效果 | 写法 |
|---|---|
| 知识卡片 | `[林遥]{ref="character/linyao"}` |
| 注音 | `[凤凰]{ruby="fèng huáng"}` |
| 火焰 | `[明火]{fx="fire"}` |
| 火焰加音效 | `[明火]{fx="fire" sound="spell-cast"}` |
| 只有音效 | `[钟声]{sound="bell"}` |
| 卡片加注音 | `[林遥]{ref="character/linyao" ruby="lín yáo"}` |

**注音规则**

- 音节用空格分开，数量与汉字相同时逐字标注；标点不算：`[明火，起]{ruby="míng huǒ qǐ"}`。
- 只写一个音节串时标在整个词上，适合假名：`[今日]{ruby="きょう"}`。
- 阅读器不会自动猜测多音字，以你写的为准。

**限制**

- 音效默认关闭。只有音效的文字，在读者开启音效之前看起来与普通文字一样。
- 一处文字不能既开卡片又放特效；卡片和特效也不能放在链接里。
- 注音文字内部不能再加粗或强调，把格式写在外面：`**[凤凰]{ruby="fèng huáng"}**`。
- 想原样显示方括号时写 `\[文字]`。

## 知识条目

```yaml
id: character/linyao        # 正文 ref 使用的名字
type: character             # character 人物 / location 地点 / item 物品
name: 林遥
aliases: [小信使]
summary: 一两句话的简介。
portrait: assets/images/linyao.png   # 可选
portraitAlt: 图片的文字描述
facts:
  - label: 差事
    value: 扫院子、补邮袋，偶尔送信
relations:
  - target: location/huique
    label: 当差的地方
```

读者可能在任何时候点开任何条目，目前没有防剧透功能，不要在条目里写后文才揭晓的内容。

## 检查

```bash
npm run book:check                       # 检查 books/ 下全部书籍
npm run book:check -- books/我的书
npm run -s book:check -- --json          # 供脚本或 AI 工具读取
npm run book:check -- --strict           # 有警告也返回失败
```

- **错误**：书无法生成，例如章节文件不存在。构建会停止。
- **警告**：某个标注或资源无效，文字照常显示。构建继续。

## 改动已发布的书

读者的位置记录的是“哪一章、哪一段、第几个字”，不是页码。

| 改动 | 读者的进度与书签 |
|---|---|
| 增加、删除、移动其他段落 | 不受影响 |
| 给旧文字补注音、卡片、特效 | 不受影响 |
| 修改读者正停留的那一段 | 按原文片段找回；找不到时回到同序号的段落 |
| 修改 `book.id` 或章节 `id` | 该书或该章的记录失效 |
