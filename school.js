const sample = {"teacher": {"id": "teacher", "name": "林老师", "role": "教师", "status": "success"}, "teacher/courses": [{"class_id": "1", "id": "1", "name": "数学"}], "teacher/dashboard_stats": {"status": "success", "unread_msgs": 0, "warnings": [{"course": "数学", "exam": "单元练习 3", "score": "57.0/100.0", "student": "安安"}]}, "teacher/messages": [], "homework": [{"作业ID": 1, "作业内容": "整理本周错题，写出解题思路。", "布置日期": "2026-12-15", "截止日期": "2026-12-17", "课程名称": "数学"}], "class/students": [{"id": "1", "name": "小禾"}, {"id": "2", "name": "安安"}], "course/exams": [{"day": "2026-12-14", "full": 100.0, "name": "单元练习 3"}, {"day": "2026-12-07", "full": 100.0, "name": "单元练习 2"}, {"day": "2026-11-30", "full": 100.0, "name": "单元练习 1"}], "course/attendance": [{"date": "2026-12-14", "id": 3, "name": "小禾", "status": "出勤"}, {"date": "2026-12-07", "id": 2, "name": "小禾", "status": "出勤"}, {"date": "2026-11-30", "id": 1, "name": "小禾", "status": "出勤"}], "course/scores": [{"date": "2026-12-14", "exam": "单元练习 3", "full": 100.0, "id": 6, "name": "安安", "score": 57.0}, {"date": "2026-12-14", "exam": "单元练习 3", "full": 100.0, "id": 5, "name": "小禾", "score": 92.0}, {"date": "2026-12-07", "exam": "单元练习 2", "full": 100.0, "id": 4, "name": "安安", "score": 67.0}, {"date": "2026-12-07", "exam": "单元练习 2", "full": 100.0, "id": 3, "name": "小禾", "score": 85.0}, {"date": "2026-11-30", "exam": "单元练习 1", "full": 100.0, "id": 2, "name": "安安", "score": 77.0}, {"date": "2026-11-30", "exam": "单元练习 1", "full": 100.0, "id": 1, "name": "小禾", "score": 76.0}], "parent": {"id": "parent", "name": "小禾家长", "role": "家长", "status": "success"}, "parent/dashboard": {"attendance": [{"course": "数学", "date": "2026-12-14", "status": "出勤"}, {"course": "数学", "date": "2026-12-07", "status": "出勤"}, {"course": "数学", "date": "2026-11-30", "status": "出勤"}], "homework": [{"assign_date": "2026-12-15", "content": "整理本周错题，写出解题思路。", "course": "数学", "due_date": "2026-12-17", "is_expired": false}], "parent_name": "小禾家长", "scores": [{"class_avg": 74.5, "course_id": "1", "course_name": "数学", "date": "2026-12-14", "exam": "单元练习 3", "full": 100.0, "score": 92.0}, {"class_avg": 76.0, "course_id": "1", "course_name": "数学", "date": "2026-12-07", "exam": "单元练习 2", "full": 100.0, "score": 85.0}, {"class_avg": 76.5, "course_id": "1", "course_name": "数学", "date": "2026-11-30", "exam": "单元练习 1", "full": 100.0, "score": 76.0}], "stats": {"att_rate": "100%", "comp_status": "良好", "comp_val": 89, "hw_count": 1, "last_score": 92.0}, "status": "success", "student_info": {"class_id": "1", "class_name": "七年级一班", "name": "小禾"}}, "parent/messages": []};
const generatedOn = '2026-12-15';
function preview(user, role) {
    document.getElementById('userID').value = user;
    document.getElementById('role').value = role;
    doLogin();
}

async function demoFetch(url, options = {}) {
    const key = url.split('?')[0].slice('/api/'.length);
    if (key === 'login') return Response.json(sample[JSON.parse(options.body).userID]);
    if (key === 'logout') return Response.json({});
    if (options.method === 'POST') {
        return Response.json({status:'error',message:'演示为只读，请下载完整应用进行修改。'}, {status:403});
    }
    const offset = Date.parse(today()) - Date.parse(generatedOn);
    const data = JSON.parse(JSON.stringify(sample[key]), (_, value) => {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
        return new Date(Date.parse(value)+offset).toISOString().slice(0,10);
    });
    return Response.json(data);
}

