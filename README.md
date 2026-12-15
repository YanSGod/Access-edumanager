[![知行家校 · 点击进入在线演示](docs/images/grades.png)](https://yansgod.github.io/Access-edumanager/?lang=zh)

[![Python](https://img.shields.io/badge/Python-3.10%2B-315ba6)](requirements.txt) [![Flask](https://img.shields.io/badge/Flask-3.1-243b68)](app.py) [![SQLite](https://img.shields.io/badge/SQLite-本地存储-436db3)](schema.sql) [![MIT](https://img.shields.io/badge/License-MIT-315ba6)](LICENSE)

**[在线体验](https://yansgod.github.io/Access-edumanager/?lang=zh)** · **[下载 Windows 便携版](https://github.com/YanSGod/Access-edumanager/releases/download/v2.2.0/Zhixing-Windows-x64.zip)** · [版本说明](https://github.com/YanSGod/Access-edumanager/releases) · [English](README.en.md) · [英文演示](https://yansgod.github.io/Access-edumanager/?lang=en)

# 知行家校

知行家校是一款供教师和家长使用的 Web 应用。教师在班级里发布作业、记录考勤和成绩，家长登录后就能看到孩子的作业截止日期、每周出勤记录和各科成绩走势。

**试一试**　打开[在线成绩簿](https://yansgod.github.io/Access-edumanager/?lang=zh)，把小禾的分数从 92 改为 97，点击「保存到本次演示」，再切到「家长端」看周报的变化。演示只在当前标签页临时保存虚构成绩，其他写入操作请使用本地版。

教师可按 Enter 连续录入，用 Shift + Enter 回到上一位，或从电子表格粘贴一列分数。粘贴时会跳过空白格，零分会保留。点「下一处漏填」检查遗漏，确认后一次保存整列修改。家长端会显示已保存的成绩。

已有数据库可直接使用。新建考试时，先在「成绩管理」录入第一位学生的分数，再回到「成绩簿」继续录入。

![教师日程、成绩簿与家长学习周报](docs/images/tour.gif)

<details>
<summary>查看高清截图和手机布局</summary>

| 教师工作台 | 家长学习概览 |
| --- | --- |
| ![教师端](docs/images/teacher.png) | ![家长端](docs/images/parent.png) |

[成绩管理大图](docs/images/grades.png)

<img src="docs/images/mobile.png" width="300" alt="手机宽度下的家长工作台">

</details>

## 功能一览

| 场景 | 教师端 | 家长端 |
| --- | --- | --- |
| 作业 | 发布作业，在七天日历中查看截止安排 | 按截止日期查看近期作业和历史安排 |
| 考勤 | 登记出勤、迟到、请假或缺勤，查看班级统计 | 按周查看孩子每天的到课情况 |
| 成绩 | 录入考试成绩，查看分数分布和低于满分 60% 的记录 | 查看本次考试与班级均分的差值，切换原始分和百分制 |
| 家校沟通 | 查看家长的沟通请求并标记已读 | 向班主任发起沟通请求，查看处理状态 |

教师还可以按课程筛选作业、考勤和成绩记录，导出 CSV 报表。

## 本地体验

### Windows 便携版

下载上方的 x64 压缩包，完整解压到可写目录，双击 `Zhixing.exe`。浏览器会自动打开，使用期间请保留控制台窗口。无需安装 Python。

| 身份 | 演示账号 | 演示密码 |
| --- | --- | --- |
| 教师 | `teacher` | `Demo2026!` |
| 家长 | `parent` | `Demo2026!` |

### Python

准备好 **Python 3.10 或更高版本**。应用使用 Flask 和 SQLite，首次启动会自动创建演示数据库，无需安装 Access。页面样式、图标和图表随应用提供，安装依赖后可以离线使用。

Windows 用户可直接双击 `one-click launch.bat`。也可以在项目根目录运行以下命令。

**Windows PowerShell**

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python app.py
```

**macOS / Linux**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

### Docker

```sh
docker build -t zhixing .
docker run --rm -p 127.0.0.1:5000:8080 -v zhixing-data:/school/instance zhixing
```

使用 Python 或 Docker 启动后，打开 [本地工作台](http://127.0.0.1:5000/)，使用上表账号登录。

**第一次体验可以从发布作业开始。** 用教师账号给数学课发布一项明天截止的作业。退出后切换到家长账号，在「作业安排」里就能看到刚发布的内容。点击「最近成绩」还能查看小禾每次单元练习的得分。

> 演示数据为虚构数据，修改会保存在本机。演示账号和密码公开，请勿录入真实学生信息或将演示服务直接开放到公网。

[数据关系图、统计规则与 Access 导入指南](docs/database.md) · [数据库表结构](schema.sql)

[构建与验证](docs/build.md) · [MIT 许可证](LICENSE) · [第三方许可](static/vendor)

代码采用 MIT 许可。周报配图由 [MART PRODUCTION](https://www.pexels.com/photo/close-up-of-a-compass-on-a-paper-with-graphs-8472938/) 拍摄，适用 [Pexels 许可](https://www.pexels.com/license/)。

---

© 2026 YanSGod 河南大学教育学部
