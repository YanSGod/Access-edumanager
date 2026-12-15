// Only fictional demo scores are kept for the lifetime of this tab.
const previewKey = 'zhixing-2.1-' + generatedOn;
function applyMarks(changes) {
    const records = sample.gradebook.records;
    for (const {examID,student,points} of changes) {
        const group = records.filter(r => r.exam_id === examID);
        const record = group.find(r => r.student === student);
        if (record) record.points = points;
        else if (group.length) records.push({...group[0], student, points});
    }
    const family = sample['parent/dashboard'];
    for (const mark of family.scores) {
        const group = records.filter(r => r.title === mark.exam && r.day === mark.date);
        mark.score = group.find(r => r.student === '1').points;
        mark.class_avg = group.reduce((total,r) => total+r.points,0)/group.length;
    }
    family.stats.last_score = family.scores[0].score;
    const mean = family.scores.reduce((sum,r)=>sum+r.score/r.full*100,0)/family.scores.length;
    const total = Math.round(mean*.7+30);
    family.stats.comp_val = total;
    family.stats.comp_status = total>=90?'优秀':total>=80?'良好':total>=60?'及格':'需关注';
    sample['course/scores'] = records.map((r,i) => ({
        id:i+1, name:sample.gradebook.roster.find(s=>s.id===r.student).name,
        exam:r.title, score:r.points, date:r.day, full:r.maximum
    })).sort((a,b)=>b.date.localeCompare(a.date));
    sample['teacher/dashboard_stats'].warnings = sample['course/scores']
        .filter(r=>r.score < r.full*.6).map(r=>({student:r.name,course:'数学',exam:r.exam,score:r.score+'/'+r.full}));
}
let demoMarks = [];
try { demoMarks = JSON.parse(sessionStorage.getItem(previewKey) || '[]'); } catch {}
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
        const {examID,changes} = JSON.parse(options.body);
        const next = demoMarks.filter(r => r.examID !== examID || !changes.some(c=>c.student===r.student));
        next.push(...changes.map(r=>({...r,examID})));
        try { sessionStorage.setItem(previewKey, JSON.stringify(next)); }
        catch { return Response.json({message:'浏览器禁止临时保存'}, {status:403}); }
        demoMarks = next;
        applyMarks(next);
        return Response.json({status:'success',message:'已在本标签页保存，切换家长端查看小禾的成绩'});
    }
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
