import { useVirtualizer } from "@tanstack/react-virtual";
import { type ReactNode, useRef } from "react";

import type { Segment } from "../../shared/api";
import { ScrollArea } from "../../shared/ScrollArea";
import { isForeign, tokenize } from "./words";

export function SubtitleRows({ rows, showZh, time, word }: {
  rows: Segment[];
  showZh: boolean;
  time: (seconds: number) => ReactNode;
  word: (token: string, text: string, key: number) => ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => showZh ? 68 : 44,
    overscan: 12,
    initialRect: { width: 800, height: 720 },
  });

  return (
    <ScrollArea className="subtitle-scroll" ref={scroller}>
      <ul aria-label="字幕" className="subtitle-list" style={{ height: virtual.getTotalSize() }}>
        {virtual.getVirtualItems().map((row) => {
          const segment = rows[row.index];
          return (
            <li key={row.key} data-index={row.index} ref={virtual.measureElement} className="subtitle-row"
              style={{ transform: `translateY(${row.start}px)` }}>
              {time(segment.start)}
              <span className="subtitle-text">
                {isForeign(segment.text) ? tokenize(segment.text)
                  .map((token, index) => token.word ? word(token.word, token.text, index) : token.text) : segment.text}
                {showZh && segment.zh && <span className="subtitle-zh" data-testid="subtitle-zh">{segment.zh}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </ScrollArea>
  );
}
