import { useEffect, useState } from "react";

import { FillMindmap, FillReport } from "../../shared/FillIn";
import type { ReaderProps } from "../../shared/LibraryPage";
import { useNav } from "../../shared/NavContext";
import { type MindmapTree, api, itemTitle } from "../../shared/api";
import { clock, momentLink } from "../../shared/format";
import { downloadText, openExternal } from "../../shared/platform";
import { MindmapCanvas } from "./MindmapCanvas";

export function MindmapView(props: ReaderProps) {
  if (!props.item.outputs.mindmap) {
    return props.item.outputs.report ? <FillMindmap {...props} /> : <FillReport {...props} map />;
  }
  return <Map item={props.item} refresh={props.refresh} />;
}

function Map({ item, refresh }: ReaderProps) {
  const [tree, setTree] = useState<MindmapTree | null>(null);
  const [missing, setMissing] = useState(false);
  const { go } = useNav();

  useEffect(() => {
    let alive = true;
    api.mindmapTree(item.id)
      .then((value) => {
        if (!alive) return;
        setTree(value);
        setMissing(false);
      })
      .catch(() => alive && setMissing(true));
    return () => { alive = false; };
  }, [item.id, item.mindmap_status]);

  const regenerate = async () => {
    await api.regenerateMindmap(item.id);
    await refresh();
  };

  if (!tree) {
    const failed = item.mindmap_status === "failed";
    // Items migrated from the first version only have the old Markdown outline.
    const legacy = missing && item.mindmap_status === "ok";
    const text = failed
      ? "这个视频的导图没有生成成功。"
      : legacy
        ? "这是旧版的导图，重新生成后才能在画布上显示。"
        : missing
          ? "导图正在生成…"
          : "正在打开导图…";
    return (
      <div className="page">
        <p className={failed ? "notice danger" : "notice"}>{text}</p>
        {failed && item.mindmap_error && <p className="muted mind-reason">原因：{item.mindmap_error}</p>}
        {(failed || legacy) && (
          <button type="button" className="btn" style={{ marginTop: 14 }} onClick={regenerate}>
            重新生成导图
          </button>
        )}
      </div>
    );
  }

  return <MindmapCanvas key={item.id + item.mindmap_status} tree={tree}
    tools={<>
      {item.mindmap_status === null && <span className="badge accent">重新生成中…</span>}
      <button type="button" className="btn small" onClick={async () =>
        downloadText(`${itemTitle(item)} 思维导图.md`, await api.mindmapMarkdown(item.id), "text/markdown")}>导出 .md</button>
      <button type="button" className="btn small quiet" onClick={regenerate}>重新生成</button>
    </>}
    links={(seconds) => <>
      <button type="button" className="btn small" onClick={() => openExternal(momentLink(item.platform, item.video_id, seconds))}>
        在视频中打开 {clock(seconds)}
      </button>
      <button type="button" className="btn small quiet" onClick={() => go({ type: "tab", tab: "library", at: seconds })}>
        在精读中查看
      </button>
    </>} />;
}
