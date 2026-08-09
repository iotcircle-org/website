#!/usr/bin/env python3
"""
IoT Circle approval helper.

Run this script from the root of the `iotcircle-website` repository:

    python approve_project.py

It interactively collects an approved project's details and appends the
project to data/projects.json after validation and duplicate checking.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from urllib.parse import urlparse

PROJECTS_FILE = Path("data/projects.json")


def ask(prompt: str, required: bool = True, default: str = "") -> str:
    suffix = f" [{default}]" if default else ""
    while True:
        value = input(f"{prompt}{suffix}: ").strip()
        if not value and default:
            return default
        if value or not required:
            return value
        print("  This field is required.")


def ask_year() -> int:
    while True:
        raw = ask("Year", default="2026")
        try:
            year = int(raw)
            if 2000 <= year <= 2100:
                return year
        except ValueError:
            pass
        print("  Enter a valid year between 2000 and 2100.")


def ask_url(prompt: str, required: bool = False) -> str:
    while True:
        value = ask(prompt, required=required)
        if not value:
            return ""
        parsed = urlparse(value)
        if parsed.scheme in {"http", "https"} and parsed.netloc:
            return value
        print("  Enter a complete URL starting with http:// or https://")


def normalize_topics(raw: str) -> list[str]:
    return [item.strip() for item in raw.split(",") if item.strip()]


def load_projects() -> list[dict]:
    if not PROJECTS_FILE.exists():
        print(f"ERROR: {PROJECTS_FILE} was not found.")
        print("Run this script from the root of the iotcircle-website repository.")
        sys.exit(1)

    try:
        data = json.loads(PROJECTS_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        print(f"ERROR: {PROJECTS_FILE} is not valid JSON: {exc}")
        sys.exit(1)

    if not isinstance(data, list):
        print(f"ERROR: {PROJECTS_FILE} must contain a JSON array.")
        sys.exit(1)

    return data


def duplicate_repository(projects: list[dict], repository: str) -> bool:
    normalized = repository.rstrip("/").lower()
    return any(
        str(project.get("repository", "")).rstrip("/").lower() == normalized
        for project in projects
    )


def main() -> None:
    print("\nIoT Circle — Approve Project")
    print("=" * 36)
    print("Use only after you have reviewed and approved the submission.\n")

    projects = load_projects()

    title = ask("Project title")
    student = ask("Student name")
    university = ask("University")
    country = ask("Country")
    year = ask_year()
    topics = normalize_topics(
        ask("Topics (comma-separated)", default="IoT")
    )
    description = ask("Short description")
    repository = ask_url("Repository URL", required=True)
    project_url = ask_url(
        "Project/documentation URL (press Enter to use repository)",
        required=False,
    )
    if not project_url:
        project_url = repository

    if duplicate_repository(projects, repository):
        print("\nSTOP: A project with this repository URL already exists.")
        print("No changes were made.")
        return

    project = {
        "title": title,
        "student": student,
        "university": university,
        "country": country,
        "year": year,
        "topics": topics,
        "description": description,
        "project_url": project_url,
        "repository": repository,
    }

    print("\nProject to be added:")
    print(json.dumps(project, indent=2, ensure_ascii=False))

    confirm = input("\nApprove and add this project? [y/N]: ").strip().lower()
    if confirm not in {"y", "yes"}:
        print("Cancelled. No changes were made.")
        return

    projects.append(project)

    # Preserve readable formatting and create a backup first.
    backup = PROJECTS_FILE.with_suffix(".json.bak")
    backup.write_text(
        PROJECTS_FILE.read_text(encoding="utf-8"),
        encoding="utf-8",
    )

    PROJECTS_FILE.write_text(
        json.dumps(projects, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    print("\n✓ Project added successfully.")
    print(f"✓ Backup created: {backup}")
    print(f"✓ Updated: {PROJECTS_FILE}")
    print("\nNext:")
    print("  python -m http.server 8000")
    print("  Open http://localhost:8000/projects.html and verify the card.")
    print("  Then stop the server and run:")
    print("  git add data/projects.json")
    print('  git commit -m "Approve IoT Circle project: ' + title.replace('"', "'") + '"')
    print("  git push")


if __name__ == "__main__":
    main()
