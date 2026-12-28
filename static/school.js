function escapeHtml(value) {
    const text = document.createElement('span');
    text.textContent = String(value);
    return text.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function localDay(date) {
    return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

async function logout() {
    if (!book.canLeave()) return;
    await fetch('/api/logout', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
    location.reload();
}

const API_URL = '/api';
let currentUser = null; let charts = {}; let pDataCache = null;
let currentScoreData = []; let parentScoreData = []; let msgModalInstance = null;
let existingExams = [];
let currentAttDate = new Date();

function forgetPwd() { alert(tr("请联系负责维护本系统的老师。")); }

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

    if(!oldP || !newP || !cfmP) return showToast(tr("请填写完整"), "error");
    if(newP !== cfmP) return showToast(tr("两次新密码输入不一致"), "error");

    try {
        const res = await fetch(`${API_URL}/change_password`, {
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
            alert(tr("密码修改成功，请重新登录"));
            location.reload();
        } else {
            showToast(d.message, 'error');
        }
    } catch(e) {
        showToast(tr("系统错误"), 'error');
    }
}

function showToast(msg, type='success') {
    const t = document.getElementById('liveToast');
    document.getElementById('toastMsg').innerText = tr(msg);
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
    if(!uid||!pwd) return showToast(tr("请输入账号密码"), 'error');
    try {
        const res=await fetch(`${API_URL}/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userID:uid,password:pwd,role:role})});
        const d=await res.json();
        if(d.status==='success'){
            enterDashboard(d);
        }else showToast(d.message, 'error');
    } catch(e){console.error(e); showToast(tr("数据库连接失败"), 'error');}
}

async function initTeacherData() {
    try {
        const res = await fetch(`${API_URL}/teacher/courses?teacherID=${currentUser.id}`);
        const courses = await res.json();
        ['hw_course_select','att_course_select','score_course_select','hw_filter_course','att_filter_course','score_filter_course'].forEach(id=>{
            const el=document.getElementById(id);
            if(el) el.innerHTML = el.options[0].outerHTML + courses.map(c=>`<option value="${escapeHtml(c.id)}" data-class="${escapeHtml(c.class_id)}">${escapeHtml(c.name)} (${escapeHtml(c.class_id)}${english?"":"班"})</option>`).join('');
        });
        for (const id of ['att_filter_course','score_filter_course']) {
            if (courses.length) document.getElementById(id).value = courses[0].id;
        }
        book.init(courses);
        loadHomeworkList();
    }catch(e){console.error(e);}
}

async function loadTeacherDashboardStats() {
    const res = await fetch(`${API_URL}/teacher/dashboard_stats?teacherID=${currentUser.id}`);
    const d = await res.json();
    if(d.status === 'success') {
        document.getElementById('requests').textContent = d.unread_msgs;
        const dot = document.getElementById('bell-dot');
        if(d.unread_msgs > 0) { dot.classList.remove('d-none'); dot.innerText = ""; } else dot.classList.add('d-none');
        const wDiv = document.getElementById('warning-list');
        if(d.warnings.length === 0) wDiv.innerHTML = `<p class="text-muted small text-center mt-4">${tr('暂无预警信息')}</p>`;
        else {
            wDiv.innerHTML = d.warnings.map(w => `<div class="warning-item"><div class="d-flex justify-content-between fw-bold"><span>${escapeHtml(w.student)}</span> <span class="text-danger">${w.score}</span></div><div class="small text-muted">${escapeHtml(w.course)} - ${escapeHtml(w.exam)}</div></div>`).join('');
        }
    }
}

async function loadStudents(sel) {
    const cls = sel.options[sel.selectedIndex].getAttribute('data-class');
    const tgt = document.getElementById(sel.id.replace('course','student'));
    document.getElementById(tgt.id.replace('_select','')).value = '';
    tgt.innerHTML=`<option>${tr('加载中...')}</option>`;
    const res=await fetch(`${API_URL}/class/students?classID=${cls}`);
    const d=await res.json();
    if (sel.options[sel.selectedIndex].getAttribute('data-class') !== cls) return;
    tgt.innerHTML=`<option disabled selected>${tr('请选择学生...')}</option>`+d.map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
    if(sel.id === 'score_course_select') loadCourseExams(sel.value);
}

async function loadCourseExams(courseId) {
    const res = await fetch(`${API_URL}/course/exams?courseID=${courseId}`);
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
    if(!cid||!content||!sDate||!eDate) return showToast(tr("请填写完整"), 'error');
    if (!await doPost('/add_homework', {courseID:cid, content:content, assignDate:sDate, dueDate:eDate})) return;
    loadHomeworkList(); document.getElementById('hw_content').value='';
}

async function postAttendance() { await doPost('/add_attendance', {studentID:v('att_student'), courseID:v('att_course'), status:v('att_status'), date:today()}); document.getElementById('att_filter_course').value=v('att_course'); loadClassAttendance(); }
async function postScore() {
    const dateVal = v('score_date');
    if (!dateVal) return showToast(tr("请选择考试日期"), 'error');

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
    const res=await fetch(url); const d=await res.json();
    if (!cid) renderDue('teacher-due', d.map(row => ({
        course: row.课程名称, content: row.作业内容, due_date: row.截止日期
    })));
    document.getElementById('homeworkList').innerHTML=d.map(h=>`<tr><td>${h.作业ID}</td><td>${escapeHtml(h.课程名称)}</td><td>${escapeHtml(h.作业内容)}</td><td>${h.布置日期} ~ ${h.截止日期}</td><td><button class="btn btn-sm btn-link p-0" onclick="openEdit('homework', ${h.作业ID}, this.closest('tr').cells[2].textContent, '${h.截止日期}')">${tr('修改')}</button><button class="btn btn-sm btn-link text-danger p-0 ms-2" onclick="doDelete('homework', ${h.作业ID})">${tr('删除')}</button></td></tr>`).join('');
}

async function loadClassAttendance() {
    const cid=v('att_filter_course'); if(!cid) return;
    const res=await fetch(`${API_URL}/course/attendance?courseID=${cid}`); const d=await res.json();
    document.getElementById('attList').innerHTML=d.map(r=>`<tr><td>${r.date}</td><td>${escapeHtml(r.name)}</td><td>${tr(r.status)}</td><td><button class="btn btn-sm btn-link p-0" onclick="openEdit('attendance', ${r.id}, '${r.status}')">${tr('改')}</button><button class="btn btn-sm btn-link text-danger p-0 ms-1" onclick="doDelete('attendance', ${r.id})">${tr('删')}</button></td></tr>`).join('');
    let s={'出勤':0,'缺勤':0,'迟到':0,'请假':0}; d.forEach(r=>s[r.status]=(s[r.status]||0)+1);
    renderChart('attChart','pie',{labels:['出勤','缺勤','迟到','请假'].map(tr),datasets:[{data:[s['出勤'],s['缺勤'],s['迟到'],s['请假']],backgroundColor:['#10b981','#ef4444','#f59e0b','#64748b']}]});
}

async function loadClassScores() {
    const cid=v('score_filter_course'); if(!cid) return;
    const res=await fetch(`${API_URL}/course/scores?courseID=${cid}`); currentScoreData = await res.json();
    document.getElementById('scoreList').innerHTML=currentScoreData.map(r=>`<tr><td>${r.date}</td><td>${escapeHtml(r.exam)}</td><td>${escapeHtml(r.name)}</td><td>${r.score}/${r.full}</td><td><button class="btn btn-sm btn-link p-0" onclick="openEdit('score', ${r.id}, '${r.score}', '${r.date}')">${tr('改')}</button><button class="btn btn-sm btn-link text-danger p-0 ms-1" onclick="doDelete('score', ${r.id})">${tr('删')}</button></td></tr>`).join('');
    const exams = [...new Set(currentScoreData.map(i => i.date + ' · ' + i.exam))];
    const sel = document.getElementById('chart_exam_filter');
    if(exams.length > 0) { sel.innerHTML = exams.map(e => `<option value="${escapeHtml(e)}">${escapeHtml(e)}</option>`).join(''); sel.value = exams[0]; updateScoreChart(); }
    else { sel.innerHTML = `<option disabled>${tr('无数据')}</option>`; renderChart('scoreDistChart','bar',{ data:{datasets:[]} }); }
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
        labels:[tr('不及格'),tr('及格'),tr('良好'),tr('优秀')],
        datasets:[{label: useScaled?tr('人数 (折合百分制)'):tr('人数 (原始分)'), data:dist, backgroundColor:['#ef4444','#f59e0b','#3b82f6','#10b981']}],
        options: { scales: { y: { ticks: { stepSize: 1, precision: 0 } } } }
    });
}

async function loadParentData(pid) {
    const res=await fetch(`${API_URL}/parent/dashboard?parentID=${pid}`);
    const d=await res.json();
    if(d.status!=='success') return showToast(d.message, 'error');
    renderReport(d.homework);
    pDataCache=d; parentScoreData = d.scores;

    document.getElementById('p-name').innerText=d.parent_name;
    document.getElementById('p-student-name').innerText=d.student_info.name;

    document.getElementById('p-student-info').innerText = d.student_info.class_name || `${d.student_info.class_id}${english?"":"班"}`;

    document.getElementById('p-card-att').innerText=d.stats.att_rate;
    document.getElementById('p-card-hw').innerText=d.stats.hw_count+(english?'':'项');
    document.getElementById('p-card-score').innerText=typeof d.stats.last_score === "number" ? d.stats.last_score+(english?' pts':'分') : tr(d.stats.last_score);
    document.getElementById('p-card-comp').innerText=tr(d.stats.comp_status);
    const courseMap = new Map();
    d.scores.forEach(s => { if (!courseMap.has(s.course_id)) courseMap.set(s.course_id, s.course_name); });
    const sel = document.getElementById('p_score_filter');
    let optionsHtml = '';
    courseMap.forEach((name, id) => { optionsHtml += `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`; });
    sel.innerHTML = optionsHtml || `<option disabled>${tr('暂无成绩')}</option>`;
    if (courseMap.size > 0) sel.value = courseMap.keys().next().value;
    renderParentChart();
}

function renderParentChart() {
    const filterVal = document.getElementById('p_score_filter').value;
    const useScaled = document.getElementById('p_scaled').checked;
    if(!parentScoreData.length || !filterVal) {
        el('plot').replaceChildren();
        el('report-legend').textContent = '';
        document.getElementById('progress-note').textContent = tr('暂时还没有成绩记录');
        return;
    }
    const subject = el('p_score_filter').selectedOptions[0].textContent;
    el('report-legend').textContent = subject+' · '+tr(useScaled ? '百分制' : '原始分');

    const dataToShow = parentScoreData.filter(s => s.course_id === filterVal).reverse();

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

    const last = studentData.at(-1);
    const diff = +(last - avgData.at(-1)).toFixed(1);
    document.getElementById('progress-note').textContent = !dataToShow.length ? tr('暂无成绩') :
        english ? dataToShow.at(-1).exam+' · '+last+' pts · '+(diff === 0 ? 'At class average' : Math.abs(diff)+' pts '+(diff>0?'above':'below')+' class average') :
        `${dataToShow.at(-1).exam} · ${last} 分　${diff === 0 ? '与班级平均分持平' : (diff > 0 ? '高于' : '低于') + '班级平均分 ' + Math.abs(diff) + ' 分'}`;
    renderBars(dataToShow, studentData, avgData);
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
        tbody.innerHTML = `<tr><td colspan="3" class="text-center text-muted py-4">${tr('本周暂无考勤数据')}</td></tr>`;
    } else {
        tbody.innerHTML = weekData.map(r => {
            let clr = '';
            if (r.status === '出勤') clr = 'table-success text-success fw-bold';
            else if (r.status === '迟到') clr = 'table-warning text-warning fw-bold';
            else if (r.status === '缺勤') clr = 'table-danger text-danger fw-bold';
            return `<tr class="${clr}"><td>${r.date}</td><td>${escapeHtml(r.course)}</td><td>${tr(r.status)}</td></tr>`;
        }).join('');
    }
}
function renderScoreRows(data) {
    if(data.length === 0) return `<tr><td colspan="4" class="text-center text-muted">${tr('暂无数据')}</td></tr>`;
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
    document.getElementById('m-title').innerText = tr("详情");
    let h='', d=pDataCache;

    if(t==='att') {
        currentAttDate = new Date();
        h = `
        <div class="d-flex justify-content-between align-items-center mb-3 bg-light p-2 rounded">
            <button class="btn btn-sm btn-outline-secondary" onclick="changeAttWeek(-1)"><i class="bi bi-chevron-left"></i> ${tr('上周')}</button>
            <span class="fw-bold" id="att-week-range">${tr('加载中...')}</span>
            <button class="btn btn-sm btn-outline-secondary" onclick="changeAttWeek(1)">${tr('下周')} <i class="bi bi-chevron-right"></i></button>
        </div>
        <table class="table align-middle">
            <thead><tr><th>${tr('日期')}</th><th>${tr('课程')}</th><th>${tr('状态')}</th></tr></thead>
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
            <label class="me-2 fw-bold small text-muted">${tr('筛选学科:')}</label>
            <select class="form-select form-select-sm" style="width:150px" onchange="filterScoreList(this.value)">
                <option value="all">${tr('全部学科')}</option>
                ${options}
            </select>
        </div>
        <div style="max-height:400px; overflow-y:auto">
            <table class="table table-hover">
                <thead><tr><th>${tr('日期')}</th><th>${tr('考试')}</th><th>${tr('课程')}</th><th>${tr('分数/满分')}</th></tr></thead>
                <tbody id="p-score-tbody">${renderScoreRows(d.scores)}</tbody>
            </table>
        </div>`;
        document.getElementById('m-body').innerHTML=h;
    }
    else if(t==='hw') {
        h = `<div class="list-group gap-2">`; if(d.homework.length === 0) h += `<div class="text-center text-muted p-4">${tr('暂无作业')}</div>`;
        d.homework.forEach(r => {
            const exp = r.is_expired ? 'expired' : '';
            h += `<div class="list-group-item hw-list-item ${exp} p-3 border-0 shadow-sm"><div class="d-flex justify-content-between align-items-center"><div><div class="fw-bold mb-1">${escapeHtml(r.course)}</div><div class="small">${escapeHtml(r.content)}</div></div><div class="text-end" style="min-width: 160px;"><span class="date-info small text-muted"><i class="bi bi-clock me-1"></i>${r.assign_date} ~ ${r.due_date}</span>${r.is_expired ? `<span class="expired-badge badge bg-secondary fw-normal">${tr('已截止')}</span>` : ''}</div></div></div>`;
        }); h += '</div>';
        document.getElementById('m-body').innerHTML=h;
    }
    else if(t==='comp') {
        h=`<div class="text-center p-5"><h1 class="display-1 text-primary fw-bold">${d.stats.comp_val}</h1><p>${tr('综合评分')}</p><span class="badge bg-success fs-5">${tr(d.stats.comp_status)}</span></div>`;
        document.getElementById('m-body').innerHTML=h;
    }

    if(t !== 'att') msgModalInstance.show();
    else msgModalInstance.show();
}

async function showParentMsgHistory() {
    if (!msgModalInstance) msgModalInstance = new bootstrap.Modal(document.getElementById('commonModal'));
    document.getElementById('m-title').innerText = tr("沟通记录历史");
    try {
        const res = await fetch(`${API_URL}/parent/messages?parentID=${currentUser.id}`);
        const list = await res.json();
        let h = '<div class="list-group list-group-flush">';
        if(!list || list.length === 0) h += `<div class="p-4 text-center text-muted">${tr('暂无记录')}</div>`;
        else {
            list.forEach(m => {
                const badge = m.is_read ? `<span class="badge bg-success">${tr('老师已读')}</span>` : `<span class="badge bg-secondary">${tr('待阅读')}</span>`;
                h += `<div class="list-group-item d-flex justify-content-between align-items-center py-3"><div><small class="text-muted d-block">${m.date}</small> <span class="fw-bold">${tr('已发起沟通请求')}</span></div>${badge}</div>`;
            });
        }
        h += '</div>'; document.getElementById('m-body').innerHTML = h;
    } catch (e) {
        document.getElementById('m-body').innerHTML = `<div class="text-center text-danger p-4">${tr('加载失败，请重试')}</div>`;
    }
    msgModalInstance.show();
}

async function doPost(u,d){const r=await fetch(API_URL+u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}); const j=await r.json(); showToast(j.message, j.status==='error'?'error':'success'); return r.ok;}
async function doDelete(type, id) { if(!confirm(tr("确定删除？"))) return; await doPost('/delete_item', {type:type, id:id}); if(type==='homework') loadHomeworkList(); if(type==='attendance') loadClassAttendance(); if(type==='score') {loadClassScores(); loadTeacherDashboardStats();} }
function openEdit(type, id, val1, val2) {
    const m = new bootstrap.Modal(document.getElementById('editModal'));
    document.getElementById('edit_id').value = id; document.getElementById('edit_type').value = type;
    const input1 = document.getElementById('edit_val_1'); const wrap2 = document.getElementById('edit_field_2_wrap');
    input1.value = type === 'attendance' ? tr(val1) : val1;
    if (type === 'homework' || type === 'score') { wrap2.classList.remove('d-none'); document.getElementById('edit_val_2').value = val2; }
    else wrap2.classList.add('d-none');
    m.show();
}
async function submitEdit() {
    const type = document.getElementById('edit_type').value; let payload = {type:type, id:document.getElementById('edit_id').value};
    const v1 = document.getElementById('edit_val_1').value; const v2 = document.getElementById('edit_val_2').value;
    if(type === 'homework') { payload.content=v1; payload.dueDate=v2; }
    else if (type === 'score') { payload.score=v1; payload.date=v2; }
    else payload.status=['出勤','缺勤','迟到','请假'].find(x=>tr(x).toLowerCase()===v1.trim().toLowerCase()) || v1;
    if (!await doPost('/update_item', payload)) return; bootstrap.Modal.getInstance(document.getElementById('editModal')).hide();
    if(type==='homework') loadHomeworkList(); if(type==='attendance') loadClassAttendance(); if(type==='score') {loadClassScores(); loadTeacherDashboardStats();}
}
async function pSendMsg(){await doPost('/parent/send_msg',{pid:currentUser.id});}
function exportData(type) {
    let cid = type === 'homework' ? document.getElementById('hw_filter_course').value : document.getElementById(type === 'attendance' ? 'att_filter_course' : 'score_filter_course').value;
    window.open(`${API_URL}/teacher/export?teacherID=${currentUser.id}&type=${type}&courseID=${cid}`);
}

async function checkMsgs(){
    try {
        const res = await fetch(`${API_URL}/teacher/messages?teacherID=${currentUser.id}`);
        const l = await res.json();
        currentUser.msgs = l;
        if(l && l.length > 0) document.getElementById('bell-dot').classList.remove('d-none');
        else document.getElementById('bell-dot').classList.add('d-none');
    } catch(e) { console.error(e); }
}

async function showMsgModal() {
    if (!msgModalInstance) msgModalInstance = new bootstrap.Modal(document.getElementById('commonModal'));
    document.getElementById('m-title').innerText = tr("新沟通请求");
    document.getElementById('m-body').innerHTML = `<div class="text-center py-4"><div class="spinner-border text-primary" role="status"></div><p class="mt-2 text-muted">${tr('正在刷新消息...')}</p></div>`;
    msgModalInstance.show();
    await checkMsgs();
    const list = currentUser.msgs || [];
    if (list.length === 0) {
        document.getElementById('m-body').innerHTML = `<div class="text-center py-4 text-muted"><p class="mb-0">${tr('暂无新消息')}</p></div>`;
    } else {
        document.getElementById('m-body').innerHTML = list.map(i => `
            <div class="alert alert-light border shadow-sm d-flex justify-content-between align-items-center mb-2 fade-in">
                <div>
                    <div class="fw-bold text-primary">${escapeHtml(tr(i.text))}</div>
                    <small class="text-muted">${i.date}</small>
                </div>
                <button class="btn btn-sm btn-outline-primary rounded-pill px-3" onclick="readMsg(${i.id})">
                    ${tr('标记已读')}
                </button>
            </div>`).join('');
    }
}

async function readMsg(id){
    await fetch(`${API_URL}/teacher/read_msg`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({msgID:id})});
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
    opts.plugins = { legend: { position: 'bottom', labels: {boxWidth:18,boxHeight:2,padding:18} } };
    charts[id] = new Chart(document.getElementById(id), { type: t, data: d, options: opts });
}
function showPanel(id,btn){
    if (!book.canLeave()) return;
    if (id === 'book') book.load();
    document.getElementById('view-title').textContent = btn.textContent.trim();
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
    const panels = ['book','home','homework','attendance','score'];
    showPanel(name, document.querySelectorAll('.sidebar .nav-link')[panels.indexOf(name)]);
}


let agenda = [];
let selectedDay = '';
let weekOffset = 0;

function dayKey(offset) {
    const d = new Date();
    d.setDate(d.getDate()+offset);
    return localDay(d);
}

function pickDate(key) {
    if (!key) weekOffset = 0;
    selectedDay = selectedDay === key ? '' : key;
    drawAgenda();
}

function moveWeek(direction) {
    weekOffset = direction ? Math.max(0, weekOffset + direction * 7) : 0;
    selectedDay = '';
    drawAgenda();
}

function renderDue(target, tasks) {
    const current = tasks.filter(task => task.due_date >= today())
        .sort((a,b) => a.due_date.localeCompare(b.due_date));
    if (target === 'parent-due') {
        displayTasks(target, current.slice(0,3));
        return;
    }
    agenda = current;
    const select = document.getElementById('agenda-course');
    const previous = select.value;
    const names = [...new Set(agenda.map(task => task.course))];
    select.replaceChildren(new Option(tr('全部课程'),''), ...names.map(name => new Option(name,name)));
    if (names.includes(previous)) select.value = previous;
    drawAgenda();
}

function drawAgenda() {
    const course = v('agenda-course');
    const items = agenda.filter(item => !course || item.course === course);
    const week = document.getElementById('week');
    document.getElementById('all-dates').setAttribute('aria-pressed', !selectedDay && !weekOffset);
    document.getElementById('prev-week').disabled = !weekOffset;
    document.getElementById('week-range').textContent = dayKey(weekOffset).slice(5).replace('-','/') + ' – ' +
        dayKey(weekOffset+6).slice(5).replace('-','/');
    week.replaceChildren();
    for (let i = 0; i < 7; i++) {
        const date = dayKey(weekOffset+i);
        const count = items.filter(task => task.due_date === date).length;
        const button = document.createElement('button');
        button.classList.toggle('today', date === today());
        button.setAttribute('aria-pressed', date === selectedDay);
        button.setAttribute('aria-label', english ? date+' · Due: '+count : date + ' 截止 ' + count + ' 项');
        const label = date === today() ? tr('今天') : new Date(date+'T12:00').toLocaleDateString(locale,{weekday:'short'});
        button.innerHTML = `<span>${label}</span><b>${Number(date.slice(8))}</b><small>${count || ''}</small>`;
        button.onclick = () => pickDate(date);
        week.append(button);
    }
    displayTasks('teacher-due', items.filter(task => selectedDay ? task.due_date === selectedDay :
        !weekOffset || (task.due_date >= dayKey(weekOffset) && task.due_date <= dayKey(weekOffset+6))));
}

function displayTasks(id, items) {
    const list = document.getElementById(id);
    list.replaceChildren();
    if (!items.length) list.textContent = tr('当前范围内没有待截止的作业');
    let last = '';
    for (const task of items) {
        const date = task.due_date;
        if (date !== last) {
            const header = document.createElement('h3');
            const relative = date === today() ? tr('今天') : date === dayKey(1) ? tr('明天') :
                new Date(date+'T12:00').toLocaleDateString(locale,{weekday:'short'});
            header.textContent = relative + '　' + new Date(date+'T12:00').toLocaleDateString(locale,
                {month:'long',day:'numeric',year:date.slice(0,4) !== today().slice(0,4) ? 'numeric' : undefined});
            if (date === today()) header.className = 'today';
            list.append(header);
            last = date;
        }
        const taskRow = document.createElement('article');
        taskRow.innerHTML = `<i class="bi bi-file-earmark-text"></i><span>${escapeHtml(task.content)}</span><small>${escapeHtml(task.course)}</small>`;
        list.append(taskRow);
    }
}

function enterDashboard(d) {
    currentUser=d;
    document.getElementById('avatar').textContent = d.name.slice(0,1);
    document.querySelectorAll('.school-date').forEach(el => {
        el.textContent = new Date().toLocaleDateString(locale, {year:'numeric', month:'long', day:'numeric', weekday:'long'});
    }); document.getElementById('loginSection').classList.add('d-none');
    if(d.role==='教师'){
        document.getElementById('teacher-dashboard').classList.remove('d-none');
        document.getElementById('t-welcome').innerText=d.name;
        initTeacherData(); loadTeacherDashboardStats(); initDates(); checkMsgs();
    }else{
        document.getElementById('parent-dashboard').classList.remove('d-none');
        loadParentData(d.id);
    }
}

async function resumeDashboard() {
    try {
        if (!sessionStorage.getItem('resumeDashboard')) return;
        sessionStorage.removeItem('resumeDashboard');
        const response = await fetch('/api/session');
        if (response.ok) enterDashboard(await response.json());
    } catch { showToast('请重新登录','error'); }
}
if (!demoMode) resumeDashboard();
