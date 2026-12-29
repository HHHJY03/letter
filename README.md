# 广州来信

一张珠江夜景明信片，拆开是一封信。NFC 卡始终使用同一个[网页地址](https://hhhjy03.github.io/letter/)。页面用 HTML、CSS、JavaScript 实现，不需要安装依赖或启动构建工具。

![明信片封面](preview-gate.jpg)

## 先看一遍

- 双击 `index.html` 可以直接看正文。此时相册有一个本地试放按钮，选择照片只对当前页面有效。
- 在本地地址后加 `?preview=cover`，可以试完整的拆信流程。
- 在本地地址后加 `?preview=official`，可以预演约定日期当天 17 点的附笺。这个参数不改变实际时间，在网络访问时也不生效。
- 在线上，同一标签页刷新会记住拆信状态。右上角的「合上信」清除本次记录，再看时重新对暗号。

![约会明信片预览](preview.jpg)

## 改内容

打开 [js/data.js](js/data.js)，改引号里的字，保留引号、方括号和逗号。正文每个字符串是一段。新加的文字若没有对应字形，浏览器会使用本机字体。

| 想改什么 | 改哪个字段 |
| --- | --- |
| 收件人、封面问句、暗号和提示 | `her`、`cover`、`riddle`、`gateHint` |
| 信的正文、落款、心愿灯 | `letter.paragraphs`、`letter.signature`、`letter.wish` |
| 到约定日期才出现的附笺 | `extra.title`、`extra.body` |
| 约会明信片、合照 | `dates`、`photos` |
| 相识、约定日期、生日月日 | `us` |
| 纪念日、日记、关于你 | `milestones`、`diary`、`facts`、`stats` |
| 小纸条、信箱、刮刮卡、三下爱心 | `quotes`、`voices`、`scratch`、`hiddenLine` |

### 放照片

把要公开展示的照片复制到 `assets/photos/`，最好压到长边 1600 像素左右。把下面这样的条目写进 `photos` 数组，或者把现有示例前面的两条斜线去掉。

```js
photos: [
  { src: 'assets/photos/01.jpg', caption: '一起散步', alt: '江边的两个人' },
],
```

相册为空时在线上自动隐藏。约会明信片另放在 `assets/art/`，不会挤掉合照。点任意一张可以看大图，左右滑动或用方向键切换，按 Esc 关闭。

### 放自己的声音

把可公开的录音放入 `assets/audio/`。在 `voices` 里把某一条改成下面的格式。

```js
{ title: '晚安', text: '今天辛苦了。', audio: 'assets/audio/goodnight.m4a' },
```

没有录音时，信箱标注「设备朗读」，只有点击后才尝试调用浏览器的中文朗读功能。读不出声音仍可以看文字。

## 发布

检查本地效果，确认只提交需要公开的文件，再将改动推送到这个仓库的 `main`。GitHub Pages 部署完成后，NFC 卡仍指向原地址，无需重新写入。

网页和仓库内容可以被公开读取。暗号只用于拆信互动，知道文件地址的人仍可直接读到内容。请勿放入敏感信息、私人录音或未经同意公开的照片。

## 字体

手写标题使用 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng)，正文使用 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 的字形子集。字体随网页加载，授权文件在 [assets/fonts](assets/fonts/)。
