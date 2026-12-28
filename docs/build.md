# 构建与验证

从仓库根目录运行。先按 [README](../README.md) 建立虚拟环境并安装应用依赖。以下为 Windows PowerShell 示例。

```powershell
.\.venv\Scripts\python -m pip install pyinstaller==6.22.3 playwright pillow
.\.venv\Scripts\python -m unittest -v
.\.venv\Scripts\python tools/demo.py
.\.venv\Scripts\python tools/check_ui.py
.\.venv\Scripts\python tools/gallery.py
.\tools\portable.ps1
.\.venv\Scripts\python tools/check_portable.py
```

- 演示生成器在临时目录创建虚构数据，导出到 `build/pages`。只将这个静态目录的内容发布到 `gh-pages`。中英文页面的标题、摘要、站点地图和分享图由 `tools/demo.py` 生成。预览脚本使用浏览器本地数据，成绩簿使用 sessionStorage 临时保存考试和分数，其他操作只读。
- 截图测试使用已安装的 Microsoft Edge 无头模式，依次检查成绩簿、日期筛选、跨端同步、家长首页和手机宽度，输出到 `docs/images`。
- 打包脚本会重新生成 `dist/Zhixing`、ZIP 和 `SHA256SUMS.txt`。请在别处解压使用，避免下次构建覆盖本地记录。验证脚本校验 ZIP 后在临时目录解压，启动服务、录入新考试并核对家长端成绩与均分。
- 前端依赖为 Bootstrap 5.3.3（含 Popper）、Bootstrap Icons 1.11.3 和 Chart.js 4.4.9（含 @kurkle/color）。发布时保留 [第三方许可](../static/vendor)。
