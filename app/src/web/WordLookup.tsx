import { type MouseEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { DICTIONARIES } from "../features/subtitle/words";

export function useWordLookup() {
  const [target, setTarget] = useState<{ word: string; trigger: HTMLElement; pinned?: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const stopTimer = () => clearTimeout(timer.current);
  const close = (focus = false) => {
    stopTimer();
    if (focus) target?.trigger.focus({ preventScroll: true });
    setTarget(null);
  };
  useEffect(() => stopTimer, []);

  useLayoutEffect(() => {
    if (!target || !box.current) return;
    const rect = target.trigger.getBoundingClientRect();
    // The opening transition scales the popup without changing the space it needs.
    const { offsetWidth: width, offsetHeight: height } = box.current;
    const left = Math.max(8, Math.min(rect.left, innerWidth - width - 8));
    const top = rect.bottom + height + 16 > innerHeight ? Math.max(8, rect.top - height - 8) : rect.bottom + 8;
    setPosition({ left, top });
  }, [target]);
  useEffect(() => {
    if (!target) return;
    const outside = (event: Event) => {
      if (!box.current?.contains(event.target as Node) && event.target !== target.trigger) close();
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(true); };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", outside, true);
    window.addEventListener("resize", outside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", outside);
      window.removeEventListener("keydown", onKey);
    };
  }, [target]);

  const onLeave = () => {
    if (target?.pinned || !matchMedia("(hover: hover)").matches) return;
    stopTimer();
    timer.current = window.setTimeout(() => setTarget(null), 250);
  };
  const word = (token: string, text: string, key: number) =>
    <button className="word web-word" key={key} type="button" aria-haspopup="dialog"
      onMouseEnter={(event: MouseEvent<HTMLElement>) => {
        if (target?.pinned || !matchMedia("(hover: hover)").matches) return;
        const trigger = event.currentTarget;
        stopTimer();
        timer.current = window.setTimeout(() => setTarget({ word: token, trigger }), 300);
      }} onMouseLeave={onLeave}
      onClick={(event) => {
        stopTimer();
        setTarget({ word: token, trigger: event.currentTarget, pinned: true });
        const keyboard = event.detail === 0;
        if (keyboard) requestAnimationFrame(() => box.current?.querySelector("a")?.focus());
      }}>{text}</button>;
  const popup = target && createPortal(
    <div className="lookup web-lookup" role="dialog" aria-label="查词" ref={box} style={position}
      onMouseEnter={stopTimer} onMouseLeave={onLeave}>
      <div className="lookup-head"><strong>{target.word}</strong>
        <button className="btn quiet" type="button" aria-label="关闭查词" onClick={() => close(true)}>×</button>
      </div>
      <div className="lookup-links" aria-label="在线词典">
        {DICTIONARIES.map((dictionary) =>
          <a className="btn quiet" key={dictionary.name} href={dictionary.url(target.word)} target="_blank" rel="noreferrer">{dictionary.name}</a>)}
      </div>
    </div>, document.body);
  return { word, popup };
}
