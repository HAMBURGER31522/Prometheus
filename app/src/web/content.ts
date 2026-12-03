import { useEffect, useState } from "react";

export const views = { report: "精读", mindmap: "导图", subtitles: "字幕" } as const;
export type View = keyof typeof views;
export type Resource = View | "markdown" | "coverage" | "outline" | "outlineHtml" | "raw" | "srt" | "txt" | "rawSrt" | "rawTxt";

export interface Note {
  id: string;
  title: string;
  date: string;
  category: string;
  tags: string[];
  description?: string;
  source?: string;
  uploader?: string;
  duration_s?: number;
  href: string;
  resources: Partial<Record<Resource, string>>;
}

export function itemHref(id: string, view: View, at?: number) {
  return `/#/items/${id}/${view}${at === undefined ? "" : `?t=${at}`}`;
}

export function readRoute() {
  const hash = location.hash.slice(1);
  if (!hash || hash === "/library") return { kind: "library" } as const;
  const [path, search] = hash.split("?", 2);
  const match = /^\/items\/([a-z0-9-]+)\/([^/]+)$/.exec(path);
  if (!match) return { kind: "unknown" } as const;
  const time = new URLSearchParams(search).get("t");
  const at = time !== null && /^\d+(\.\d+)?$/.test(time) ? Number(time) : undefined;
  return { kind: "item", id: match[1], view: match[2], at } as const;
}

export function useResource<T>(url: string | undefined, format: "json" | "text") {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ url: string; attempt: number; data?: T; error?: boolean }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return format === "json" ? response.json() : response.text();
      })
      .then((data) => setState({ url, attempt, data }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ url, attempt, error: true });
      });
    return () => controller.abort();
  }, [url, format, attempt]);
  return { ...(state?.url === url && state?.attempt === attempt ? state : {}), retry: () => setAttempt(attempt + 1) };
}

export function viewList(note: Note) {
  return (Object.keys(views) as View[]).filter((view) => note.resources[view]
    || (view === "mindmap" && note.resources.outline)
    || (view === "subtitles" && note.resources.txt));
}
