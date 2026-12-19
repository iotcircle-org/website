# IoT Circle — Project Approval Workflow

This helper is for the **curator/admin side** of IoT Circle.

## Current workflow

```text
Student uses IoT Circle template
        ↓
Student documents project
        ↓
Student submits at iotcircle.org/join
        ↓
Netlify Forms + email notification
        ↓
You review repository/documentation
        ↓
Run approve_project.py
        ↓
data/projects.json is updated
        ↓
Git commit + push
        ↓
Netlify deploys automatically
        ↓
Project appears on iotcircle.org
```

## 1. Copy the helper

Place:

```text
approve_project.py
```

in the root of your existing `iotcircle-website` repository:

```text
iotcircle-website/
├── approve_project.py
├── index.html
├── projects.html
├── join.html
├── success.html
├── data/
│   └── projects.json
└── ...
```

## 2. Review the submission first

Before approving, check at minimum:

- repository is publicly accessible;
- repository belongs to the submitted student/project;
- placeholder text has been replaced;
- README clearly explains the project;
- technical documentation is meaningful;
- links work;
- no obvious passwords, API keys, tokens, or sensitive private data are exposed;
- project is relevant to the IoT Circle scope.

## 3. Run the approval helper

From the root of `iotcircle-website`:

```powershell
python approve_project.py
```

The script asks for:

- project title
- student
- university
- country
- year
- topics
- description
- repository URL
- optional project/documentation URL

It shows the final JSON before making any change.

The script also refuses to add the same repository twice.

## 4. Verify locally

Start the site:

```powershell
python -m http.server 8000
```

Open:

```text
http://localhost:8000/projects.html
```

Confirm that the approved project card appears and that the links work.

Stop the server with:

```text
Ctrl + C
```

## 5. Publish

```powershell
git add data/projects.json
git commit -m "Approve new IoT Circle project"
git push
```

Netlify will deploy automatically.

## Backup

Every successful approval creates:

```text
data/projects.json.bak
```

This is only a safety copy. You can delete it after confirming the updated project list is correct. Do not commit the `.bak` file.

## Later upgrade

A future version can automate approval through a proper admin dashboard, GitHub Actions, or a serverless function. For the MVP, this workflow keeps approval transparent and under curator control.

## V3 migration note
Once Supabase is configured, use the authenticated administration page instead of this script. The old script is only for the legacy static directory; it cannot grant consent, verify video length, or update the database. Existing Netlify submissions remain available in Netlify for manual review; never automatically publish private email or consent records.
