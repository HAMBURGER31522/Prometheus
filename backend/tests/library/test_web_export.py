import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from prometheus import runtime


def _cli(*args) -> str:
    result = subprocess.run(
        [sys.executable, "-m", "prometheus.cli", *map(str, args)],
        env={**os.environ, "PROMETHEUS_FAKE": "1", "PYTHONUTF8": "1"},
        capture_output=True, encoding="utf-8", timeout=60, check=False,
    )
    assert result.returncode == 0, result.stdout + result.stderr
    return result.stdout


def test_cli_exports_full_subtitle_only_and_legacy_markdown_without_touching_the_library(tmp_path):
    library = tmp_path / "本地 学习库"
    out = tmp_path / "仓库 内容"
    url = "https://www.bilibili.com/video/BV1xJYT6EEYc/?p=4"
    _cli("generate", url, "--data-dir", library, "--outputs", "report", "subtitles", "mindmap",
         "--depth", "standard", "--no-figures")
    _cli("generate", "https://youtu.be/dQw4w9WgXcQ", "--data-dir", library, "--outputs", "subtitles")
    index = library / "index.json"
    payload = json.loads(index.read_text(encoding="utf-8"))
    complete = next(row for row in payload["items"] if row["source"]["platform"] == "bilibili")
    subs = next(row for row in payload["items"] if row["source"]["platform"] == "youtube")
    markdown = library / "旧库 条目" / "精读.md"
    markdown.parent.mkdir()
    markdown.write_text("# 旧笔记\n\n一段手写 Markdown。\n", encoding="utf-8")
    payload["items"].append({"id": "legacy-md", "title": "旧笔记", "date": "2025-01-02",
                             "paths": {"md": "旧库 条目/精读.md"}})
    index.write_text(json.dumps(payload), encoding="utf-8")
    original = index.read_bytes()

    _cli("export-web", "--data-dir", library, "--out", out, "--id", complete["id"])
    report = out / complete["id"]
    assert {path.name for path in report.iterdir()} == {
        "report.html", "summary.md", "mindmap.md", "mindmap.json", "segments.json", "segments.raw.json",
        "subtitles.srt", "subtitles.txt", "coverage.json", "entry.json",
    }
    assert json.loads((report / "entry.json").read_text(encoding="utf-8"))["source"] == url
    agent = out / "dot-note" / "summary.md"
    agent.parent.mkdir()
    agent.write_text("Dot 的手写笔记", encoding="utf-8")
    baseline = {path.name: path.read_bytes() for path in report.iterdir()}

    _cli("export-web", "--data-dir", library, "--out", out)
    _cli("export-web", "--data-dir", library, "--out", out, "--id", complete["id"], "--outputs", "subtitles")
    assert {path.name: path.read_bytes() for path in report.iterdir()} == baseline
    assert (out / subs["id"] / "segments.json").is_file()
    assert not (out / subs["id"] / "summary.md").exists()
    assert (out / "legacy-md" / "summary.md").read_bytes() == markdown.read_bytes()
    assert agent.read_text(encoding="utf-8") == "Dot 的手写笔记"
    assert index.read_bytes() == original


@pytest.mark.skipif(sys.platform != "linux", reason="Linux PATH and executable symlinks")
def test_linux_toolchain_finds_pi_script_and_ffmpeg_on_path(tmp_path):
    tools = tmp_path / "Linux 工具"
    tools.mkdir()
    for command in ("node", "ffmpeg", "ffprobe", "cli.js"):
        executable = tools / command
        executable.write_text("#!/usr/bin/env bash\n", encoding="utf-8")
        executable.chmod(0o755)
    (tools / "pi").symlink_to(tools / "cli.js")
    found = runtime.resolve(None, {"PATH": str(tools)})
    assert found.pi_cli == tools / "cli.js"
    assert found.node == tools / "node"
    assert found.ffmpeg == tools / "ffmpeg"
    assert isinstance(found.ffprobe, Path)
