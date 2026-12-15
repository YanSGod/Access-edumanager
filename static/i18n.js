const english = (() => {
    let lang = new URL(location.href).searchParams.get('lang');
    try { lang ||= localStorage.getItem('zhixing.lang'); } catch {}
    return lang === 'en' || (lang !== 'zh' && !navigator.language.startsWith('zh'));
})();
const locale = english ? 'en-US' : 'zh-CN';
document.documentElement.lang = locale;
const words = {
    "知行 · 家校协同": "Zhixing · Home & School",
    "操作成功": "Success",
    "知行家校": "Zhixing",
    "登录工作台": "Sign in",
    "账号 ID": "Account ID",
    "请输入您的ID": "Enter your ID",
    "密码": "Password",
    "请输入密码": "Enter password",
    "身份角色": "Role",
    "我是教师": "Teacher",
    "我是家长": "Parent",
    "忘记密码?": "Forgot password?",
    "立即登录": "Sign in",
    "成绩簿": "Gradebook",
    "日程": "Agenda",
    "作业管理": "Homework",
    "考勤管理": "Attendance",
    "成绩管理": "Assessments",
    "修改密码": "Password",
    "退出系统": "Sign out",
    "打开沟通记录": "Open messages",
    "成绩簿课程": "Gradebook course",
    "保存成绩": "Save grades",
    "正在录入": "Editing",
    "下一处漏填": "Next blank",
    "撤销": "Undo",
    "还原本列": "Reset column",
    "Enter 下一位　 Shift + Enter 上一位　 支持粘贴一列": "Enter moves down · Shift + Enter moves up · Paste a column",
    "新建考试、修改记录与导出 →": "Add assessments, edit grades or export →",
    "作业日程": "Homework calendar",
    "发布作业": "Assign homework",
    "全部日期": "All dates",
    "筛选课程": "Filter by course",
    "全部课程": "All courses",
    "前七天": "Previous 7 days",
    "回到本周": "This week",
    "后七天": "Next 7 days",
    "选择作业截止日": "Choose a due date",
    "班级动态": "Class updates",
    "沟通请求": "Contact requests",
    "成绩提醒": "Grade alerts",
    "得分低于满分的 60%": "Below 60%",
    "查看成绩单": "View grades",
    "发布新作业": "New assignment",
    "选择课程": "Course",
    "请选择...": "Choose…",
    "布置日期": "Assigned",
    "截止日期": "Due",
    "作业内容": "Assignment",
    "输入作业详情...": "Describe the assignment…",
    "发布": "Assign",
    "作业列表": "Assignments",
    "导出报表": "Export CSV",
    "课程": "Course",
    "内容": "Assignment",
    "起止日期": "Assigned – due",
    "操作": "Actions",
    "录入成绩": "Record a grade",
    "1. 课程": "1. Course",
    "2. 学生": "2. Student",
    "请先选课程...": "Choose a course first…",
    "3. 考试名称 (自动匹配满分)": "3. Assessment (auto-fills maximum)",
    "输入或选择考试...": "Enter or choose a title…",
    "满分": "Maximum",
    "得分": "Score",
    "实际得分": "Points earned",
    "考试日期": "Date",
    "成绩单": "Grades",
    "选班级...": "Choose class…",
    "导出": "Export",
    "日期": "Date",
    "考试": "Assessment",
    "姓名": "Name",
    "分数/满分": "Score / max",
    "班级成绩分布": "Grade distribution",
    "原始分": "Points",
    "折合分": "Percent",
    "录入考勤": "Take attendance",
    "1. 选择课程": "1. Course",
    "2. 选择学生": "2. Student",
    "状态": "Status",
    "出勤": "Present",
    "缺勤": "Absent",
    "迟到": "Late",
    "请假": "Excused",
    "提交": "Submit",
    "考勤记录": "Attendance log",
    "退出登录": "Sign out",
    "的学习周报": "’s weekly report",
    "摄影 MART PRODUCTION / Pexels": "Photo by MART PRODUCTION / Pexels",
    "图纸上的圆规和直尺": "Compass and ruler on drawing paper",
    "接下来要交的作业": "Upcoming assignments",
    "查看全部": "View all",
    "单元成绩": "Assessment results",
    "选择学科": "Choose subject",
    "百分制": "Percent",
    "蓝条为个人成绩，黑线为同场班级均分。每条的总长度代表该场满分。": "Blue bars show individual scores. The black mark shows the class average. Each full bar represents the maximum score.",
    "出勤率": "Attendance",
    "作业": "Homework",
    "最近成绩": "Latest grade",
    "综合评价": "Overall",
    "家校沟通": "Contact teacher",
    "向班主任发起沟通请求，查看已读状态": "Request a conversation and check whether the teacher has read your request.",
    "查看记录": "History",
    "请求沟通": "Request a call",
    "旧密码": "Current password",
    "新密码（至少 8 位）": "New password (8+ characters)",
    "确认新密码": "Confirm password",
    "确认修改": "Change password",
    "详情": "Details",
    "修改信息": "Edit record",
    "内容/分数/状态": "Content / score / status",
    "日期设置": "Date",
    "保存修改": "Save changes",
    "体验版 · 虚构数据": "Demo · Sample data",
    "教师端": "Teacher",
    "家长端": "Parent",
    "还有未保存的成绩，确定放弃修改？": "Discard unsaved grades?",
    "保存到本次演示": "Save in this tab",
    "保存并同步家长端": "Save & share with families",
    "本列已全部录入": "All scores entered",
    "暂无授课班级": "No classes assigned",
    "正在读取成绩…": "Loading grades…",
    "暂无考试，请在“成绩管理”录入首条成绩。": "Enter a grade in Assessments to start.",
    "无法读取成绩，请重新打开成绩簿。": "Could not load grades. Reopen the gradebook.",
    "请核对": "Check",
    "已修改": "Edited",
    "已保存": "Saved",
    "待录入": "Missing",
    "学生": "Student",
    "录入状态": "Status",
    "未粘贴。请检查列数、剩余行数和分数范围。": "Paste failed. Check the columns, remaining rows and score range.",
    "保存结果未确认，请检查连接后重新核对。": "Save unconfirmed. Check your connection and review the grades.",
    "至": " – ",
    "今天": "Today",
    "明天": "Tomorrow",
    "暂无其他待交作业": "No other upcoming assignments",
    "请联系负责维护本系统的老师。": "Contact your school administrator.",
    "请填写完整": "Complete all fields.",
    "两次新密码输入不一致": "Passwords do not match.",
    "密码修改成功，请重新登录": "Password changed. Sign in again.",
    "系统错误": "Something went wrong.",
    "请输入账号密码": "Enter your ID and password.",
    "数据库连接失败": "Could not connect to the database.",
    "暂无预警信息": "No grade alerts",
    "加载中...": "Loading…",
    "请选择学生...": "Choose a student…",
    "请选择考试日期": "Choose an assessment date.",
    "修改": "Edit",
    "删除": "Delete",
    "改": "Edit",
    "删": "Delete",
    "无数据": "No data",
    "不及格": "Below 60%",
    "及格": "Pass",
    "良好": "Good",
    "优秀": "Excellent",
    "需关注": "Needs support",
    "人数 (折合百分制)": "Students (percent)",
    "人数 (原始分)": "Students (points)",
    "暂无成绩": "No grades",
    "暂时还没有成绩记录": "No grades recorded yet.",
    "本周暂无考勤数据": "No attendance records this week",
    "暂无数据": "No data",
    "上周": "Previous",
    "下周": "Next",
    "筛选学科:": "Subject",
    "全部学科": "All subjects",
    "暂无作业": "No assignments",
    "已截止": "Past due",
    "综合评分": "Overall score",
    "沟通记录历史": "Contact history",
    "暂无记录": "No records",
    "老师已读": "Read",
    "待阅读": "Unread",
    "已发起沟通请求": "Contact requested",
    "加载失败，请重试": "Could not load. Try again.",
    "确定删除？": "Delete this record?",
    "新沟通请求": "Contact requests",
    "正在刷新消息...": "Refreshing…",
    "暂无新消息": "No new messages",
    "标记已读": "Mark read",
    "当前范围内没有待截止的作业": "No assignments due in this period",
    "浏览器禁止临时保存": "Browser storage unavailable.",
    "已在本标签页保存，切换家长端查看小禾的成绩": "Saved in this tab. Open Parent to see Xiaohe’s grade.",
    "演示为只读，请下载完整应用进行修改。": "Read-only demo. Download the app to make changes.",
    "请下载完整应用导出报表": "Download the app to export reports.",
    "没有找到可操作的记录": "Record unavailable.",
    "分数应为非负数": "Enter a non-negative score.",
    "请重新登录": "Sign in again.",
    "当前身份无权访问": "Access denied.",
    "请检查日期、分数和同场考试满分": "Check the date, score and maximum.",
    "记录重复或数据无效，请检查满分、日期和考勤状态": "Duplicate or invalid entry. Check the maximum, date and attendance.",
    "请核对账号、密码和身份": "Check your ID, password and role.",
    "已退出": "Signed out",
    "原密码不正确": "Incorrect current password.",
    "新密码至少需要 8 位": "Use at least 8 characters.",
    "密码已修改，请重新登录": "Password changed. Sign in again.",
    "没有要保存的分数": "No changes to save.",
    "请核对学生和课程": "Check student and course.",
    "分数超出范围，本次未保存": "Score out of range. Nothing saved.",
    "成绩已发生变化，请重新加载后核对。本次未保存": "Grades changed. Reload before saving again.",
    "作业已发布": "Assignment posted.",
    "请选择本班学生": "Choose a student in this class.",
    "暂无评价": "No rating",
    "已向班主任发送沟通请求": "Request sent to the teacher."
};