function escapeHtml(value) {
    const text = document.createElement('span');
    text.textContent = String(value);
    return text.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function localDay(date) {
    return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

async function logout() {
    await demoFetch('/api/logout', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
    location.reload();
}

const API_URL = '/api';
let currentUser = null; let charts = {}; let pDataCache = null;
let currentScoreData = []; let parentScoreData = []; let msgModalInstance = null;
let existingExams = [];
let currentAttDate = new Date();

function forgetPwd() { alert("请联系负责维护本系统的老师。"); }

function openChangePwdModal() {
    document.getElementById('old_pwd').value = '';
    document.getElementById('new_pwd').value = '';
    document.getElementById('confirm_pwd').value = '';
    new bootstrap.Modal(document.getElementById('pwdModal')).show();
}

async function submitChangePwd() {
    const oldP = document.getElementById('old_pwd').value;
    const newP = document.getElementById('new_pwd').value;
    const cfmP = document.getElementById('confirm_pwd').value;

    if(!oldP || !newP || !cfmP) return showToast("请填写完整", "error");
    if(newP !== cfmP) return showToast("两次新密码输入不一致", "error");

    try {
        const res = await demoFetch(`${API_URL}/change_password`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                userID: currentUser.id,
                oldPwd: oldP,
                newPwd: newP
            })
        });
        const d = await res.json();
        if(d.status === 'success') {
            alert("密码修改成功，请重新登录");
            location.reload();
        } else {
            showToast(d.message, 'error');
        }
    } catch(e) {
        showToast("系统错误", 'error');
    }
}

function showToast(msg, type='success') {
    const t = document.getElementById('liveToast');
    document.getElementById('toastMsg').innerText = msg;
    t.classList.remove('bg-primary', 'bg-danger');
    t.classList.add(type === 'error' ? 'bg-danger' : 'bg-primary');
    new bootstrap.Toast(t).show();
}

function initDates() {
    const todayStr = localDay(new Date());
    if(document.getElementById('hw_start_date')) document.getElementById('hw_start_date').value = todayStr;
    if(document.getElementById('score_date')) document.getElementById('score_date').value = todayStr;
    const tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
    if(document.getElementById('hw_due_date')) document.getElementById('hw_due_date').value = localDay(tmr);
}

