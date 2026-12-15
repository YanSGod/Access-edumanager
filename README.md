# 知行家校 · Access-edumanager

这是一个从 Access 数据库课程作业演进而来的家校协同系统。教师可以发布作业、记录考勤和成绩，家长可以查看孩子的学习进展，向班主任发起沟通请求。两个入口共用一份数据。

新版使用 Python 3.10+、Flask 和 SQLite。原版 [Sample.accdb](Sample.accdb) 保留在仓库中，便于对照学习。默认演示使用独立生成的虚构数据。

## 本地体验

在项目根目录执行以下命令。Windows 也可以双击 `one-click launch.bat`。

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python app.py
```

macOS 和 Linux 请将后两行的解释器改为 `.venv/bin/python`。打开 [本地工作台](http://127.0.0.1:5000/)，选择身份后登录。首次启动创建 `instance/school.sqlite`，之后保留修改。

| 身份 | 演示账号 | 演示密码 | 可以试试 |
| --- | --- | --- | --- |
| 教师 | teacher | Demo2026! | 打开成绩管理，查看数学单元练习的分布，发布一项作业 |
| 家长 | parent | Demo2026! | 查看小禾的作业和成绩走势，向班主任发起沟通请求 |

退出家长账号，重新以教师身份登录即可查看沟通请求。教师标记已读后，家长可在历史记录中查看状态。沟通模块只记录请求和已读状态。

## 两个工作台

**教师端**把待处理沟通、近期作业和低于满分 60% 的成绩放在首页。通过快捷入口发布作业、记录考勤或录入成绩。各管理页可按课程筛选并导出 CSV。

**家长端**按截止日期列出近期作业，折线图对照个人成绩与同场班级均分。点击出勤率查看每周记录，点击最近成绩查看各次考试明细。

页面使用[校园插画](static/campus.svg)和响应式布局。窄屏下导航切换为横排，成绩表可在卡片内左右滑动。

## 为什么拆表

旧成绩表给每名学生都保存了一遍考试名称、日期和满分。如果一次考试有两种满分，班级平均分就失去了可比性。新版把考试单独建表，成绩只关联考试、学生和得分。**同课程、同名、不同日期**的考试独立统计。

```mermaid
erDiagram
    accounts ||--o{ guardians : monitors
    students ||--o{ guardians : linked
    classes ||--o{ students : includes
    accounts ||--o{ classes : leads
    accounts ||--o{ courses : teaches
    subjects ||--o{ courses : offered
    classes ||--o{ courses : takes
    courses ||--o{ exams : holds
    exams ||--o{ scores : has
    students ||--o{ scores : earns
    courses ||--o{ homework : assigns
    courses ||--o{ attendance : tracks
    students ||--o{ attendance : attends
    guardians ||--o{ messages : requests
    accounts ||--o{ messages : receives
```

- 账号统一保存姓名和密码哈希。监护关系单独维护，允许多位家长关联同一名学生。家长页面默认展示按 ID 排序的第一名关联学生。
- 学科和授课安排分开。同一学科可以由不同教师在不同班级开课。
- 每人每场考试限一条成绩，每人每课程每天限一条考勤。请假不计入出勤率分母，迟到计作到课。
- 综合分取各场折百分后的平均成绩的 70% 和出勤率的 30%。缺少其中一项时显示暂无评价。未截止作业数按截止日期统计，系统没有采集提交情况。

表结构、索引、视图和约束见 [schema.sql](schema.sql)。

## 从 Access 导入

在 Windows 上安装与 Python 位数一致的 Microsoft Access ODBC 驱动，关闭正在编辑的数据库。建议使用副本。以下命令生成独立数据库，不覆盖已有文件。

```powershell
.\.venv\Scripts\python -m pip install -r requirements-access.txt
.\.venv\Scripts\python database.py --access Sample.accdb --output instance/imported.sqlite
$env:SCHOOL_DB = "instance/imported.sqlite"
.\.venv\Scripts\python app.py
```

导入后使用原库账号登录。关闭服务并执行 `Remove-Item Env:SCHOOL_DB` 后重新启动即可切回默认库。

仓库样例的 6 条成绩归入 5 场考试。8 条考勤中 7 条进入正式表，另 1 条的学生和课程属于不同班级。导入器将该行保存在待核对表中，不计入报表。可用 SQLite 客户端查询。

```sql
SELECT source, source_id, reason, original_json FROM migration_review;
```

若同一场考试满分不一致、出现重复成绩或外键错误，导入会停止并清理未完成的新库。请在源库副本中核对后重新导入。旧库与新库之间没有双向同步。

## 验证与使用范围

```powershell
.\.venv\Scripts\python -m unittest -v
node --check static/school.js
```

测试使用临时数据库。Node.js 只用于检查脚本语法。页面通过 CDN 加载 Bootstrap、图标和 Chart.js，完整显示需要联网。

本项目适合本机教学演示。服务仅监听回环地址，重启后会话失效。演示账号公开，原 Access 文件仍包含原有账号字段。请勿使用真实学生资料、上传个人数据库或直接对公网开放。

## 原课程作业署名

© 2026 YanSGod 河南大学教育学部
