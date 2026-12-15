const el = id => document.getElementById(id);
const book = (() => {
    let course, roster = [], exams = [], current, history = [], requestId = 0, saving = false;
    const online = document.body.classList.contains('demo');
    const changed = row => row.value !== row.original;
    const dirty = () => roster.some(changed);
    const valid = value => value === '' || (/^\d+(\.\d+)?$/.test(value) && Number(value) <= current.maximum);
    function note(message,error=false) {
        el('feedback').textContent = tr(message);
        el('feedback').classList.toggle('error', error);
    }
    function canLeave() {
        if (saving) return false;
        if (!dirty()) return true;
        if (!confirm(tr('还有未保存的成绩，确定放弃修改？'))) return false;
        roster.forEach(row => row.value = row.original);
        return true;
    }
    window.addEventListener('beforeunload', e => {
        if (dirty()) { e.preventDefault(); e.returnValue = ''; }
    });
    function init(courses) {
        el('book-course').replaceChildren(...courses.map(c => new Option(c.class_name+' · '+c.name,c.id)));
        el('book-course').onchange = () => {
            if (!canLeave()) el('book-course').value = course;
            else load();
        };
        el('book-exam').onchange = () => {
            if (!canLeave()) el('book-exam').value = current.exam_id;
            else selectExam();
        };
        el('publish').onclick = save;
        el('publish').textContent = online ? tr('保存到本次演示') : tr('保存并同步家长端');
        el('skip').onclick = () => {
            const index = roster.findIndex(r => !r.value || !valid(r.value));
            if (index < 0) note(tr('本列已全部录入'));
            else focus(index);
        };
        el('undo').onclick = () => {
            const previous = history.pop();
            if (!previous) return;
            roster.forEach((r,i) => r.value = previous[i]);
            paint();
        };
        el('restore').onclick = () => { if (canLeave() && current) selectExam(); };
        load();
    }
    async function load(preferred) {
        const seq = ++requestId;
        course = el('book-course').value;
        roster = []; current = null;
        ['grades','heads','book-exam'].forEach(id => el(id).replaceChildren());
        for (const id of ['publish','undo','restore','skip']) el(id).disabled = true;
        if (!course) return note(tr('暂无授课班级'));
        note(tr('正在读取成绩…'));
        try {
            const response = await demoFetch('/api/gradebook?courseID='+encodeURIComponent(course));
            const data = await response.json();
            if (seq !== requestId) return;
            if (!response.ok) return note(data.message,true);
            roster = data.roster;
            const groups = new Map();
            for (const r of data.records) {
                if (!groups.has(r.exam_id)) groups.set(r.exam_id,{...r, points:new Map()});
                groups.get(r.exam_id).points.set(r.student,r.points);
            }
            exams = [...groups.values()];
            if (!exams.length) return note(tr('暂无考试，请在“成绩管理”录入首条成绩。'));
            el('book-exam').replaceChildren(...exams.map(x => new Option(x.title+' · '+x.day,x.exam_id)));
            el('book-exam').value = groups.has(preferred) ? preferred : exams.at(-1).exam_id;
            selectExam();
        } catch {
            if (seq === requestId) note(tr('无法读取成绩，请重新打开成绩簿。'),true);
        }
    }
    function selectExam() {
        current = exams.find(x => String(x.exam_id) === el('book-exam').value);
        history = [];
        roster.forEach(r => {
            r.original = String(current.points.get(r.id) ?? '');
            r.value = r.original;
        });
        paint();
    }
    function checkpoint() {
        history.push(roster.map(r => r.value));
        if (history.length > 80) history.shift();
    }
    function focus(i) {
        const input = el('mark-'+i);
        if (input) { input.focus(); input.select(); }
    }
    function update() {
        let filled = 0, errors = 0;
        roster.forEach((r,i) => {
            const wrong = !valid(r.value) || (!r.value && r.original !== '');
            const status = el('state-'+i);
            status.textContent = wrong ? tr('请核对') : changed(r) ? tr('已修改') : r.value ? tr('已保存') : tr('待录入');
            status.className = wrong ? 'error' : !r.value ? 'missing' : '';
            el('mark-'+i).setAttribute('aria-invalid',wrong);
            if (wrong) errors++;
            else if (r.value) filled++;
        });
        el('publish').disabled = saving || !dirty() || !!errors;
        el('undo').disabled = saving || !history.length;
        el('restore').disabled = saving || !dirty();
        el('skip').disabled = saving || !roster.length;
        if (english) return note(errors ?
            errors+' invalid · Enter 0–'+current.maximum+'. Delete saved grades in Assessments.' :
            filled+' / '+roster.length+' entered · '+(roster.length-filled)+' missing · Max '+current.maximum, !!errors);
        note(errors ? errors+' 处需要核对。分数范围 0 至 '+current.maximum+'，删除已保存的记录请用成绩管理。' :
            filled+' / '+roster.length+' 人已录入　·　'+(roster.length-filled)+' 人待录入　·　满分 '+current.maximum, !!errors);
    }
    function paint() {
        const visible = exams.slice(Math.max(0,Math.min(exams.indexOf(current)-3,exams.length-4)));
        visible.splice(4);
        el('heads').innerHTML = `<tr><th>${tr('学生')}</th>`+visible.map(x =>
            '<th class="'+(x===current?'entry':'')+'">'+escapeHtml(x.title)+'<small>'+escapeHtml(x.day.slice(5))+' · '+x.maximum+(english?' pts':' 分')+'</small></th>'
        ).join('')+`<th>${tr('录入状态')}</th></tr>`;
        el('grades').innerHTML = roster.map((r,i) => '<tr><td><small>'+escapeHtml(r.number)+'</small>'+escapeHtml(r.name)+'</td>'+
            visible.map(x => x===current ? '<td class="entry"><input autocomplete="off" inputmode="decimal" id="mark-'+i+'"></td>' :
            '<td>'+(x.points.get(r.id) ?? '—')+'</td>').join('')+'<td id="state-'+i+'"></td></tr>').join('');
        roster.forEach((r,i) => {
            const input = el('mark-'+i);
            input.setAttribute('aria-label',english?'Grade for '+r.name:r.name+'的成绩');
            input.value = r.value;
            input.onfocus = () => input.select();
            input.oninput = () => { checkpoint(); r.value = input.value.trim(); update(); };
            input.onkeydown = e => {
                if (e.isComposing || !['Enter','ArrowDown','ArrowUp'].includes(e.key)) return;
                e.preventDefault();
                if (input.getAttribute('aria-invalid')==='false') focus(i+(e.shiftKey||e.key==='ArrowUp'?-1:1));
            };
            input.onpaste = e => {
                e.preventDefault();
                const values = e.clipboardData.getData('text').replace(/\r/g,'').replace(/\n$/,'').split('\n');
                if (i+values.length > roster.length || values.some(x => x.includes('\t') || !valid(x.trim()))) {
                    return note(tr('未粘贴。请检查列数、剩余行数和分数范围。'),true);
                }
                checkpoint();
                values.forEach((x,j) => { if (x.trim()) roster[i+j].value = x.trim(); });
                paint();
                focus(Math.min(i+values.length,roster.length-1));
            };
        });
        update();
    }
    async function save() {
        const changes = roster.filter(changed).map(r => ({student:r.id,points:Number(r.value),before:current.points.get(r.id) ?? null}));
        const examID = current.exam_id;
        saving = true;
        el('t-panel-book').inert = true;
        try {
            const response = await demoFetch('/api/gradebook',{method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({courseID:course,examID,changes})});
            const result = await response.json();
            if (!response.ok) return note(result.message,true);
            await load(examID);
            showToast(result.message);
            loadTeacherDashboardStats();
        } catch { note(tr('保存结果未确认，请检查连接后重新核对。'),true); }
        finally {
            saving = false;
            el('t-panel-book').inert = false;
            if (current) el('skip').disabled = !roster.length;
        }
    }
    return { init, canLeave, load };
})();

