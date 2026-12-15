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
