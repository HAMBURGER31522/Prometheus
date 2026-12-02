import { useEffect, useState } from "react";

import { FillReport } from "../../shared/FillIn";
import type { ReaderProps } from "../../shared/LibraryPage";
import { useNav } from "../../shared/NavContext";
import { type Coverage, api } from "../../shared/api";
import { momentLink } from "../../shared/format";
import { openExternal } from "../../shared/platform";
import { ReportReader } from "./ReportReader";

export function ReportView(props: ReaderProps) {
  return props.item.outputs.report ? <Report {...props} /> : <FillReport {...props} />;
}

function Report({ item }: ReaderProps) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const { nav } = useNav();

  useEffect(() => {
    let alive = true;
    setText(null);
    setFailed(false);
    setCoverage(null);
    api.reportHtml(item.id)
      .then((value) => alive && setText(value))
      .catch(() => alive && setFailed(true));
    api.coverage(item.id)
      .then((found) => alive && setCoverage(found))
      .catch(() => undefined);
    return () => { alive = false; };
  }, [item.id]);

  if (failed) return <p className="empty">报告还没有生成。</p>;
  if (text === null) return <p className="empty">正在打开报告…</p>;
  return <ReportReader text={text} at={nav.at} coverage={coverage} openExternal={openExternal}
    onMoment={(seconds) => void openExternal(momentLink(item.platform, item.video_id, seconds))} />;
}
