![Zhixing • Home and School](docs/images/grades.png)

# Zhixing · Home and School

[中文](README.md) · [Live demo](https://yansgod.github.io/Access-edumanager/) · [Windows x64 ZIP](https://github.com/YanSGod/Access-edumanager/releases/download/v2.1.0/Zhixing-Windows-x64.zip)

Zhixing is a small, Chinese-language Flask application for sharing classroom records with families. Try the demo without an account. Edit a grade for 小禾 and save it to preview the family report in the same tab. Only the local app persists changes. Use the top bar to switch between the teacher (教师端) and parent (家长端) views.

![Teacher dashboard, grade entry and family overview](docs/images/tour.gif)

| Teachers | Parents |
| --- | --- |
| Publish assignments with due dates | See upcoming work in deadline order |
| Record attendance and export CSV reports | Review attendance by week |
| Enter scores and view their distribution | Compare individual results with class averages |
| Acknowledge contact requests | Request contact from the homeroom teacher and check read status |

## Run locally

On Windows x64, extract the full release ZIP and start `Zhixing.exe`. Keep the console open while using the app. The browser opens automatically on a local port.

For a source install, use Python 3.10 or later. Run these commands in the repository root on macOS or Linux. For Windows, see the [PowerShell instructions](README.md#python).

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Open [localhost](http://127.0.0.1:5000/). Choose 教师 for `teacher` or 家长 for `parent`. Both demo accounts use `Demo2026!`. Publish a math assignment as a teacher, then sign in as the parent to see it.

## Docker

```sh
docker build -t zhixing .
docker run --rm -p 127.0.0.1:5000:8080 -v zhixing-data:/school/instance zhixing
```

The first run creates a SQLite database with fictional students. Changes persist in `instance/school.sqlite`. No Access installation is required. See the [schema](schema.sql) and [optional Access import guide in Chinese](docs/database.md).

**Use fictional records only.** The credentials are public. Keep this teaching demo on localhost. The app ships with local browser assets. See [MIT](LICENSE) and the [third-party notices](static/vendor).

The classroom photo by [MART PRODUCTION](https://www.pexels.com/photo/close-up-of-a-compass-on-a-paper-with-graphs-8472938/) is covered separately by the [Pexels license](https://www.pexels.com/license/).
