"""Author commands. Generation uses the same settings and task queue as the desktop."""

import argparse
import sys
import time
from contextlib import contextmanager
from pathlib import Path

from prometheus import paths, runtime
from prometheus.ingest.links import parse_url
from prometheus.library import items
from prometheus.library.web_export import export_web
from prometheus.settings import store
from prometheus.tasks import outputs

TERMINAL = {"done", "failed", "cancelled", "interrupted"}


@contextmanager
def _author_lock(data_dir: Path):
    path = paths.internal_dir(data_dir) / "generate.lock"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a+b") as lock:
        try:
            if sys.platform == "win32":
                import msvcrt

                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as error:
            raise RuntimeError(f"已有生成进程使用数据目录 {data_dir}") from error
        yield


def _generate(args) -> int:
    from prometheus.server import AppState

    source = parse_url(args.url)
    selected, depth = outputs.from_submit({"outputs": {part: part in args.outputs for part in outputs.PARTS},
                                           **({"depth": args.depth} if args.depth else {})})
    data_dir = args.data_dir.resolve()
    state = AppState(fake=None)
    if not state.fake:
        settings = store.load(data_dir)
        if sys.platform == "linux" and settings["llm"]["agent"] != "pi":
            raise ValueError("Linux 生成使用 Pi 模型配置")
        runtime.activate(state.get_runtime())
    with _author_lock(data_dir):
        state.initialize(data_dir)
        try:
            return _run_item(state, source, selected, depth, args)
        finally:
            state.shutdown()


def _run_item(state, source, selected: dict, depth: str | None, args) -> int:
    data_dir, queue = state.data_dir, state.queue
    existing = items.find_by_video(data_dir, source.platform, source.video_id)
    figures = args.figures if args.figures is not None else store.load(data_dir)["figures_default"]
    if existing is None:
        item_id = items.create_item(data_dir, platform=source.platform, video_id=source.video_id,
                                    source_url=source.canonical_url, figures=int(figures and selected["report"]),
                                    outputs=selected, depth=depth)
    else:
        item_id = existing["id"]
        if existing["status"] in TERMINAL - {"done"} and args.retry:
            items.update_item(data_dir, item_id, status="queued", error_code=None, error_message=None,
                              stage=None, stage_detail=None, started_at=None, finished_at=None, notice=None)
        elif existing["status"] == "done" and any(selected[part] and not outputs.of(existing)[part] for part in selected):
            raise ValueError(f"条目 {item_id} 已生成，已有产物选择与请求不同")
    queue.enqueue(item_id)
    last_stage = None
    print(f"ID {item_id}", flush=True)
    try:
        while True:
            row = items.get_item(data_dir, item_id)
            current = (row["status"], row["stage"], row["stage_detail"])
            if current != last_stage:
                print(" ".join(str(part) for part in current if part), file=sys.stderr, flush=True)
                last_stage = current
            if row["status"] in TERMINAL:
                if row["status"] != "done":
                    print(row.get("error_message") or "可用 --retry 重试已失败或中断的条目。", file=sys.stderr)
                    return 1
                failed = [part for part, field in (("mindmap", "mindmap_status"), ("subtitles", "subtitle_status"))
                          if selected[part] and row.get(field) == "failed"]
                if failed:
                    print(f"部分产物未生成：{', '.join(failed)}", file=sys.stderr)
                    return 1
                print(row["library_path"])
                return 0
            time.sleep(0.2)
    except KeyboardInterrupt:
        queue.cancel(item_id)
        while queue.is_running(item_id):
            time.sleep(0.1)
        return 130


def main() -> int:
    parser = argparse.ArgumentParser(prog="prometheus")
    commands = parser.add_subparsers(required=True, dest="command")
    generate = commands.add_parser("generate", help="从视频生成知识库条目")
    generate.add_argument("url")
    generate.add_argument("--data-dir", type=Path, required=True)
    generate.add_argument("--outputs", choices=outputs.PARTS, nargs="+", default=outputs.PARTS)
    generate.add_argument("--depth", choices=outputs.DEPTHS)
    generate.add_argument("--figures", action=argparse.BooleanOptionalAction)
    generate.add_argument("--retry", action="store_true", help="重试失败或中断的原任务")
    export = commands.add_parser("export-web", help="从现有 PDC 知识库导出公开条目")
    export.add_argument("--data-dir", type=Path, required=True)
    export.add_argument("--out", type=Path, required=True)
    export.add_argument("--id", action="append", default=[])
    export.add_argument("--outputs", choices=outputs.PARTS, nargs="+", default=outputs.PARTS)
    args = parser.parse_args()
    try:
        if args.command == "generate":
            return _generate(args)
        exported = export_web(args.data_dir, args.out, ids=set(args.id), outputs=set(args.outputs))
        for item_id in exported:
            print(f"ID {item_id}")
        return 0
    except (RuntimeError, ValueError, OSError) as error:
        print(f"prometheus: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
