"""Builds the Mission Control page into _site/, ready for GitHub Pages.

    python site/build.py
    python -m http.server 8000 --directory _site      (then open http://localhost:8000)

_site/ gets the page files from site/, plus:
  app.zip     the app/ package and bridge.py, which the page runs in the browser
  build.json  the commit it was built from and the packages to install (from requirements.txt)

CI runs this on main, then publishes _site/ to GitHub Pages.
"""
import json
import os
import shutil
import subprocess
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
OUT = ROOT / "_site"

PAGE_FILES = ["index.html", "style.css", "main.js"]
TEST_ONLY_PACKAGES = ("pytest",)  # needed for the tests, not by the page


def git(*args):
    result = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True)
    return result.stdout.strip()


def current_commit():
    """The commit being built: from GitHub Actions in CI, from git on your computer."""
    if os.environ.get("GITHUB_SHA"):
        return os.environ["GITHUB_SHA"][:7]
    try:
        commit = git("rev-parse", "--short", "HEAD")
        return commit + (" + local changes" if git("status", "--porcelain") else "")
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def runtime_packages():
    """The lines of requirements.txt the app needs to run, e.g. 'flask>=3.1,<4'."""
    packages = []
    for line in (ROOT / "requirements.txt").read_text(encoding="utf-8").splitlines():
        requirement = line.split("#")[0].strip()
        if requirement and not requirement.lower().startswith(TEST_ONLY_PACKAGES):
            packages.append(requirement)
    return packages


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()

    for name in PAGE_FILES:
        shutil.copy2(SITE / name, OUT / name)

    with zipfile.ZipFile(OUT / "app.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted((ROOT / "app").rglob("*.py")):
            archive.write(path, path.relative_to(ROOT).as_posix())
        archive.write(SITE / "bridge.py", "bridge.py")

    build = {
        "commit": current_commit(),
        "repository": os.environ.get("GITHUB_REPOSITORY"),  # e.g. "TahaTehitah/astra-project", only in CI
        "built_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "packages": runtime_packages(),
    }
    (OUT / "build.json").write_text(json.dumps(build, indent=2), encoding="utf-8")

    print(f"Built {OUT.relative_to(ROOT)}/ from commit {build['commit']}")


if __name__ == "__main__":
    main()
