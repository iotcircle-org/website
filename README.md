# IoT Circle Website

Official website for **IoT Circle** — a student IoT project network focused on visibility, openness, reproducibility, and connection.

## Local preview

Because project data is loaded with `fetch()`, use a small local web server instead of opening `index.html` directly.

### Python

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Project structure

```text
website/
├── index.html
├── projects.html
├── join.html
├── about.html
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── common.js
│       ├── home.js
│       └── projects.js
└── data/projects.json
```

## Add a project

Edit `data/projects.json` and add a new object following the existing structure.

## Deployment

This site is designed to deploy directly to Netlify as a static site.

Domain: `iotcircle.org`
