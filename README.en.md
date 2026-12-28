![Zhixing • Home and School](docs/images/grades-en.png)

# Zhixing · Home and School

[中文](README.md) · [Live demo](https://yansgod.github.io/Access-edumanager/en.html) · [Windows x64 ZIP](https://github.com/YanSGod/Access-edumanager/releases/latest/download/Zhixing-Windows-x64.zip)

Zhixing is a bilingual gradebook for teachers and families. A teacher enters a class list of scores. Each family sees one student’s results alongside the class average, upcoming assignments and attendance.

**Try it without an account.** In the [English demo](https://yansgod.github.io/Access-edumanager/en.html#teacher), choose **New assessment** and set a maximum of 20. Give Xiaohe 16 and An’an 18. The class average should be 17. Choose **Save in this tab** and open **Parent**. Turn off **Percent** to see the raw scores, then choose **Print report**. All records are fictional.

Find a student by name or ID. The summary always covers the whole class, including unsaved edits. Clear the search before pasting multiple grades. Blank cells leave existing scores unchanged, and zero counts toward the average. Your first save creates the assessment and records the grades together.

![Weekly report with individual scores and class averages](docs/images/parent-en.png)

| Teachers | Parents |
| --- | --- |
| Publish assignments with due dates | See upcoming work in deadline order |
| Record attendance and export CSV reports | Review attendance by week |
| Enter scores and view their distribution | Compare individual results with class averages |
| Acknowledge contact requests | Request contact from the homeroom teacher and check read status |

## Run locally

The interface follows your browser language. Use **English** or **中文** to switch. The local database keeps its original content, including Chinese sample names, assignments and CSV headers. The web demo has English sample records.

On Windows x64, extract the full release ZIP and start `Zhixing.exe`. Keep the console open while using the app. The browser opens automatically on a local port.

Upgrading from 2.2? Stop the old app, extract 2.3 to a fresh folder and copy the old `instance` directory next to the new executable before starting it. The SQLite schema is unchanged.

For a source install, use Python 3.10 or later. Run these commands in the repository root on macOS or Linux. For Windows, see the [PowerShell instructions](README.md#python).

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Open [localhost](http://127.0.0.1:5000/). Choose Teacher for `teacher` or Parent for `parent`. Both demo accounts use `Demo2026!`. Publish a math assignment as a teacher, then sign in as the parent to see it.

## Docker

```sh
docker build -t zhixing .
docker run --rm -p 127.0.0.1:5000:8080 -v zhixing-data:/school/instance zhixing
```

The first run creates a SQLite database with fictional students. Changes persist in `instance/school.sqlite`. No Access installation is required. See the [schema](schema.sql) and [optional Access import guide in Chinese](docs/database.md).

**Use fictional records only.** The credentials are public. Keep this teaching demo on localhost. The app ships with local browser assets. See [MIT](LICENSE) and the [third-party notices](static/vendor).

The classroom photo by [MART PRODUCTION](https://www.pexels.com/photo/close-up-of-a-compass-on-a-paper-with-graphs-8472938/) is covered separately by the [Pexels license](https://www.pexels.com/license/).
