import "../features/subtitle/subtitle.css";
import { type CSSProperties, useState } from "react";

import { SubtitleRows } from "../features/subtitle/SubtitleRows";
import type { Segment } from "../shared/api";
import { clock, videoMoment } from "../shared/format";
import { ReaderTools, ZoomControls, useZoom } from "../shared/ReaderTools";
import { ScrollArea } from "../shared/ScrollArea";
import { type Note, useResource } from "./content";
import { LoadFailure } from "./LoadFailure";
import { useWordLookup } from "./WordLookup";

export default function Subtitles({ note }: { note: Note }) {
  const [raw, setRaw] = useState(false);
  const [showZh, setShowZh] = useState(true);
  const fixed = useResource<Segment[]>(note.resources.subtitles, "json");
  const original = useResource<Segment[]>(raw ? note.resources.raw : undefined, "json");
  const data = raw ? original : fixed;
  const plain = useResource<string>(note.resources.subtitles ? undefined : note.resources.txt, "text");
  const { zoom } = useZoom();
  const { word, popup } = useWordLookup();
  const translated = data.data?.some((segment) => segment.zh) ?? false;
  const txt = raw ? note.resources.rawTxt : note.resources.txt;
  const srt = raw ? note.resources.rawSrt : note.resources.srt;
  return (
    <div className="subtitles web-subtitles" style={{ "--reader-zoom": zoom } as CSSProperties}>
      <ReaderTools><ZoomControls shortcuts={false} /></ReaderTools>
      <div className="subtitle-bar">
        <div className="web-sub-options">
          {translated && <Toggle name="译文" checked={showZh} change={() => setShowZh(!showZh)} />}
          {note.resources.raw && <Toggle name="原始识别" checked={raw} change={() => setRaw(!raw)} />}
        </div>
        <div className="web-sub-download">
          {srt && <a className="btn small" href={srt} download>下载 SRT</a>}
          {txt && <a className="btn small" href={txt} download>下载 TXT</a>}
        </div>
      </div>
      {data.error || plain.error ? <LoadFailure label={raw ? "原始字幕" : "字幕"} retry={data.error ? data.retry : plain.retry} />
        : data.data ? <SubtitleRows rows={data.data} showZh={showZh} word={word}
            time={(seconds) => {
              const url = videoMoment(note.source, seconds);
              return url ? <a className="subtitle-time" href={url} target="_blank" rel="noreferrer">{clock(seconds)}</a>
                : <span className="subtitle-time">{clock(seconds)}</span>;
            }} />
        : plain.data !== undefined ? <ScrollArea className="web-sub-plain"><pre>{plain.data}</pre></ScrollArea>
        : <p className="empty" role="status">正在打开字幕…</p>}
      {popup}
    </div>
  );
}

function Toggle({ name, checked, change }: { name: string; checked: boolean; change: () => void }) {
  return <button type="button" className="btn quiet web-sub-toggle" aria-label={name} role="switch" aria-checked={checked}
    onClick={change}><span className="switch" data-checked={checked} aria-hidden="true" />{name}</button>;
}
