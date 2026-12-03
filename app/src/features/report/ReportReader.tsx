import { type RefObject, useEffect, useMemo, useRef, useState } from "react";

import { ReaderTools, ZoomControls, useZoom } from "../../shared/ReaderTools";
import type { Coverage } from "../../shared/api";
import { clock } from "../../shared/format";
import { coverageLabel } from "./coverage";
import { reportThemeVars, themeReport } from "./theme";

type TocItem = { id: string; title: string };

export function ReportReader({ text, at, coverage, onMoment, openExternal, base, label = "精读报告" }: {
  text: string;
  at?: number;
  coverage?: Coverage | null;
  onMoment?: (seconds: number) => void;
  openExternal?: (href: string) => void;
  base?: string;
  label?: string;
}) {
  const [toc, setToc] = useState<TocItem[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);
  const { zoom } = useZoom();
  const html = useMemo(() => {
    const style = getComputedStyle(document.documentElement);
    const vars = reportThemeVars((token) => style.getPropertyValue(token).trim());
    const fonts = base ? Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .filter((rule) => rule.type === CSSRule.FONT_FACE_RULE)
      .map((rule) => rule.cssText).join("\n") : "";
    return themeReport(text, vars, base, fonts);
  }, [text, base]);

  const send = (message: object) => frame.current?.contentWindow?.postMessage(message, "*");

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const data = event.data as { type?: string; href?: string; items?: TocItem[] };
      if (data?.type === "open-external" && typeof data.href === "string" && /^https?:/.test(data.href)) {
        openExternal?.(data.href);
      } else if (data?.type === "toc") {
        setToc(data.items ?? []);
        send({ type: "zoom", value: zoom });
        if (at !== undefined) send({ type: "goto-time", seconds: at });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [at, openExternal, zoom]);

  useEffect(() => {
    send({ type: "zoom", value: zoom });
  }, [zoom]);

  useEffect(() => {
    if (at !== undefined) send({ type: "goto-time", seconds: at });
  }, [at]);

  return (
    <>
      <ReaderTools>
        <TocMenu items={toc} onPick={(id) => send({ type: "goto", id })} />
        {coverage && <CoverageMenu coverage={coverage} onMoment={onMoment} />}
        <ZoomControls shortcuts={!base} />
      </ReaderTools>
      <iframe ref={frame} className="report-frame" title={label}
        sandbox={base ? "allow-scripts allow-popups allow-popups-to-escape-sandbox" : "allow-scripts allow-popups"}
        srcDoc={html} />
    </>
  );
}

/** 「要点 142/146」 (PLAN 15.4.11): what was skipped and why, what was left out; a line opens the video there. */
function CoverageMenu({ coverage, onMoment }: { coverage: Coverage; onMoment?: (seconds: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(open, box, () => setOpen(false));
  return (
    <div className="toc" ref={box}>
      <button type="button" className="btn quiet small" aria-expanded={open} onClick={() => setOpen(!open)}>
        {coverageLabel(coverage)}
      </button>
      {open && (
        <div className="popover coverage-menu" role="dialog" aria-label="要点覆盖">
          <p className="menu-label">跳过 {coverage.skipped.length} 条（有理由，不算漏写）</p>
          {coverage.skipped.map((point) => (
            <button key={point.id} type="button" aria-disabled={!onMoment} onClick={() => onMoment?.(point.start_ms / 1000)}>
              <span className="toc-num">{clock(point.start_ms / 1000)}</span>
              <span>
                <b>{point.reason}</b>　{point.text}
              </span>
            </button>
          ))}
          <div className="menu-sep" />
          <p className="menu-label">未写到 {coverage.uncovered.length} 条</p>
          {coverage.uncovered.map((point) => (
            <button key={point.id} type="button" aria-disabled={!onMoment} onClick={() => onMoment?.(point.start_ms / 1000)}>
              <span className="toc-num">{clock(point.start_ms / 1000)}</span>
              <span>{point.text}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Close a popover on a click outside it or Escape. */
function useDismiss(open: boolean, box: RefObject<HTMLDivElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onEvent = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) {
        if (event instanceof KeyboardEvent) box.current?.querySelector("button")?.focus();
        close();
      }
    };
    window.addEventListener("mousedown", onEvent);
    window.addEventListener("keydown", onEvent);
    return () => {
      window.removeEventListener("mousedown", onEvent);
      window.removeEventListener("keydown", onEvent);
    };
  });
}

function TocMenu({ items, onPick }: { items: TocItem[]; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(open, box, () => setOpen(false));
  return (
    <div className="toc" ref={box}>
      <button
        type="button"
        className="btn quiet small"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={items.length === 0}
        onClick={() => setOpen(!open)}
      >
        目录
      </button>
      {open && (
        <div className="popover toc-menu" role="menu" aria-label="报告目录">
          {items.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              role="menuitem"
              onClick={() => {
                onPick(entry.id);
                setOpen(false);
                box.current?.querySelector("button")?.focus();
              }}
            >
              <span className="toc-num">{String(index + 1).padStart(2, "0")}</span>
              {entry.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