function renderReport(tasks) {
    const start = getMonday(new Date());
    const end = new Date(start);
    end.setDate(end.getDate()+6);
    const short = day => day.toLocaleDateString(locale,{month:'long',day:'numeric'});
    el('report-week').textContent = short(start)+tr('至')+short(end);
    const upcoming = tasks.filter(t => !t.is_expired && t.assign_date <= today()).sort((a,b)=>a.due_date.localeCompare(b.due_date));
    const first = upcoming.shift();
    el('focus-task').hidden = !first;
    if (first) {
        el('task-deadline').textContent = (first.due_date===today()?tr('今天')+' · ':first.due_date===dayKey(1)?tr('明天')+' · ':'')+first.due_date+(english?'':' 截止');
        el('task-course').textContent = first.course+(english?' homework':'作业');
        el('task-content').textContent = first.content;
        el('task-photo').hidden = !/圆规|直尺|尺规|三角形|几何|triangle|compass|ruler|geometry/i.test(first.content);
    }
    el('parent-due').innerHTML = upcoming.slice(0,3).map(t =>
        '<div><span>'+escapeHtml(t.course)+' · '+escapeHtml(t.content)+'</span><time>'+escapeHtml(t.due_date.slice(5))+'</time></div>'
    ).join('') || tr('暂无其他待交作业');
}

function renderBars(data, scores, averages) {
    el('plot').innerHTML = data.slice(-4).map(r => {
        const index = data.indexOf(r);
        const avg = averages[index];
        return '<div class="result"><span>'+escapeHtml(r.exam)+'<small>'+escapeHtml(r.date.slice(5))+'</small></span>'+
            '<div class="track" title="'+(english?'Class average ':'班级均分 ')+avg+'"><div style="width:'+Math.min(100,100*r.score/r.full)+'%"></div>'+
            '<i style="left:'+Math.min(100,100*r.class_avg/r.full)+'%"></i></div><b>'+scores[index]+'</b></div>';
    }).join('');
}