function tr(value) {
    if (!english || typeof value !== 'string') return value;
    if (Object.hasOwn(words, value)) return words[value];
    return value.replace(/^已保存 ([0-9]+) 条成绩$/, 'Grades saved · $1')
        .replace(/^家长请求沟通 · /, 'Contact requested · ');
}

// Only the original template is translated here. Dynamic labels use tr()
// at the rendering site so that user-entered content stays untouched.
if (english) {
    document.querySelectorAll('#att_status option').forEach(o => o.value = o.textContent);
    const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement.matches('script,style')) continue;
        const label = node.data.trim();
        if (label && Object.hasOwn(words,label)) node.data = node.data.replace(label, words[label]);
    }
    for (const attr of ['placeholder','aria-label','alt','title']) {
        document.querySelectorAll('['+attr+']').forEach(el => el.setAttribute(attr,tr(el.getAttribute(attr))));
    }
}
const demoMode = document.body.classList.contains('demo');
for (const host of document.querySelectorAll(demoMode ? '.demo-ribbon' : '.login-right,.sidebar .mt-5,.family-head')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'language';
    button.textContent = english ? '中文' : 'English';
    button.lang = english ? 'zh' : 'en';
    button.onclick = () => {
        if (!book.canLeave()) return;
        const url = new URL(location.href);
        const next = english ? 'zh' : 'en';
        url.searchParams.set('lang', next);
        try {
            localStorage.setItem('zhixing.lang',next);
            if (!demoMode && currentUser) sessionStorage.setItem('resumeDashboard','1');
        } catch {}
        location.replace(url);
    };
    host.insertBefore(button, demoMode ? host.lastElementChild : null);
}
