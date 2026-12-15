# 数据模型与 Access 导入

[返回项目首页](../README.md)

## 数据关系

一门课程对应一个班级、一门学科和一位任课教师。课程、考试名称和日期共同确定一场考试。满分保存在考试表中，个人成绩通过考试 ID 关联到同一场考试。计算班级均分时，只统计该场已录入的成绩。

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

表结构、索引、视图和约束见 [schema.sql](../schema.sql)。

## 从 Access 导入

以下命令在项目根目录执行。请先按首页说明创建虚拟环境。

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

## 运行测试

```powershell
.\.venv\Scripts\python -m unittest -v
node --check static/school.js
```

测试使用临时数据库。Node.js 只用于检查脚本语法。
