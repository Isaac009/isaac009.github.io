#!/usr/bin/env python3
"""Build the public course ZIP from reviewed workspace files, deterministically."""
import argparse
import hashlib
from pathlib import Path
import zipfile


ROOT = Path(__file__).resolve().parent
ROOT_FILES = {"README.md", "PACKAGING.md", "ros_env.sh", "build_archive.py", "go_to_goal.yaml", "shouter.yaml"}
SKIP_PARTS = {"__pycache__", "build", "install", "log", ".git", ".venv", "venv", ".validation", ".pytest_cache"}


def public_files():
    """Select reviewed content, excluding generated and local development files."""
    for path in sorted(ROOT.rglob("*")):
        relative = path.relative_to(ROOT)
        if path.is_symlink() or not path.is_file():
            continue
        if any(part in SKIP_PARTS or part.endswith(".egg-info") for part in relative.parts):
            continue
        if path.suffix in {".pyc", ".pyo"}:
            continue
        if str(relative) in ROOT_FILES or relative.parts[0] == "bags" or relative.parts[:2] == ("ros2_ws", "src"):
            yield relative.as_posix(), path.read_bytes()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT.parent / "ros-course.zip")
    args = parser.parse_args()
    files = list(public_files())
    manifest = "".join(f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in files).encode()
    files.append(("MANIFEST.sha256", manifest))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(files):
            entry = zipfile.ZipInfo("ros-course/" + name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            entry.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    print(f"Wrote {args.output} ({len(files)} files, {args.output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
