# 简墨

[在线写作](https://md.wangruofeng007.com/) · [Cloudflare Pages 备用入口](https://rf-md-editor.pages.dev/)

简墨是一款纯前端 Markdown 编辑器。源码高亮取自 feishu2wx，预览使用 markdown-it。无需注册，正文保存在当前浏览器。

## 写作

- 点击文档名即可改名。点旁边的下拉箭头可以新建文档、打开文件或重新载入示例。
- 桌面端可切换编辑、分栏和预览。拖动分隔线调整宽度，双击恢复等宽。分栏默认双向同步滚动，可在工具栏关闭。
- 选中文字后使用工具栏排版。列表回车续写，空项再按回车结束。预览中勾选任务会同步修改源码。
- 点放大镜查找 Markdown 源码，默认忽略大小写。选中文字时会自动带入查找框。按 Enter 或 Shift + Enter 切换下一个或上一个匹配，按 Esc 关闭。
- 在替换框按 Enter 替换当前项，留空即删除。点击「全部替换」一次修改全部匹配，可一次撤销。
- 在底栏调整字号、行号和预览字体，或开启专注模式。按 Esc 退出专注模式。
- 手机端在顶部切换编辑和预览，点「⋯」展开更多工具，文件菜单内可切换明暗主题。

| 操作 | macOS | Windows / Linux |
| --- | --- | --- |
| 查找替换 | ⌘ F | Ctrl F |
| 定位到替换框 | ⌥ ⌘ F | Ctrl H |
| 打开文件 | ⌘ O | Ctrl O |
| 下载 Markdown | ⌘ S | Ctrl S |
| 加粗、斜体 | ⌘ B、⌘ I | Ctrl B、Ctrl I |
| 插入链接 | ⌘ K | Ctrl K |
| 行内代码 | ⌘ E | Ctrl E |
| 专注模式 | ⌘ Shift F | Ctrl Shift F |

每个域名在当前浏览器中只保存一份本地草稿。更换设备、切换站点或清理浏览器数据前，请先下载备份。预览禁用原始 HTML，外链图片会向对应网站发起请求。

## 开发

使用 Node.js 22.12 或更高版本，运行 `npm ci` 安装依赖，`npm run dev` 本地开发，`npm test` 运行测试，`npm run build` 构建。Cloudflare Pages 从 `main` 分支构建并发布 `dist` 目录。
