import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildContent } from "./build-content.mjs";

const app = fileURLToPath(new URL("../", import.meta.url));
const scratch = join(app, ".wrangler");
const out = join(scratch, "web-e2e-dist");
const fixture = (name) => new URL(`../../backend/tests/fixtures/${name}`, import.meta.url);
await mkdir(scratch, { recursive: true });
const root = await mkdtemp(join(scratch, "web-e2e-content-"));
assert.equal(dirname(root), scratch);

async function make(id, title, source, files) {
  const dir = join(root, id);
  await mkdir(dir);
  await writeFile(join(dir, "entry.json"), JSON.stringify({ title, date: "2026-10-01", category: "兼容性样本", source }));
  for (const [name, value] of Object.entries(files)) await writeFile(join(dir, name), value);
}

try {
  await cp(join(app, "../content"), root, { recursive: true });
  const legacy = await readFile(fixture("report.html"), "utf8");
  await make("legacy-html", "如何把跨平台读书笔记、术语检索与字幕放进同一个长期知识库", "https://www.bilibili.com/video/BV1xJYT6EEYc/?p=3", {
    "report.html": legacy.replace("</body>", '<a href="https://www.bilibili.com/video/BV1xJYT6EEYc/?p=3&t=125">原报告外链</a></body>'),
    "coverage.json": await readFile(fixture("coverage.json")),
    "subtitles.srt": "1\n00:02:05,000 --> 00:02:07,500\n只从 SRT 恢复字幕时间。\n",
  });
  await make("legacy-outline", "旧版导图大纲", undefined, { "mindmap.md": "# 导图大纲\n\n## 两种记录\n\n- 余额\n- 交易\n" });
  await make("plain-subtitles", "只有 TXT 的条目", undefined, { "subtitles.txt": "仅有文本的旧字幕。\n" });
  await make("only-summary", "只有 Markdown 的条目", undefined, { "summary.md": "# 一份摘要\n\n只有正文。\n" });
  const rows = Array.from({ length: 1000 }, (_, i) => ({
    start: 9 + i * 400, end: 17 + i * 400,
    text: `Sentence ${i + 1}: Compare an unusually long example across two different windows, both in the original and the translation.`,
    zh: `第 ${i + 1} 段译文。超长字幕打开后保留相邻段落的相对距离，并按屏幕宽度重新测量。`,
  }));
  await make("long-subtitles", "长字幕的移动端读法", "https://youtu.be/dQw4w9WgXcQ", {
    "segments.json": JSON.stringify(rows),
    "segments.raw.json": JSON.stringify([{ start: 9, end: 17, text: "Original transcript." }]),
  });

  // Check the same validator before the test-only assets are served.
  const bad = join(root, "broken-example");
  await make("broken-example", "缺配图", undefined, { "summary.md": "![缺图](assets/missing.svg)" });
  await assert.rejects(buildContent({ root, check: true }), /broken-example\/summary\.md.*assets\/missing\.svg/);
  await rm(bad, { recursive: true });
  await rm(out, { recursive: true, force: true });
  await cp(join(app, "dist-web"), out, { recursive: true });
  await buildContent({ root, out });
  const indexPath = join(out, "content/index.json");
  const before = await readFile(indexPath, "utf8");
  await buildContent({ root, out });
  assert.equal(await readFile(indexPath, "utf8"), before);
  const index = JSON.parse(before);
  assert.deepEqual(index, [...index].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id, "en")));
  assert.equal(index.find((row) => row.id === "legacy-html").resources.subtitles, "/content/legacy-html/segments.json");
  assert.equal(index.find((row) => row.id === "legacy-outline").href, "/#/items/legacy-outline/mindmap");
} finally {
  await rm(root, { recursive: true });
}
