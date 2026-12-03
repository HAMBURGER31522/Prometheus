import "../features/mindmap/mindmap.css";
import { MindmapCanvas } from "../features/mindmap/MindmapCanvas";
import type { MindmapTree } from "../shared/api";
import { clock, videoMoment } from "../shared/format";
import { type Note, itemHref, useResource } from "./content";
import { LoadFailure } from "./LoadFailure";

export default function Mindmap({ note }: { note: Note }) {
  const tree = useResource<MindmapTree>(note.resources.mindmap, "json");
  if (tree.error) return <LoadFailure label="思维导图" retry={tree.retry} />;
  if (!tree.data) return <p className="empty" role="status">正在打开导图…</p>;
  return <MindmapCanvas tree={tree.data} web
    tools={note.resources.outline && <a className="btn small" href={note.resources.outline} download>下载大纲</a>}
    links={(seconds) => {
      const source = videoMoment(note.source, seconds);
      return <>
        {note.resources.report && <a className="btn small" href={itemHref(note.id, "report", seconds)}>在精读中查看</a>}
        {source && <a className="btn small quiet" href={source} target="_blank" rel="noreferrer">视频 {clock(seconds)} ↗</a>}
      </>;
    }} />;
}
