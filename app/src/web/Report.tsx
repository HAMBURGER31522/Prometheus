import { ReportReader } from "../features/report/ReportReader";
import "../features/report/report.css";
import type { Coverage } from "../shared/api";
import { type Note, useResource } from "./content";
import { LoadFailure } from "./LoadFailure";

export default function Report({ note, at }: { note: Note; at?: number }) {
  const url = note.resources.report!;
  const report = useResource<string>(url, "text");
  const coverage = useResource<Coverage>(note.resources.coverage, "json");
  if (report.error) return <LoadFailure label="精读报告" retry={report.retry} />;
  if (report.data === undefined) return <p className="empty" role="status">正在打开报告…</p>;
  return <ReportReader text={report.data} base={url} at={at} coverage={coverage.data} />;
}
