# 简墨

[在线体验](https://rf-md-editor.pages.dev/) · [源码](https://github.com/wangruofeng/md-editor)
纯前端 Markdown 编辑器。复用 feishu2wx 的源码高亮，使用 markdown-it 实时预览，支持分栏、单栏、快捷排版、复制源码和本地文件导入下载。

浏览器只保存一份本地草稿。清理站点数据会删除草稿，请用 Ctrl / ⌘ + S 下载备份。预览禁用原始 HTML，外链图片会请求对应网站。

使用 Node.js 22.12 以上版本，运行 `npm ci` 和 `npm run dev` 开发。Cloudflare Pages 从 main 分支运行 `npm run build`，发布 dist 目录。
