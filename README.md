# 我们的日子

NFC 卡使用[原有网址](https://hhhjy03.github.io/letter/)。网页保持奶油色和玫瑰色的原版布局。对好暗号后，先看两条规矩和天数，再往下读。

![暗号页](preview-gate.jpg)

## 修改内容

常用文字和日期在 [js/data.js](js/data.js)。改引号里的内容，保留引号、括号和逗号即可。

| 内容 | 字段 |
| --- | --- |
| 名字、暗号、提示和两条规矩 | `her.name`、`riddle`、`gateHint`、`cover` |
| 相识日、试试的日子、正式日期、生日月日 | `us.met`、`us.trial`、`us.official`、`us.herBirthday` |
| 六张小卡的图、标题、打开后的一句话 | `photos` 里的 `src`、`caption`、`note` |
| 语录、纪念日、数字卡、人物卡 | `quotes`、`milestones`、`facts`、`stats` |
| 语音信箱、日记、刮刮卡、页尾爱心 | `voices`、`diary`、`scratch`、`hiddenLine` |
| 从正式日期起可以展开的附笺 | `extra.title`、`extra.text` |

![小卡预览](preview.jpg)

要换成合照，将可公开展示的图片放到 `assets/photos/`，然后将对应条目的 `src` 改成例如 `assets/photos/01.jpg`，同步改动标题和短句。点开小卡可以左右滑动，也支持方向键和 Esc。

将自己的录音放在 `assets/audio/`，在指定条目的 `audio` 中填好相对路径。留空时点播放会尝试用设备的中文语音朗读，文字依然可读。

## 预览与更新

- 本地双击 `index.html` 查看暗号页。在文件地址后加 `?edit` 可以跳过暗号，临时试放照片。刷新后临时照片会消失。
- 本地加 `?preview=official` 可以预演约定日期当天 17 点的附笺。线上忽略这些本地预览参数。
- 线上会在当前标签页的会话中记住暗号。若要再次测试暗号，请使用新的无痕窗口。
- 网页没有构建步骤。确认要发布的文件后，推送到仓库的 `main` 分支。原 NFC 网址继续有效。

网站与仓库是公开的。暗号仅用于互动，知道文件路径的人可以直接读取内容。请勿加入私密材料或未经同意公开的照片、录音。
