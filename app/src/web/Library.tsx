import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { duration } from "../shared/format";
import { icons } from "../shared/icons";
import { ScrollArea } from "../shared/ScrollArea";
import { type Note, viewList, views } from "./content";

export function Library({ notes, filter, setFilter, scroll }: {
  notes: Note[];
  filter: { category: string; query: string };
  setFilter: (filter: { category: string; query: string }) => void;
  scroll: { current: number };
}) {
  const { category, query } = filter;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersButton = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (area.current) area.current.scrollTop = scroll.current;
  }, [scroll]);
  useEffect(() => {
    if (!filtersOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setFiltersOpen(false);
      filtersButton.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtersOpen]);
  const categories = [...new Set(notes.map((note) => note.category))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = notes.filter((note) => {
    const text = [note.title, note.description, ...note.tags].join(" ").toLocaleLowerCase();
    return (!category || note.category === category) && terms.every((term) => text.includes(term));
  });
  const update = (next: typeof filter) => {
    if (area.current) area.current.scrollTop = 0;
    scroll.current = 0;
    sessionStorage.removeItem("prometheus.library.scroll");
    setFilter(next);
  };
  return (
    <ScrollArea className="web-library" ref={area}>
      <div className="web-shelf">
        <header className="web-shelf-head">
          <h1>知识库</h1>
          <div className="web-filter-search">
            <input type="search" className="input" aria-label="搜索笔记" placeholder="搜索标题、标签或摘要"
              value={query} onChange={(event) => update({ category, query: event.target.value })} />
            {categories.length > 0 && (
              <button type="button" className="btn web-filter-toggle" ref={filtersButton}
                aria-expanded={filtersOpen} aria-controls="web-categories" onClick={() => setFiltersOpen(!filtersOpen)}>
                {category || "分类"}
              </button>
            )}
          </div>
        </header>
        {categories.length > 0 && (
          <nav id="web-categories" className="web-categories" data-open={filtersOpen} aria-label="笔记分类">
            {["", ...categories].map((name) => (
              <button key={name} type="button" className="btn quiet" aria-pressed={category === name} onClick={() => {
                update({ category: name, query });
                setFiltersOpen(false);
                if (filtersButton.current?.offsetParent) filtersButton.current.focus();
              }}>{name || "全部笔记"}</button>
            ))}
          </nav>
        )}
        {notes.length === 0 && <p className="empty">还没有发布笔记。</p>}
        {notes.length > 0 && matches.length === 0 && <div className="empty">
          <p>没有符合条件的笔记。</p>
          <button className="btn" onClick={() => update({ category: "", query: "" })}>清除筛选</button>
        </div>}
        <ol className="web-notes">
          {matches.map((note) => (
            <li key={note.id}>
              <article className="web-note">
                <div className="web-note-date"><time dateTime={note.date}>{note.date}</time></div>
                <div className="web-note-content">
                  <div className="web-note-meta">
                    <span>{note.category}</span>
                    {note.uploader && <span>{note.uploader}</span>}
                    {note.duration_s !== undefined && <span>{duration(note.duration_s)}</span>}
                  </div>
                  <h2><a href={note.href} onClick={() => {
                    scroll.current = area.current?.scrollTop ?? 0;
                    sessionStorage.setItem("prometheus.library.scroll", String(scroll.current));
                  }}>{note.title}</a></h2>
                  {note.description && <p>{note.description}</p>}
                  {note.source && <a className="web-source" href={note.source} target="_blank" rel="noreferrer">原始来源 ↗</a>}
                  <div className="web-note-formats">
                    {viewList(note).map((view) => (
                      <span key={view}>{icons[view === "report" ? "library" : view === "subtitles" ? "subtitle" : "mindmap"]}{views[view]}</span>
                    ))}
                  </div>
                </div>
                <span className="web-note-arrow" aria-hidden="true">↗</span>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </ScrollArea>
  );
}
