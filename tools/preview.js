// Localize only the bundled fictional records, never local database values.
const examples = {
    "准备直尺和圆规，画出三角形的三条中线。": "Use a ruler and compass to draw the three medians of a triangle.",
    "准备直尺和圆规，检查铅芯，明天带到课堂。": "Bring a ruler and compass tomorrow. Check the pencil lead.",
    "完成课本第 42 页第 1、3 题": "Complete exercises 1 and 3 on page 42.",
    "画出三角形的三条中线": "Draw all three medians of a triangle.",
    "测量教室窗户，按比例绘制平面图": "Measure a classroom window and draw it to scale.",
    "小组汇报：生活中的轴对称图形": "Group presentation on symmetry in everyday life",
    "林老师": "Ms. Lin",
    "小禾家长": "Xiaohe’s parent",
    "七年级一班": "Grade 7 · Class 1",
    "小禾": "Xiaohe",
    "安安": "An’an",
    "数学": "Math",
    "林澄": "Cheng Lin",
    "方桐": "Tong Fang",
    "许知夏": "Zhixia Xu",
    "程远": "Yuan Cheng",
    "苏青": "Qing Su",
    "卢扬": "Yang Lu",
    "陈可": "Ke Chen",
    "余晨": "Chen Yu",
    "单元练习 1": "Unit 1",
    "单元练习 2": "Unit 2",
    "单元练习 3": "Unit 3"
};
if (english) {
    Object.assign(sample, JSON.parse(JSON.stringify(sample), (_, v) =>
        typeof v === 'string' && Object.hasOwn(examples,v) ? examples[v] : v));
}

// Roll sample dates forward once, before adding visitor-entered assessments.
const offset = Date.parse(today()) - Date.parse(generatedOn);
Object.assign(sample, JSON.parse(JSON.stringify(sample), (_, value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return new Date(Date.parse(value)+offset).toISOString().slice(0,10);
}));
const previewKey = 'zhixing-2.3-' + generatedOn;
function applyMarks(changes) {
    const records = sample.gradebook.records;
    for (const {examID,student,points,assessment} of changes) {
        const group = records.filter(r => r.exam_id === examID);
        const record = group.find(r => r.student === student);
        if (record) record.points = points;
        else records.push({...(group[0] || assessment), exam_id:examID, student, points});
    }
    const family = sample['parent/dashboard'];
    records.sort((a,b)=>a.day.localeCompare(b.day) || a.exam_id-b.exam_id);
    const groups = new Map();
    for (const r of records) {
        if (!groups.has(r.exam_id)) groups.set(r.exam_id, []);
        groups.get(r.exam_id).push(r);
    }
    sample['course/exams'] = [...groups.values()].reverse().map(([r])=>({name:r.title,full:r.maximum,day:r.day}));
    family.scores = records.filter(r=>r.student==='1').reverse().map(r => {
        const group = groups.get(r.exam_id);
        const mean = group.reduce((total,student)=>total+student.points,0)/group.length;
        return {exam:r.title,date:r.day,score:r.points,full:r.maximum,course_id:'1',
                course_name:sample['teacher/courses'][0].name,class_avg:+mean.toFixed(2)};
    });
    family.stats.last_score = family.scores[0].score;
    const mean = family.scores.reduce((sum,r)=>sum+r.score/r.full*100,0)/family.scores.length;
    const total = Math.round(mean*.7+30);
    family.stats.comp_val = total;
    family.stats.comp_status = total>=90?'优秀':total>=80?'良好':total>=60?'及格':'需关注';
    sample['course/scores'] = records.map((r,i) => ({
        id:i+1, name:sample.gradebook.roster.find(s=>s.id===r.student).name,
        exam:r.title, score:r.points, date:r.day, full:r.maximum
    })).reverse();
    sample['teacher/dashboard_stats'].warnings = sample['course/scores']
        .filter(r=>r.score < r.full*.6).map(r=>({student:r.name,course:english?'Math':'数学',exam:r.exam,score:r.score+'/'+r.full}));
}
let demoMarks = [];
try { demoMarks = JSON.parse(sessionStorage.getItem(previewKey) || '[]'); } catch {}
if (!Array.isArray(demoMarks)) demoMarks = [];
applyMarks(demoMarks);

function preview(user, role) {
    document.getElementById('userID').value = user;
    document.getElementById('role').value = role;
    document.querySelector('.demo-ribbon a[href="#'+user+'"]').setAttribute('aria-current','page');
    doLogin();
}

async function demoFetch(url, options = {}) {
    const key = url.split('?')[0].slice('/api/'.length);
    if (key === 'login') return Response.json(sample[JSON.parse(options.body).userID]);
    if (key === 'logout') return Response.json({});
    if (key === 'gradebook' && options.method === 'POST') {
        const {examID:existing,changes,examName,examDate,fullScore} = JSON.parse(options.body);
        const examID = existing ?? Math.max(0,...sample.gradebook.records.map(r=>r.exam_id))+1;
        const original = sample.gradebook.records.find(r=>r.exam_id===examID);
        const assessment = {title:original?.title ?? examName,day:original?.day ?? examDate,
                            maximum:original?.maximum ?? fullScore};
        const next = demoMarks.filter(r => r.examID !== examID || !changes.some(c=>c.student===r.student));
        next.push(...changes.map(r=>({...r,examID,assessment})));
        try { sessionStorage.setItem(previewKey, JSON.stringify(next)); }
        catch { return Response.json({message:'浏览器禁止临时保存'}, {status:403}); }
        demoMarks = next;
        applyMarks(next);
        return Response.json({status:'success',examID,message:'已在本标签页保存，切换家长端查看小禾的成绩'});
    }
    if (options.method === 'POST') {
        return Response.json({status:'error',message:'演示为只读，请下载完整应用进行修改。'}, {status:403});
    }
    return Response.json(sample[key]);
}
