"""Export the public files from a PDC index and per-item structured cache."""

import json
import re
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from prometheus import paths
from prometheus.report.markdown_export import report_to_markdown

PUBLISHED = {
    "html": ("report", "report.html"),
    "md": ("report", "summary.md"),
    "mindmap": ("mindmap", "mindmap.md"),
    "srt": ("subtitles", "subtitles.srt"),
    "txt": ("subtitles", "subtitles.txt"),
}
CACHED = {
    "mindmap": (paths.mindmap_json,),
    "subtitles": (paths.segments_file, paths.raw_segments_file),
    "report": (paths.coverage_file,),
}
READABLE = {"report.html", "summary.md", "mindmap.md", "mindmap.json", "subtitles.srt",
            "subtitles.txt", "segments.json"}


def _inside(root: Path, file: str) -> Path:
    path = (root / file).resolve()
    if not path.is_relative_to(root):
        raise ValueError(f"PDC 路径不在数据目录内：{file}")
    return path


def _export_one(root: Path, out: Path, entry: dict, outputs: set[str]) -> bool:
    item_id = entry["id"]
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", item_id):
        raise ValueError(f"PDC 条目 ID 无效：{item_id}")
    source = entry.get("source") or {}
    meta = {"title": entry["title"], "date": entry["date"], "category": entry.get("category") or "未分类"}
    meta.update({key: entry[key] for key in ("tags", "description") if entry.get(key)})
    meta.update({key: source[key] for key in ("uploader", "duration_s") if source.get(key) is not None})
    if source.get("url"):
        meta["source"] = source["url"]
    dest = out / item_id
    existing = dest / "entry.json"
    if existing.is_file():
        previous = json.loads(existing.read_text(encoding="utf-8"))
        if previous.get("source") != meta.get("source"):
            raise ValueError(f"{dest} 已有条目，来源与 PDC 条目不同")
        meta = {**previous, **meta}

    artifacts = {
        target: _inside(root, entry["paths"][role])
        for role, (part, target) in PUBLISHED.items() if part in outputs and role in entry["paths"]
    }
    for part in outputs:
        for locate in CACHED[part]:
            cached = locate(root, item_id)
            if cached.is_file():
                artifacts[cached.name] = _inside(root, str(cached))
    artifacts = {name: path for name, path in artifacts.items() if path.is_file()}
    if not (READABLE & artifacts.keys()):
        return False

    # Stage a complete entry beside the output directory. A new entry appears
    # in one rename. In an existing entry each selected file is replaced atomically.
    with TemporaryDirectory(prefix=".prometheus-export-", dir=out.parent) as scratch:
        staged = Path(scratch) / item_id
        staged.mkdir()
        for name, file in artifacts.items():
            shutil.copyfile(file, staged / name)
        if "report.html" in artifacts and "summary.md" not in artifacts:
            summary = report_to_markdown(artifacts["report.html"].read_text(encoding="utf-8"))
            if summary.strip():
                (staged / "summary.md").write_text(summary, encoding="utf-8")
        (staged / "entry.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        if not dest.exists():
            staged.replace(dest)
        else:
            for file in sorted(staged.iterdir(), key=lambda path: path.name == "entry.json"):
                file.replace(dest / file.name)
    return True


def export_web(data_dir: Path, out: Path, *, ids: set[str], outputs: set[str]) -> list[str]:
    root = data_dir.resolve()
    out = out.resolve()
    if out.is_relative_to(root):
        raise ValueError("导出目录须在 PDC 数据目录之外")
    index = json.loads((root / "index.json").read_text(encoding="utf-8"))
    entries = index["items"]
    missing = ids - {entry["id"] for entry in entries}
    if missing:
        raise ValueError(f"PDC 索引中没有条目：{', '.join(sorted(missing))}")
    out.mkdir(parents=True, exist_ok=True)
    exported = [entry["id"] for entry in entries
                if (not ids or entry["id"] in ids) and _export_one(root, out, entry, outputs)]
    if ids - set(exported):
        raise ValueError(f"所选条目没有可导出的产物：{', '.join(sorted(ids - set(exported)))}")
    return exported
