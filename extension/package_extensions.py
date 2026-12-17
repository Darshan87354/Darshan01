"""
Cross-Browser Extension Packager for NudgeShield.
Builds unpacked directories and distributable ZIP archives for:
- Google Chrome (MV3)
- Microsoft Edge (MV3)
- Mozilla Firefox (WebExtensions MV3)
"""
import os
import shutil
import zipfile

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DIST_DIR = os.path.join(BASE_DIR, "dist")

SHARED_FILES = [
    "background.js",
    "content.js",
    "popup.html",
    "popup.js",
    "popup.css",
]

TARGETS = {
    "chrome": "manifest.json",
    "edge": "manifest.edge.json",
    "firefox": "manifest.firefox.json",
}

def build_all():
    if os.path.exists(DIST_DIR):
        shutil.rmtree(DIST_DIR)
    os.makedirs(DIST_DIR, exist_ok=True)

    built_archives = {}
    for target, manifest_src in TARGETS.items():
        target_dir = os.path.join(DIST_DIR, target)
        os.makedirs(target_dir, exist_ok=True)

        # Copy manifest as manifest.json
        shutil.copy2(os.path.join(BASE_DIR, manifest_src), os.path.join(target_dir, "manifest.json"))

        # Copy shared extension code
        for fname in SHARED_FILES:
            shutil.copy2(os.path.join(BASE_DIR, fname), os.path.join(target_dir, fname))

        # Copy icons
        icons_src = os.path.join(BASE_DIR, "icons")
        if os.path.exists(icons_src):
            shutil.copytree(icons_src, os.path.join(target_dir, "icons"))

        # Create zip archive
        archive_ext = "xpi" if target == "firefox" else "zip"
        archive_path = os.path.join(DIST_DIR, f"nudgeshield-{target}.{archive_ext}")
        with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for root, _, files in os.walk(target_dir):
                for file in files:
                    full_path = os.path.join(root, file)
                    rel_path = os.path.relpath(full_path, target_dir)
                    zf.write(full_path, rel_path)

        built_archives[target] = archive_path
        print(f"Built {target} package: {archive_path}")

    return built_archives

if __name__ == "__main__":
    build_all()
