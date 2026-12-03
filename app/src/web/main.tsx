import "@fontsource/noto-serif-sc/600.css";
import "../shared/tokens.css";
import "../shared/motion.css";
import "../shared/base.css";
import "./web.css";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { Lens } from "../shared/GlassLens";
import { icons } from "../shared/icons";
import { ToolsSlot, ZoomProvider } from "../shared/ReaderTools";
import { type Note, type View, itemHref, readRoute, useResource, viewList, views } from "./content";
import { Library } from "./Library";
import { LoadFailure } from "./LoadFailure";

const Report = lazy(() => import("./Report"));
const Mindmap = lazy(() => import("./Mindmap"));
const Subtitles = lazy(() => import("./Subtitles"));

function App() {
  const index = useResource<Note[]>("/content/index.json", "json");
  const [route, setRoute] = useState(readRoute);
  const [filter, setFilter] = useState(() => ({
    category: sessionStorage.getItem("prometheus.library.category") ?? "",
    query: sessionStorage.getItem("prometheus.library.query") ?? "",
  }));
  const scroll = useRef(Number(sessionStorage.getItem("prometheus.library.scroll")) || 0);
  useEffect(() => {
    sessionStorage.setItem("prometheus.library.category", filter.category);
    sessionStorage.setItem("prometheus.library.query", filter.query);
  }, [filter]);
  const capsule = useRef<HTMLElement>(null);
  useEffect(() => {
    const sync = () => setRoute(readRoute());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const note = route.kind === "item" ? index.data?.find((row) => row.id === route.id) : undefined;
  useEffect(() => {
    document.title = note ? `${note.title} · Prometheus` : "知识库 · Prometheus";
  }, [note]);
  return (
    <div className="app web-app">
      <div className="rail web-rail">
        <aside className="sidebar web-capsule" ref={capsule} aria-label="Prometheus">
          <Lens id="lens" target={capsule} radius={22} bezel={16} scale={24} />
          <a className="brand web-brand" href="/#/library" aria-label="Prometheus 知识库">
            <span className="seal" aria-hidden="true">火</span><b>Prometheus</b>
          </a>
          <a href="/#/library" className="web-rail-link" aria-current={route.kind === "library" ? "page" : undefined}>{icons.library} 知识库</a>
          <a className="web-index-link" href="/llms.txt">内容索引 ↗</a>
        </aside>
      </div>
      <main className="stage web-stage" id="main">
        {index.error ? <LoadFailure label="知识库目录" retry={index.retry} />
          : !index.data ? <p className="empty" role="status">正在打开知识库…</p>
          : route.kind === "library" ? <Library notes={index.data} filter={filter} setFilter={setFilter} scroll={scroll} />
          : note && route.kind === "item" ? <Reader key={note.id} note={note} view={route.view} at={route.at} />
          : <div className="empty"><h1>此笔记不存在</h1><a className="btn" href="/#/library">返回知识库</a></div>}
      </main>
    </div>
  );
}

function Reader({ note, view, at }: { note: Note; view: string; at?: number }) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const bar = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState("");
  const available = viewList(note);
  const active = available.find((option) => option === view);
  useEffect(() => setCopied(""), [view, at]);
  return (
    <div className="reader web-reader">
      <header className="reader-bar web-reader-bar" ref={bar}>
        <Lens id="lens2" target={bar} radius={16} bezel={12} scale={17} />
        <div className="web-reader-identity">
          <a className="web-back btn quiet" href="/#/library" aria-label="返回知识库">← <span>知识库</span></a>
          <span className="web-reader-title" data-testid="reader-title">{note.title}</span>
        </div>
        <nav className="web-views" aria-label="阅读视图">
          {available.map((option: View) => (
            <a className="btn quiet" key={option} href={itemHref(note.id, option)} aria-current={option === active ? "page" : undefined}>
              {views[option]}
            </a>
          ))}
        </nav>
        <div className="web-reader-actions">
          <div className="reader-tools" ref={setSlot} />
          {note.source && <a className="btn quiet" href={note.source} target="_blank" rel="noreferrer">来源 ↗</a>}
          {view === "report" && note.resources.markdown && <a className="btn quiet" href={note.resources.markdown} download>MD</a>}
          {view === "mindmap" && !note.resources.mindmap && note.resources.outline && <a className="btn quiet" href={note.resources.outline} download>下载大纲</a>}
          <button className="btn quiet web-copy" type="button" aria-label="复制链接" onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href);
              setCopied("已复制");
            } catch {
              setCopied("可从地址栏复制");
            }
          }}>{icons.link}<span>复制链接</span></button>
          <span className="web-copy-status" role="status">{copied}</span>
        </div>
      </header>
      <div className="reader-body web-reader-body" key={view}>
        <ToolsSlot value={slot}>
          <Suspense fallback={<p className="empty" role="status">正在打开笔记…</p>}>
            {active === "report" ? <Report note={note} at={at} />
              : active === "mindmap" && note.resources.mindmap ? <Mindmap note={note} />
              : active === "mindmap" ? <Report note={note} outline />
              : active === "subtitles" ? <Subtitles note={note} />
              : <div className="empty"><p>这篇笔记没有该视图。</p>{available.map((option) =>
                <a key={option} className="btn" href={itemHref(note.id, option)}>打开{views[option]}</a>)}</div>}
          </Suspense>
        </ToolsSlot>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<ZoomProvider><App /></ZoomProvider>);
