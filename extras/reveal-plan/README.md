# 定位方案文件（可选）

普通网页和离线 HTML 可以下载 JSON。要让 Chrome 或 Edge 在下载完成后自动打开资源管理器或 Finder，可在使用规划器的电脑上加载此扩展。

1. 解压离线包，保留 `reveal-plan` 文件夹。
2. 在 Chrome 打开 `chrome://extensions`，或在 Edge 打开 `edge://extensions`，启用开发者模式。
3. 点「加载已解压的扩展程序」，选择含 `manifest.json` 的 `reveal-plan` 文件夹。
4. 在「我的方案」点「在资源管理器中显示」或「在 Finder 中显示」。每次都会导出一份新文件。若浏览器要求选位置，保存后才会定位。普通「导出 JSON」不触发定位。

扩展使用 [downloads 权限](https://developer.chrome.com/docs/extensions/reference/api/downloads/)，这项权限允许读取和管理下载记录。代码在下载完成时查询该下载的元数据，只对匹配专用 MIME、Blob 地址和文件名后缀的下载请求系统显示位置。其他网页也能生成相同标记。扩展不读取文件内容、不执行文件、不上传数据。可随时在扩展管理页移除。

不安装扩展也能使用规划器。点击定位后，从浏览器的下载列表选择刚导出的文件，点击文件夹图标即可。Safari 可在下载列表中点击放大镜。浏览器内的副本与导出的 JSON 各自独立。
