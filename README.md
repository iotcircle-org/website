# IoT Circle Website

Official website: https://iotcircle.org/ — a student IoT project network for visible, open, reproducible projects.

## Versions
- V3: current source, including the project directory, partner network, accounts and moderation.
- V2: preserved source branch `archive/v2-2026-12-19`; read-only public snapshot at `/archive/v2/`.

## Local development
Run `node scripts/configure.mjs`, then `python -m http.server 8000 --directory dist`. The directory and template are browsable without a backend; registration and submissions are disabled in this mode.

## Deployment and tests
Netlify builds `dist/` from `main`. See [README-V3.md](README-V3.md) for staging versus production, required policy review, migrations, and test instructions. No secrets belong in GitHub or browser code. Do not use the test database for real student records.
