<p align="center">
  <a href="https://md.wangruofeng007.com/"><img src="public/ink.svg" width="68" height="68" alt="简墨"></a>
</p>

<h1 align="center">简墨</h1>

<p align="center">
  在浏览器里写 Markdown，实时预览排版。<br>无需注册，草稿自动保存在本机。
</p>

<p align="center">
  <a href="https://md.wangruofeng007.com/"><img src="https://img.shields.io/badge/Markdown-Web-117865?style=flat-square" alt="Markdown 网页编辑器"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Vite-7-646CFF?style=flat-square" alt="Vite 7"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-51635F?style=flat-square" alt="MIT 许可证"></a>
</p>

<p align="center">
  <strong><a href="https://md.wangruofeng007.com/">在线写作</a></strong> ·
  <a href="#使用指南">使用指南</a> ·
  <a href="#快捷键">快捷键</a> ·
  <a href="#本地开发">开发</a>
</p>

<a href="https://md.wangruofeng007.com/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/split-dark.webp">
    <img src="docs/images/split-light.webp" width="100%" alt="简墨分栏模式。左侧编辑《山间手记》的 Markdown 源码，右侧实时预览图片、引用和列表。">
  </picture>
</a>

## 使用指南

点击左上角文件名旁的箭头，选择「新建文档」。点击文件名即可改名。

- **文章属性**　在文首用两行 `---` 包住 YAML Front Matter。预览顶部可折叠查看标题、日期、标签和自定义字段。无文件名的文本导入时优先用 `title` 命名，下载保留原始属性。未闭合或格式错误的属性块按普通 Markdown 显示。
- **粘贴导入**　复制 Markdown 源码后，点工具栏或文件菜单中的「粘贴导入」。浏览器无法读取剪贴板时，在弹窗中手动粘贴。也可以在预览区按 `⌘ V` 或 `Ctrl V` 导入整篇文档。在源码区粘贴文字会插入光标处或替换选区。
- **拖拽导入**　把外部选中的 Markdown 文本或单个 `.md`、`.markdown`、`.txt` 文件拖到页面。也可以复制文件后在页面粘贴，或点「打开」选择文件。导入前如有自己的草稿，可取消或先下载备份。

- **分栏预览**　左右两栏默认同步滚动，可在工具栏关闭。拖动分隔线调整宽度，双击恢复等宽。
- **快速排版**　选中文字后用工具栏设置格式。写列表时按 `Enter` 继续下一项，在空白项再按一次退出列表。
- **专注写作**　在底栏调整字号、行号和预览字体。点右下角的专注模式按钮隐藏工具栏，按 `Esc` 返回。
- **手机编辑**　在顶部切换编辑和预览，点「⋯」展开排版工具。明暗主题可以在文件菜单里切换。

> **编辑不会自动改写原文件。** 点击「下载 MD」另存为 Markdown 文件。当前浏览器在[主站](https://md.wangruofeng007.com/)和[备用站](https://rf-md-editor.pages.dev/)各保留一份草稿，两站不共享。换设备、换浏览器或清理数据前，请先下载备份。

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/find-replace.webp" width="100%" alt="在深色模式下查找「老码头」，高亮显示三处匹配中的第二处。"><br>
      <strong>查找替换</strong><br>
      选中词语后查找，逐处或全部替换。
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/checklist.webp" width="100%" alt="预览区已勾选「下载离线地图」，左侧源码同步显示为已完成。"><br>
      <strong>任务清单</strong><br>
      在预览中勾选任务，源码同步更新。
    </td>
  </tr>
</table>

## 快捷键

| 操作 | macOS | Windows / Linux |
| --- | --- | --- |
| 打开文件 | `⌘ O` | `Ctrl O` |
| 下载文件 | `⌘ S` | `Ctrl S` |
| 查找替换 | `⌘ F` | `Ctrl F` |
| 跳到替换框 | `⌥ ⌘ F` | `Ctrl H` |
| 加粗 | `⌘ B` | `Ctrl B` |
| 斜体 | `⌘ I` | `Ctrl I` |
| 插入链接 | `⌘ K` | `Ctrl K` |
| 行内代码 | `⌘ E` | `Ctrl E` |
| 专注模式 | `⌘ Shift F` | `Ctrl Shift F` |

在查找框按 `Enter` 找下一处，按 `Shift Enter` 回到上一处。点 `Aa` 区分大小写，按 `Esc` 关闭面板。

在替换框按 `Enter` 修改当前项，留空即可删除匹配内容。「全部替换」可以一次撤销。

## 本地开发

推荐使用 Node.js 22.12 或更高版本。

```sh
git clone https://github.com/wangruofeng/md-editor.git
cd md-editor
npm ci
npm run dev
```

打开终端显示的本地地址。运行 `npm test` 执行测试，`npm run build` 生成静态站点。Cloudflare Pages 从 `main` 分支构建，发布目录为 `dist/`。

### 目录结构

```text
├── index.html       Vite 页面入口
├── src/
│   ├── main.js      应用入口与界面交互
│   ├── editor/      文档导入、排版、源码高亮、查找替换和实时预览
│   ├── styles/      编辑器和预览样式
│   └── samples/     示例文档与旧版示例（用于识别未修改的草稿）
├── public/          图标和示例插图
├── tests/           自动化测试
└── docs/images/     README 截图
```

简墨是纯前端应用，源码高亮取自 feishu2wx，预览使用 markdown-it。预览禁用原始 HTML，文档中的外链图片会向对应网站发起请求。

[MIT 许可证](LICENSE) · © 2026 feishu2wx Contributors
