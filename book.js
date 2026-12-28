const el = id => document.getElementById(id);
const book = (() => {
    let course, roster = [], exams = [], current, history = [], requestId = 0, saving = false;
    const online = document.body.classList.contains('demo');
    const changed = row => row.value !== row.original;
    const dirty = () => roster.some(changed);
    const visible = i => !el('mark-'+i).closest('tr').hidden;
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
            else {
                exams = exams.filter(e => e.exam_id !== 'draft');
                el('book-exam').querySelector('[value=draft]')?.remove();
                selectExam();
            }
        };
        el('new-exam').onclick = () => {
            el('exam-form').reset();
            el('exam-day').value = today();
            el('exam-info').textContent = tr('首次保存成绩时才会创建考试。');
            el('exam-dialog').showModal();
        };
        el('cancel-exam').onclick = () => el('exam-dialog').close();
        el('exam-form').onsubmit = startExam;
        el('book-find').oninput = filterRows;
        el('publish').onclick = save;
        el('publish').textContent = online ? tr('保存到本次演示') : tr('保存并同步家长端');
        el('skip').onclick = () => {
            const index = roster.findIndex(r => !r.value || !valid(r.value));
            if (index < 0) note(tr('本列已全部录入'));
            else {
                if (!visible(index)) {
                    el('book-find').value = '';
                    filterRows();
                }
                focus(index);
            }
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
    function startExam(event) {
        event.preventDefault();
        const title = el('exam-title').value.trim();
        const day = el('exam-day').value;
        const maximum = el('exam-max').valueAsNumber;
        if (!title || !Number.isFinite(maximum) || maximum <= 0 || day.length !== 10) {
            el('exam-info').textContent = tr('考试名称请控制在 80 字以内，满分须大于零');
            return;
        }
        if (exams.some(x => x.exam_id !== 'draft' && x.title === title && x.day === day)) {
            el('exam-info').textContent = tr('当天已有同名考试，请在成绩簿选择该场考试');
            return;
        }
        if (!canLeave()) return;
        el('exam-dialog').close();
        exams = exams.filter(e => e.exam_id !== 'draft');
        exams.push({exam_id:'draft',title,day,maximum,points:new Map()});
        choose('draft');
        focus(0);
    }
    function choose(id) {
        const select = el('book-exam');
        select.replaceChildren(...exams.map(x =>
            new Option((x.exam_id === 'draft' ? tr('新考试')+' · ' : '')+x.title+' · '+x.day,x.exam_id)));
        select.value = id;
        select.disabled = false;
        selectExam();
    }
    function filterRows() {
        const key = el('book-find').value.trim().toLowerCase();
        let matches = 0;
        roster.forEach((r,i) => {
            const match = [r.name,r.number].some(t => t.toLowerCase().includes(key));
            el('mark-'+i).closest('tr').hidden = !match;
            if (match) matches++;
        });
        el('book-empty').hidden = matches !== 0;
    }
    async function load(preferred) {
        const seq = ++requestId;
        course = el('book-course').value;
        roster = []; current = null; exams = [];
        el('book-summary').hidden = el('book-empty').hidden = true;
        el('book-find').value = '';
        ['grades','heads','book-exam'].forEach(id => el(id).replaceChildren());
        for (const id of ['publish','undo','restore','skip','new-exam','book-find','book-exam']) el(id).disabled = true;
        if (!course) return note(tr('暂无授课班级'));
        note(tr('正在读取成绩…'));
        try {
            const response = await demoFetch('/api/gradebook?courseID='+encodeURIComponent(course));
            const data = await response.json();
            if (seq !== requestId) return;
            if (!response.ok) return note(data.message,true);
            if (!data.roster.length) return note('本班还没有学生');
            el('new-exam').disabled = false;
            const groups = new Map();
            for (const r of data.records) {
                if (!groups.has(r.exam_id)) groups.set(r.exam_id,{...r, points:new Map()});
                groups.get(r.exam_id).points.set(r.student,r.points);
            }
            exams = [...groups.values()];
            roster = data.roster;
            if (!exams.length) return note('点击“新建考试”，开始录入第一列成绩。');
            choose(groups.has(preferred) ? preferred : exams.at(-1).exam_id);
        } catch {
            if (seq === requestId) note(tr('无法读取成绩，请重新打开成绩簿。'),true);
        }
    }
    function selectExam() {
        current = exams.find(x => String(x.exam_id) === el('book-exam').value);
        el('book-find').value = '';
        el('book-find').disabled = false;
        el('book-summary').hidden = false;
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
        let filled = 0, errors = 0, sum = 0, low = 0, edits = 0;
        roster.forEach((r,i) => {
            const wrong = !valid(r.value) || (!r.value && r.original !== '');
            const status = el('state-'+i);
            status.textContent = wrong ? tr('请核对') : changed(r) ? tr('已修改') : r.value ? tr('已保存') : tr('待录入');
            status.className = wrong ? 'error' : !r.value ? 'missing' : '';
            el('mark-'+i).setAttribute('aria-invalid',wrong);
            if (changed(r)) edits++;
            if (wrong) errors++;
            else if (r.value) {
                filled++;
                sum += Number(r.value);
                if (Number(r.value) < current.maximum*.6) low++;
            }
        });
        el('book-count').textContent = filled+' / '+roster.length;
        el('book-progress').max = roster.length;
        el('book-progress').value = filled;
        el('book-average').textContent = filled ? +(sum/filled).toFixed(2) : '—';
        el('book-missing').textContent = roster.length-filled-errors;
        el('book-low').textContent = low;
        el('publish').disabled = saving || !dirty() || !!errors;
        el('undo').disabled = saving || !history.length;
        el('restore').disabled = saving || !dirty();
        el('skip').disabled = saving || !roster.length;
        if (english) return note(errors ?
            errors+' invalid · Enter 0–'+current.maximum+'. Delete saved grades in Assessments.' :
            'Max '+current.maximum+' · '+(edits ? edits+' unsaved · Preview' : 'Whole class'), !!errors);
        note(errors ? errors+' 处需要核对。分数范围 0 至 '+current.maximum+'，删除已保存的记录请用成绩管理。' :
            '满分 '+current.maximum+'　·　'+(edits ? edits+' 处未保存，统计含本次修改' : '统计范围为全班'), !!errors);
    }
    function paint() {
        const start = Math.max(0,Math.min(exams.indexOf(current)-3,exams.length-4));
        const columns = exams.slice(start,start+4);
        el('heads').innerHTML = `<tr><th>${tr('学生')}</th>`+columns.map(x =>
            '<th class="'+(x===current?'entry':'')+'">'+escapeHtml(x.title)+'<small>'+escapeHtml(x.day.slice(5))+' · '+x.maximum+(english?' pts':' 分')+'</small></th>'
        ).join('')+`<th>${tr('录入状态')}</th></tr>`;
        el('grades').innerHTML = roster.map((r,i) => '<tr><td><small>'+escapeHtml(r.number)+'</small>'+escapeHtml(r.name)+'</td>'+
            columns.map(x => x===current ? '<td class="entry"><input autocomplete="off" inputmode="decimal" id="mark-'+i+'"></td>' :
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
                if (input.getAttribute('aria-invalid')==='true') return;
                const step = e.shiftKey||e.key==='ArrowUp' ? -1 : 1;
                for (let next=i+step; next>=0 && next<roster.length; next+=step) {
                    if (visible(next)) { focus(next); break; }
                }
            };
            input.onpaste = e => {
                e.preventDefault();
                const values = e.clipboardData.getData('text').replace(/\r/g,'').replace(/\n$/,'').split('\n');
                if (values.length > 1 && el('book-find').value.trim()) {
                    return note('请先清空搜索，再粘贴整列分数。',true);
                }
                if (i+values.length > roster.length || values.some(x => x.includes('\t') || !valid(x.trim()))) {
                    return note(tr('未粘贴。请检查列数、剩余行数和分数范围。'),true);
                }
                checkpoint();
                values.forEach((x,j) => { if (x.trim()) roster[i+j].value = x.trim(); });
                paint();
                const next = Math.min(i+values.length,roster.length-1);
                focus(visible(next) ? next : i);
            };
        });
        filterRows();
        update();
    }
    async function save() {
        const changes = roster.filter(changed).map(r => ({student:r.id,points:Number(r.value),before:current.points.get(r.id) ?? null}));
        const assessment = current.exam_id === 'draft'
            ? {examName:current.title,examDate:current.day,fullScore:current.maximum}
            : {examID:current.exam_id,expectedExam:{title:current.title,day:current.day,maximum:current.maximum}};
        saving = true;
        el('t-panel-book').inert = true;
        try {
            const response = await demoFetch('/api/gradebook',{method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({courseID:course,...assessment,changes})});
            const result = await response.json();
            if (!response.ok) return note(result.message,true);
            await load(result.examID);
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
    const start = Math.max(0, data.length-4);
    el('plot').innerHTML = data.slice(start).map((r,offset) => {
        const index = start + offset;
        const avg = averages[index];
        const avgText = (english?'Average ':'均分 ')+avg;
        return '<div class="result"><span>'+escapeHtml(r.exam)+'<small>'+escapeHtml(r.date.slice(5))+'</small></span>'+
            '<div class="track"><div style="width:'+Math.min(100,100*r.score/r.full)+'%"></div>'+
            '<i style="left:'+Math.min(100,100*r.class_avg/r.full)+'%"></i></div><div class="result-numbers"><b>'+scores[index]+'</b>'+
            '<small>'+avgText+'</small></div></div>';
    }).join('');
}