async function doLogin() {
    const uid=v('userID'); const pwd=v('password'); const role=v('role');
    if(!uid||!pwd) return showToast("请输入账号密码", 'error');
    try {
        const res=await demoFetch(`${API_URL}/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userID:uid,password:pwd,role:role})});
        const d=await res.json();
        if(d.status==='success'){
            currentUser=d;
            document.getElementById('avatar').textContent = d.name.slice(0,1);
            document.querySelectorAll('.school-date').forEach(el => {
                el.textContent = new Date().toLocaleDateString('zh-CN', {year:'numeric', month:'long', day:'numeric', weekday:'long'});
            }); document.getElementById('loginSection').classList.add('d-none');
            if(d.role==='教师'){
                document.getElementById('teacher-dashboard').classList.remove('d-none');
                document.getElementById('t-welcome').innerText=`你好, ${d.name}`;
                initTeacherData(); loadTeacherDashboardStats(); initDates(); checkMsgs();
            }else{
                document.getElementById('parent-dashboard').classList.remove('d-none');
                loadParentData(d.id);
            }
        }else showToast(d.message, 'error');
    } catch(e){console.error(e); showToast("数据库连接失败", 'error');}
}

async function initTeacherData() {
    try {
        const res = await demoFetch(`${API_URL}/teacher/courses?teacherID=${currentUser.id}`);
        const courses = await res.json();
        ['hw_course_select','att_course_select','score_course_select','hw_filter_course','att_filter_course','score_filter_course'].forEach(id=>{
            const el=document.getElementById(id);
            if(el) el.innerHTML = el.options[0].outerHTML + courses.map(c=>`<option value="${escapeHtml(c.id)}" data-class="${escapeHtml(c.class_id)}">${escapeHtml(c.name)} (${escapeHtml(c.class_id)}班)</option>`).join('');
        });
        for (const id of ['att_filter_course','score_filter_course']) {
            if (courses.length) document.getElementById(id).value = courses[0].id;
        }
        loadHomeworkList();
    }catch(e){console.error(e);}
}

async function loadTeacherDashboardStats() {
    const res = await demoFetch(`${API_URL}/teacher/dashboard_stats?teacherID=${currentUser.id}`);
    const d = await res.json();
    if(d.status === 'success') {
        document.getElementById('requests').textContent = d.unread_msgs;
        const dot = document.getElementById('bell-dot');
        if(d.unread_msgs > 0) { dot.classList.remove('d-none'); dot.innerText = ""; } else dot.classList.add('d-none');
        const wDiv = document.getElementById('warning-list');
        if(d.warnings.length === 0) wDiv.innerHTML = '<p class="text-muted small text-center mt-4">暂无预警信息</p>';
        else {
            wDiv.innerHTML = d.warnings.map(w => `<div class="warning-item"><div class="d-flex justify-content-between fw-bold"><span>${escapeHtml(w.student)}</span> <span class="text-danger">${w.score}</span></div><div class="small text-muted">${escapeHtml(w.course)} - ${escapeHtml(w.exam)}</div></div>`).join('');
        }
    }
}

async function loadStudents(sel) {
    const cls = sel.options[sel.selectedIndex].getAttribute('data-class');
    const tgt = document.getElementById(sel.id.replace('course','student'));
    document.getElementById(tgt.id.replace('_select','')).value = '';
    tgt.innerHTML='<option>加载中...</option>';
    const res=await demoFetch(`${API_URL}/class/students?classID=${cls}`);
    const d=await res.json();
    if (sel.options[sel.selectedIndex].getAttribute('data-class') !== cls) return;
    tgt.innerHTML='<option disabled selected>请选择学生...</option>'+d.map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
    if(sel.id === 'score_course_select') loadCourseExams(sel.value);
}

async function loadCourseExams(courseId) {
    const res = await demoFetch(`${API_URL}/course/exams?courseID=${courseId}`);
    existingExams = await res.json();
    const dl = document.getElementById('exam_options');
    dl.innerHTML = existingExams.map(e => `<option value="${escapeHtml(e.name)}">`).join('');
}

document.getElementById('score_exam').addEventListener('input', function() {
    const val = this.value;
    const match = existingExams.find(e => e.name === val && e.day === v('score_date'));
    if(match) document.getElementById('score_full').value = match.full;
});

async function postHomework() {
    const cid=v('hw_course'); const content=v('hw_content');
    const sDate = v('hw_start_date'); const eDate = v('hw_due_date');
    if(!cid||!content||!sDate||!eDate) return showToast("请填写完整", 'error');
    if (!await doPost('/add_homework', {courseID:cid, content:content, assignDate:sDate, dueDate:eDate})) return;
    loadHomeworkList(); document.getElementById('hw_content').value='';
}

async function postAttendance() { await doPost('/add_attendance', {studentID:v('att_student'), courseID:v('att_course'), status:v('att_status'), date:today()}); document.getElementById('att_filter_course').value=v('att_course'); loadClassAttendance(); }
async function postScore() {
    const dateVal = v('score_date');
    if (!dateVal) return showToast("请选择考试日期", 'error');

    let fullVal = v('score_full');
    if(!fullVal) fullVal = 100;

    if (!await doPost('/add_score', {
        studentID:v('score_student'),
        courseID:v('score_course'),
        examName:v('score_exam'),
        score:v('score_val'),
        examDate: dateVal,
        fullScore: fullVal
    })) return;
    document.getElementById('score_filter_course').value = v('score_course');
    loadClassScores(); loadTeacherDashboardStats();
}

async function loadHomeworkList() {
    let url=`${API_URL}/homework?teacherID=${currentUser.id}`;
    const cid=v('hw_filter_course'); if(cid) url+=`&courseID=${cid}`;
    const res=await demoFetch(url); const d=await res.json();
    if (!cid) renderDue('teacher-due', d.map(row => ({
        course: row.课程名称, content: row.作业内容, due_date: row.截止日期
    })));
    document.getElementById('homeworkList').innerHTML=d.map(h=>`<tr><td>${h.作业ID}</td><td>${escapeHtml(h.课程名称)}</td><td>${escapeHtml(h.作业内容)}</td><td>${h.布置日期} ~ ${h.截止日期}</td><td><button class="btn btn-sm btn-link p-0" onclick="openEdit('homework', ${h.作业ID}, this.closest('tr').cells[2].textContent, '${h.截止日期}')">修改</button><button class="btn btn-sm btn-link text-danger p-0 ms-2" onclick="doDelete('homework', ${h.作业ID})">删除</button></td></tr>`).join('');
}

async function loadClassAttendance() {
    const cid=v('att_filter_course'); if(!cid) return;
    const res=await demoFetch(`${API_URL}/course/attendance?courseID=${cid}`); const d=await res.json();
    document.getElementById('attList').innerHTML=d.map(r=>`<tr><td>${r.date}</td><td>${escapeHtml(r.name)}</td><td>${r.status}</td><td><button class="btn btn-sm btn-link p-0" onclick="openEdit('attendance', ${r.id}, '${r.status}')">改</button><button class="btn btn-sm btn-link text-danger p-0 ms-1" onclick="doDelete('attendance', ${r.id})">删</button></td></tr>`).join('');
    let s={'出勤':0,'缺勤':0,'迟到':0,'请假':0}; d.forEach(r=>s[r.status]=(s[r.status]||0)+1);
    renderChart('attChart','pie',{labels:['出勤','缺勤','迟到','请假'],datasets:[{data:[s['出勤'],s['缺勤'],s['迟到'],s['请假']],backgroundColor:['#10b981','#ef4444','#f59e0b','#64748b']}]});
}

async function loadClassScores() {
    const cid=v('score_filter_course'); if(!cid) return;
    const res=await demoFetch(`${API_URL}/course/scores?courseID=${cid}`); currentScoreData = await res.json();
    document.getElementById('scoreList').innerHTML=currentScoreData.map(r=>`<tr><td>${r.date}</td><td>${escapeHtml(r.exam)}</td><td>${escapeHtml(r.name)}</td><td>${r.score}/${r.full}</td><td><button class="btn btn-sm btn-link p-0" onclick="openEdit('score', ${r.id}, '${r.score}', '${r.date}')">改</button><button class="btn btn-sm btn-link text-danger p-0 ms-1" onclick="doDelete('score', ${r.id})">删</button></td></tr>`).join('');
    const exams = [...new Set(currentScoreData.map(i => i.date + ' · ' + i.exam))];
    const sel = document.getElementById('chart_exam_filter');
    if(exams.length > 0) { sel.innerHTML = exams.map(e => `<option value="${escapeHtml(e)}">${escapeHtml(e)}</option>`).join(''); sel.value = exams[0]; updateScoreChart(); }
    else { sel.innerHTML = '<option disabled>无数据</option>'; renderChart('scoreDistChart','bar',{ data:{datasets:[]} }); }
}

function updateScoreChart() {
    const examName = document.getElementById('chart_exam_filter').value;
    const useScaled = document.getElementById('t_scaled').checked;
    if(!examName) return;
    let dataToUse = currentScoreData.filter(d => d.date + ' · ' + d.exam === examName);
    let dist=[0,0,0,0];
    dataToUse.forEach(r=>{
        let val = useScaled ? (r.score / r.full * 100) : r.score;
        if(val<60) dist[0]++; else if(val<75) dist[1]++; else if(val<90) dist[2]++; else dist[3]++;
    });
    renderChart('scoreDistChart','bar',{
        labels:['不及格','及格','良好','优秀'],
        datasets:[{label: useScaled?'人数 (折合百分制)':'人数 (原始分)', data:dist, backgroundColor:['#ef4444','#f59e0b','#3b82f6','#10b981']}],
        options: { scales: { y: { ticks: { stepSize: 1, precision: 0 } } } }
    });
}

async function loadParentData(pid) {
    const res=await demoFetch(`${API_URL}/parent/dashboard?parentID=${pid}`);
    const d=await res.json();
    if(d.status!=='success') return showToast(d.message, 'error');
    renderDue('parent-due', d.homework);
    pDataCache=d; parentScoreData = d.scores;

    document.getElementById('p-name').innerText=d.parent_name;
    document.getElementById('p-student-name').innerText=d.student_info.name;

    document.getElementById('p-student-info').innerText = d.student_info.class_name || `${d.student_info.class_id}班`;

    document.getElementById('p-card-att').innerText=d.stats.att_rate;
    document.getElementById('p-card-hw').innerText=d.stats.hw_count+"项";
    document.getElementById('p-card-score').innerText=typeof d.stats.last_score === "number" ? d.stats.last_score+"分" : d.stats.last_score;
    document.getElementById('p-card-comp').innerText=d.stats.comp_status;
    const courseMap = new Map();
    d.scores.forEach(s => { if (!courseMap.has(s.course_id)) courseMap.set(s.course_id, s.course_name); });
    const sel = document.getElementById('p_score_filter');
    let optionsHtml = '';
    courseMap.forEach((name, id) => { optionsHtml += `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`; });
    sel.innerHTML = optionsHtml || '<option disabled>暂无成绩</option>';
    if (courseMap.size > 0) sel.value = courseMap.keys().next().value;
    renderParentChart();
}

function renderParentChart() {
    const filterVal = document.getElementById('p_score_filter').value;
    const useScaled = document.getElementById('p_scaled').checked;
    if(!parentScoreData.length || !filterVal) return;

    // 这样 Chart.js 的 fill 渲染就不会因为倒序而出错（消除白线）
    let dataToShow = [...parentScoreData].filter(s => s.course_id == filterVal).reverse();

    const labels = dataToShow.map(s => `${s.date.substring(5)} ${s.exam}`);

    // 学生成绩
    const studentData = dataToShow.map(s => {
        let val = useScaled ? (s.score / s.full * 100) : s.score;
        return parseFloat(val.toFixed(1));
    });

    // 班级平均分
    const avgData = dataToShow.map(s => {
        let val = s.class_avg;
        if (useScaled && s.full > 0) val = (val / s.full * 100);
        return parseFloat(val.toFixed(1));
    });

    renderChart('pScoreChart', 'line', {
        labels: labels,
        datasets: [
            {
                label: useScaled?'我的成绩(折合)':'我的成绩(原始)',
                data: studentData,
                borderColor: '#345fb5',
                backgroundColor: 'rgba(52, 95, 181, 0.1)',
                fill: 'origin',
                tension: 0.3
            },
            {
                label: useScaled?'班级平均(折合)':'班级平均(原始)',
                data: avgData,
                borderColor: '#9ca3af',
                backgroundColor: 'transparent',
                borderDash: [5, 5],
                tension: 0.3,
                fill: false
            }
        ],
        options: {
            scales: { y: { ticks: { maxTicksLimit: 6, precision: 1 } } }
        }
    });
}

function getMonday(d) {
    d = new Date(d);
    var day = d.getDay(), diff = d.getDate() - day + (day == 0 ? -6 : 1);
    return new Date(d.setDate(diff));
}
function changeAttWeek(offset) {
    currentAttDate.setDate(currentAttDate.getDate() + (offset * 7));
    renderAttInModal();
}
function renderAttInModal() {
    const monday = getMonday(currentAttDate);
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
    const sStr = localDay(monday);
    const eStr = localDay(sunday);

    document.getElementById('att-week-range').innerText = `${sStr} ~ ${eStr}`;
    const weekData = pDataCache.attendance.filter(r => r.date >= sStr && r.date <= eStr);
    const tbody = document.getElementById('att-week-list');

    if(weekData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted py-4">本周暂无考勤数据</td></tr>';
    } else {
        tbody.innerHTML = weekData.map(r => {
            let clr = '';
            if (r.status === '出勤') clr = 'table-success text-success fw-bold';
            else if (r.status === '迟到') clr = 'table-warning text-warning fw-bold';
            else if (r.status === '缺勤') clr = 'table-danger text-danger fw-bold';
            return `<tr class="${clr}"><td>${r.date}</td><td>${escapeHtml(r.course)}</td><td>${r.status}</td></tr>`;
        }).join('');
    }
}
function renderScoreRows(data) {
    if(data.length === 0) return '<tr><td colspan="4" class="text-center text-muted">暂无数据</td></tr>';
    return data.map(r=>{
        let fail = (r.score < r.full * 0.6) ? 'text-danger fw-bold' : 'text-primary fw-bold';
        return `<tr><td>${r.date}</td><td>${escapeHtml(r.exam)}</td><td>${escapeHtml(r.course_name)}</td><td class="${fail}">${r.score}/${r.full}</td></tr>`;
    }).join('');
}
function filterScoreList(courseName) {
    const allData = pDataCache.scores;
    const filtered = (courseName === 'all') ? allData : allData.filter(s => s.course_name === courseName);
    document.getElementById('p-score-tbody').innerHTML = renderScoreRows(filtered);
}

function showPDetail(t) {
    if (!msgModalInstance) msgModalInstance = new bootstrap.Modal(document.getElementById('commonModal'));
    document.getElementById('m-title').innerText = "详情";
    let h='', d=pDataCache;

    if(t==='att') {
        currentAttDate = new Date();
        h = `
        <div class="d-flex justify-content-between align-items-center mb-3 bg-light p-2 rounded">
            <button class="btn btn-sm btn-outline-secondary" onclick="changeAttWeek(-1)"><i class="bi bi-chevron-left"></i> 上周</button>
            <span class="fw-bold" id="att-week-range">加载中...</span>
            <button class="btn btn-sm btn-outline-secondary" onclick="changeAttWeek(1)">下周 <i class="bi bi-chevron-right"></i></button>
        </div>
        <table class="table align-middle">
            <thead><tr><th>日期</th><th>课程</th><th>状态</th></tr></thead>
            <tbody id="att-week-list"></tbody>
        </table>`;
        document.getElementById('m-body').innerHTML=h;
        renderAttInModal();
    }
    else if(t==='score') {
        const courses = [...new Set(d.scores.map(s => s.course_name))];
        const options = courses.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
        h = `
        <div class="mb-3 d-flex align-items-center">
            <label class="me-2 fw-bold small text-muted">筛选学科:</label>
            <select class="form-select form-select-sm" style="width:150px" onchange="filterScoreList(this.value)">
                <option value="all">全部学科</option>
                ${options}
            </select>
        </div>
        <div style="max-height:400px; overflow-y:auto">
            <table class="table table-hover">
                <thead><tr><th>日期</th><th>考试</th><th>课程</th><th>分数/满分</th></tr></thead>
                <tbody id="p-score-tbody">${renderScoreRows(d.scores)}</tbody>
            </table>
        </div>`;
        document.getElementById('m-body').innerHTML=h;
    }
    else if(t==='hw') {
        h = '<div class="list-group gap-2">'; if(d.homework.length === 0) h += '<div class="text-center text-muted p-4">暂无作业</div>';
        d.homework.forEach(r => {
            const exp = r.is_expired ? 'expired' : '';
            h += `<div class="list-group-item hw-list-item ${exp} p-3 border-0 shadow-sm"><div class="d-flex justify-content-between align-items-center"><div><div class="fw-bold mb-1">${escapeHtml(r.course)}</div><div class="small">${escapeHtml(r.content)}</div></div><div class="text-end" style="min-width: 160px;"><span class="date-info small text-muted"><i class="bi bi-clock me-1"></i>${r.assign_date} ~ ${r.due_date}</span>${r.is_expired ? '<span class="expired-badge badge bg-secondary fw-normal">已截止</span>' : ''}</div></div></div>`;
        }); h += '</div>';
        document.getElementById('m-body').innerHTML=h;
    }
    else if(t==='comp') {
        h=`<div class="text-center p-5"><h1 class="display-1 text-primary fw-bold">${d.stats.comp_val}</h1><p>综合评分</p><span class="badge bg-success fs-5">${d.stats.comp_status}</span></div>`;
        document.getElementById('m-body').innerHTML=h;
    }

    if(t !== 'att') msgModalInstance.show();
    else msgModalInstance.show();
}

async function showParentMsgHistory() {
    if (!msgModalInstance) msgModalInstance = new bootstrap.Modal(document.getElementById('commonModal'));
    document.getElementById('m-title').innerText = "沟通记录历史";
    try {
        const res = await demoFetch(`${API_URL}/parent/messages?parentID=${currentUser.id}`);
        const list = await res.json();
        let h = '<div class="list-group list-group-flush">';
        if(!list || list.length === 0) h += '<div class="p-4 text-center text-muted">暂无记录</div>';
        else {
            list.forEach(m => {
                const badge = m.is_read ? '<span class="badge bg-success">老师已读</span>' : '<span class="badge bg-secondary">待阅读</span>';
                h += `<div class="list-group-item d-flex justify-content-between align-items-center py-3"><div><small class="text-muted d-block">${m.date}</small> <span class="fw-bold">已发起沟通请求</span></div>${badge}</div>`;
            });
        }
        h += '</div>'; document.getElementById('m-body').innerHTML = h;
    } catch (e) {
        document.getElementById('m-body').innerHTML = '<div class="text-center text-danger p-4">加载失败，请重试</div>';
    }
    msgModalInstance.show();
}

async function doPost(u,d){const r=await demoFetch(API_URL+u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}); const j=await r.json(); showToast(j.message, j.status==='error'?'error':'success'); return r.ok;}
async function doDelete(type, id) { if(!confirm("确定删除？")) return; await doPost('/delete_item', {type:type, id:id}); if(type==='homework') loadHomeworkList(); if(type==='attendance') loadClassAttendance(); if(type==='score') {loadClassScores(); loadTeacherDashboardStats();} }
function openEdit(type, id, val1, val2) {
    const m = new bootstrap.Modal(document.getElementById('editModal'));
    document.getElementById('edit_id').value = id; document.getElementById('edit_type').value = type;
    const input1 = document.getElementById('edit_val_1'); const wrap2 = document.getElementById('edit_field_2_wrap');
    input1.value = val1;
    if (type === 'homework' || type === 'score') { wrap2.classList.remove('d-none'); document.getElementById('edit_val_2').value = val2; }
    else wrap2.classList.add('d-none');
    m.show();
}
async function submitEdit() {
    const type = document.getElementById('edit_type').value; let payload = {type:type, id:document.getElementById('edit_id').value};
    const v1 = document.getElementById('edit_val_1').value; const v2 = document.getElementById('edit_val_2').value;
    if(type === 'homework') { payload.content=v1; payload.dueDate=v2; }
    else if (type === 'score') { payload.score=v1; payload.date=v2; }
    else payload.status=v1;
    if (!await doPost('/update_item', payload)) return; bootstrap.Modal.getInstance(document.getElementById('editModal')).hide();
    if(type==='homework') loadHomeworkList(); if(type==='attendance') loadClassAttendance(); if(type==='score') {loadClassScores(); loadTeacherDashboardStats();}
}
async function pSendMsg(){await doPost('/parent/send_msg',{pid:currentUser.id});}
function exportData(type) {
    return showToast('请下载完整应用导出报表');
    let cid = type === 'homework' ? document.getElementById('hw_filter_course').value : document.getElementById(type === 'attendance' ? 'att_filter_course' : 'score_filter_course').value;
    window.open(`${API_URL}/teacher/export?teacherID=${currentUser.id}&type=${type}&courseID=${cid}`);
}

async function checkMsgs(){
    try {
        const res = await demoFetch(`${API_URL}/teacher/messages?teacherID=${currentUser.id}`);
        const l = await res.json();
        currentUser.msgs = l;
        if(l && l.length > 0) document.getElementById('bell-dot').classList.remove('d-none');
        else document.getElementById('bell-dot').classList.add('d-none');
    } catch(e) { console.error(e); }
}

async function showMsgModal() {
    if (!msgModalInstance) msgModalInstance = new bootstrap.Modal(document.getElementById('commonModal'));
    document.getElementById('m-title').innerText = "新沟通请求";
    document.getElementById('m-body').innerHTML = '<div class="text-center py-4"><div class="spinner-border text-primary" role="status"></div><p class="mt-2 text-muted">正在刷新消息...</p></div>';
    msgModalInstance.show();
    await checkMsgs();
    const list = currentUser.msgs || [];
    if (list.length === 0) {
        document.getElementById('m-body').innerHTML = '<div class="text-center py-4 text-muted"><p class="mb-0">暂无新消息</p></div>';
    } else {
        document.getElementById('m-body').innerHTML = list.map(i => `
            <div class="alert alert-light border shadow-sm d-flex justify-content-between align-items-center mb-2 fade-in">
                <div>
                    <div class="fw-bold text-primary">${escapeHtml(i.text)}</div>
                    <small class="text-muted">${i.date}</small>
                </div>
                <button class="btn btn-sm btn-outline-primary rounded-pill px-3" onclick="readMsg(${i.id})">
                    标记已读
                </button>
            </div>`).join('');
    }
}

async function readMsg(id){
    await demoFetch(`${API_URL}/teacher/read_msg`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({msgID:id})});
    await checkMsgs();
    showMsgModal();
    loadTeacherDashboardStats();
}

function v(id){return document.getElementById(id).value;}
function today(){return localDay(new Date());}
function renderChart(id, t, d) {
    if (charts[id]) charts[id].destroy();
    const opts = d.options || {};
    opts.maintainAspectRatio = false;
    opts.plugins = { legend: { position: 'bottom' } };
    charts[id] = new Chart(document.getElementById(id), { type: t, data: d, options: opts });
}
function showPanel(id,btn){
    if (id === 'home') {
        document.getElementById('hw_filter_course').value = '';
        loadHomeworkList();
        loadTeacherDashboardStats();
        checkMsgs();
    }
    if (id === 'score') loadClassScores();
    if (id === 'attendance') loadClassAttendance();
    document.querySelectorAll('[id^="t-panel"]').forEach(el => el.classList.add('d-none'));
    document.getElementById('t-panel-'+id).classList.remove('d-none');
    document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
    btn.classList.add('active');
}

function openPanel(name) {
    const panels = ['home','homework','attendance','score'];
    showPanel(name, document.querySelectorAll('.sidebar .nav-link')[panels.indexOf(name)]);
}

function renderDue(target, tasks) {
    const active = tasks.filter(row => row.due_date >= today())
        .sort((a,b) => a.due_date.localeCompare(b.due_date));
    const list = document.getElementById(target);
    list.replaceChildren();
    if (!active.length) {
        list.textContent = '目前没有未截止的作业';
        return;
    }
    for (const task of active.slice(0,4)) {
        const row = document.createElement('article');
        const title = document.createElement('strong');
        const due = document.createElement('time');
        const description = document.createElement('p');
        title.textContent = task.course;
        due.textContent = (task.due_date === today() ? '今天' : task.due_date.slice(5)) + ' 截止';
        description.textContent = task.content;
        row.append(title, due, description);
        list.append(row);
    }
}
