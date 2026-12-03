// 字幕 (PLAN 15.4.5, 15.4.6, 15.4.9): every segment in order, `[时:分:秒] 原文`, virtualised for
// long videos. The corrected text is the default; 「原始识别」 shows what the ASR produced. A
// non-Chinese transcript shows its Chinese translation under each line; 「译文」 hides it, and
// resting the pointer on an English word looks it up (Lookup.tsx).
import { type CSSProperties, useEffect, useState } from "react";

import { FillSubtitles } from "../../shared/FillIn";
import { type ReaderProps } from "../../shared/LibraryPage";
import { type Segment, api, itemTitle } from "../../shared/api";
import { clock, momentLink, sourceLabel } from "../../shared/format";
import { downloadText, openExternal } from "../../shared/platform";
import { ReaderTools, ZoomControls, useZoom } from "../../shared/ReaderTools";
import { useWordLookup } from "./Lookup";
import { SubtitleRows } from "./SubtitleRows";

export function SubtitleView({ item, refresh }: ReaderProps) {
  const [variant, setVariant] = useState<"fixed" | "raw">("fixed");
  const [segments, setSegments] = useState<Segment[] | null>(null);
  const [showZh, setShowZh] = useState(true);
  const { zoom } = useZoom();
  const { wordProps, popup } = useWordLookup();

  useEffect(() => {
    let alive = true;
    setSegments(null);
    api
      .subtitle(item.id, variant)
      .then((rows) => alive && setSegments(rows))
      .catch(() => alive && setSegments([]));
    return () => {
      alive = false;
    };
  }, [item.id, variant, item.subtitle_status]); // a correction made now (PLAN 15.4.15) shows at once

  const rows = segments ?? [];
  const translated = rows.some((segment) => segment.zh);
  const exportAs = async (format: "srt" | "txt") =>
    downloadText(`${itemTitle(item)} 字幕.${format}`, await api.subtitleText(item.id, format, variant));

  return (
    <div className="subtitles" style={{ "--reader-zoom": zoom } as CSSProperties}>
      <ReaderTools>
        <ZoomControls />
      </ReaderTools>
      <div className="subtitle-bar">
        {item.transcript_source && <span className="badge">来源：{sourceLabel(item.transcript_source)}</span>}
        {item.subtitle_status === "ok" && variant === "fixed" && <span className="badge accent">已纠错</span>}
        {item.subtitle_status === "failed" && item.outputs.subtitles && (
          <span className="badge danger">纠错未完成，显示原文</span>
        )}
        {!item.outputs.subtitles && <FillSubtitles item={item} refresh={refresh} />}
        {item.notice && <span className="notice">{item.notice}</span>}
        <span className="spacer" />
        {translated && (
          <label className="switch-label">
            <button
              type="button"
              role="switch"
              className="switch"
              aria-checked={showZh}
              aria-label="译文"
              onClick={() => setShowZh(!showZh)}
            />
            译文
          </label>
        )}
        <label className="switch-label">
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={variant === "raw"}
            aria-label="原始识别"
            onClick={() => setVariant(variant === "raw" ? "fixed" : "raw")}
          />
          原始识别
        </label>
        <button type="button" className="btn small" onClick={() => exportAs("srt")}>
          导出 SRT
        </button>
        <button type="button" className="btn small" onClick={() => exportAs("txt")}>
          导出 TXT
        </button>
      </div>
      {segments === null ? <p className="empty">正在打开字幕…</p>
        : rows.length === 0 ? <p className="empty">这个条目没有字幕。</p>
        : <SubtitleRows rows={rows} showZh={showZh}
            time={(seconds) => (
              <button type="button" className="subtitle-time"
                onClick={() => openExternal(momentLink(item.platform, item.video_id, seconds))}>{clock(seconds)}</button>
            )}
            word={(word, text, index) => <span key={index} className="word" {...wordProps(word)}>{text}</span>} />}
      {popup}
    </div>
  );
}
