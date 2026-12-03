import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import MarkdownIt from "markdown-it";
import { parseSrt, readJson, toSrt, toTxt, validateSegments, validateTree } from "./content-formats.mjs";

const app = fileURLToPath(new URL("../", import.meta.url));
const content = resolve(app, "../content");
const dist = join(app, "dist-web");
const names = ["summary.md", "report.html", "mindmap.md", "mindmap.json",
  "segments.json", "segments.raw.json", "subtitles.srt", "subtitles.txt", "coverage.json"];
const images = /\.(avif|gif|jpe?g|png|svg|webp)$/i;
const maxBytes = 25 * 1024 * 1024;
const markdown = new MarkdownIt({ html: false, linkify: true });

function fail(file, field, message) {
  throw new Error(`${file.split(sep).join("/")} [${field}] ${message}`);
}

function localRef(value, file, files, image) {
  if (value.startsWith("#")) return;
  if (/^https?:\/\//i.test(value) || (!image && value.startsWith("mailto:")) || (image && /^data:image\//i.test(value))) return;
  let path;
  try {
    path = decodeURIComponent(value.split(/[?#]/, 1)[0]).replace(/^\.\//, "");
  } catch {
    fail(file, "引用", `无效的路径编码 ${value}`);
  }
  if (!files.has(path) || (image && !path.startsWith("assets/"))) {
    fail(file, image ? "图片" : "链接", `找不到可发布的本篇文件 ${value}`);
  }
}

const defaultLink = markdown.renderer.rules.link_open;
markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
  const token = tokens[index];
  const href = token.attrGet("href");
  localRef(href, env.file, env.files, false);
  return defaultLink ? defaultLink(tokens, index, options, env, renderer) : renderer.renderToken(tokens, index, options);
};
const defaultImage = markdown.renderer.rules.image;
markdown.renderer.rules.image = (tokens, index, options, env, renderer) => {
  const token = tokens[index];
  localRef(token.attrGet("src"), env.file, env.files, true);
  token.attrSet("loading", env.images++ === 0 ? "eager" : "lazy");
  token.attrSet("decoding", "async");
  return defaultImage(tokens, index, options, env, renderer);
};

function markdownPage(text, title, file, files) {
  const escape = markdown.utils.escapeHtml;
  const env = { file, files, images: 0 };
  const tokens = markdown.parse(text, env);
  const first = tokens[0];
  if (first?.tag !== "h1") {
    tokens.unshift(...markdown.parse(`# ${title.replace(/[\\`*_\[\]#<>]/g, "\\$&")}\n`, env));
  }
  let section = null;
  let lastTime;
  for (const [index, token] of tokens.entries()) {
    if (token.type === "heading_open" && /^h[2-6]$/.test(token.tag)) {
      token.attrSet("id", `section-${index}`);
      const heading = tokens[index + 1];
      const timestamp = /^\[?(?:(\d+):)?(\d{1,3}):([0-5]\d)\]?\s+/.exec(heading.content);
      if (token.tag === "h2" && timestamp) {
        const seconds = Number(timestamp[1] || 0) * 3600 + Number(timestamp[2]) * 60 + Number(timestamp[3]);
        if (section && seconds >= lastTime) section.attrSet("data-end", String(seconds));
        token.attrSet("data-start", String(seconds));
        token.attrSet("data-end", String(Number.MAX_SAFE_INTEGER));
        const opening = heading.children[0];
        if (opening?.type === "text" && opening.content.startsWith(timestamp[0])) {
          const time = new token.constructor("html_inline", "", 0);
          time.content = `<span class="section-time">${escape(timestamp[0].trim())}</span> `;
          opening.content = opening.content.slice(timestamp[0].length);
          heading.children.unshift(time);
        }
        section = token;
        lastTime = seconds;
      }
    }
    if (token.type === "table_open") token.attrSet("class", "markdown-table");
    if (token.type === "inline" && token.children?.length === 1 && token.children[0].type === "image" && tokens[index - 1]?.type === "paragraph_open") {
      // A standalone image gets a real caption, shared by the paper and lightbox.
      const open = tokens[index - 1];
      const close = tokens[index + 1];
      open.tag = close.tag = "figure";
      const alt = token.children[0].content;
      if (alt) {
        const caption = new token.constructor("html_inline", "", 0);
        caption.content = `<figcaption>${escape(alt)}</figcaption>`;
        token.children.push(caption);
      }
    }
  }
  const body = markdown.renderer.render(tokens, markdown.options, env)
    .replaceAll('<table class="markdown-table">', '<div class="markdown-table"><table>')
    .replaceAll("</table>", "</table></div>");
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title></head><body><main class="paper markdown-paper">${body}</main></body></html>\n`;
}

async function assetFiles(dir, prefix = "assets") {
  const paths = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) paths.push(...await assetFiles(join(dir, entry.name), name));
    if (entry.isFile() && images.test(entry.name)) paths.push(name);
  }
  return paths.sort();
}

async function inspect(root, id) {
  const dir = join(root, id);
  const input = `content/${id}`;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) fail(input, "id", "使用 ASCII 小写字母、数字和单个连字符");
  const entries = await readdir(dir, { withFileTypes: true });
  const files = new Set(entries.filter((entry) => entry.isFile() && names.includes(entry.name)).map((entry) => entry.name));
  if (entries.some((entry) => entry.name === "assets" && entry.isDirectory())) {
    for (const file of await assetFiles(join(dir, "assets"))) files.add(file);
  }
  const metaFile = `${input}/entry.json`;
  if (!entries.some((entry) => entry.name === "entry.json" && entry.isFile())) fail(metaFile, "文件", "缺少 entry.json");
  const meta = await readJson(join(dir, "entry.json"), metaFile);
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) fail(metaFile, "JSON", "需要一个对象");
  if (typeof meta.title !== "string" || !meta.title.trim()) fail(metaFile, "title", "需要非空标题");
  const date = new Date(meta.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== meta.date) {
    fail(metaFile, "date", "需要有效的 YYYY-MM-DD 日期");
  }
  for (const field of ["category", "description", "uploader"]) {
    if (meta[field] !== undefined && typeof meta[field] !== "string") fail(metaFile, field, "需要文本");
  }
  if (meta.tags !== undefined && (!Array.isArray(meta.tags) || meta.tags.some((tag) => typeof tag !== "string"))) {
    fail(metaFile, "tags", "需要文本数组");
  }
  if (meta.source !== undefined) {
    const source = typeof meta.source === "string" ? URL.parse(meta.source) : null;
    if (source?.protocol !== "https:" || source.username || source.password) {
      fail(metaFile, "source", "需要不带账号凭据的 HTTPS 链接");
    }
  }
  if (meta.duration_s !== undefined && (!Number.isFinite(meta.duration_s) || meta.duration_s < 0)) fail(metaFile, "duration_s", "需要非负秒数");
  const { title, date: published, source, tags = [], uploader, duration_s } = meta;
  let description = meta.description?.trim();
  const url = (file) => `/content/${id}/${file.split("/").map(encodeURIComponent).join("/")}`;
  const generated = new Map();
  const resources = {};
  const text = (file) => readFile(join(dir, file), "utf8");
  const json = (file) => readJson(join(dir, file), `${input}/${file}`);
  const expose = (role, file) => {
    if (files.has(file) || generated.has(file)) resources[role] = url(file);
  };
  if (files.has("summary.md")) {
    const summary = await text("summary.md");
    if (!summary.trim()) fail(`${input}/summary.md`, "正文", "需要可读正文");
    const html = markdownPage(summary, title, `${input}/summary.md`, files);
    if (!description) {
      const tokens = markdown.parse(summary, {});
      const first = tokens.findIndex((token) => token.type === "paragraph_open");
      if (first !== -1) description = tokens[first + 1].children
        .filter((token) => token.type === "text" || token.type === "code_inline")
        .map((token) => token.content).join(" ").slice(0, 240).trim();
    }
    if (!files.has("report.html")) generated.set("report.html", html);
  }
  if (files.has("report.html")) {
    const html = await text("report.html");
    if (!html.trim()) fail(`${input}/report.html`, "正文", "需要可读正文");
    const dom = new JSDOM(html);
    try {
      for (const el of dom.window.document.querySelectorAll("img[src], svg image, a[href]")) {
        const image = el.localName !== "a";
        const src = el.getAttribute("src") ?? el.getAttribute("href") ?? el.getAttribute("xlink:href");
        if (src) localRef(src, `${input}/report.html`, files, image);
      }
    } finally {
      dom.window.close();
    }
  }
  expose("report", "report.html");
  expose("markdown", "summary.md");
  if (files.has("coverage.json")) {
    const coverage = await json("coverage.json");
    if (!coverage || !Number.isFinite(coverage.points_total) || !Number.isFinite(coverage.written)
        || !Array.isArray(coverage.skipped) || !Array.isArray(coverage.uncovered)) {
      fail(`${input}/coverage.json`, "coverage", "需要 points_total、written、skipped、uncovered");
    }
    expose("coverage", "coverage.json");
  }
  if (files.has("mindmap.json")) {
    validateTree(await json("mindmap.json"), `${input}/mindmap.json`);
    expose("mindmap", "mindmap.json");
  }
  if (files.has("mindmap.md")) {
    const outline = await text("mindmap.md");
    if (!outline.trim()) fail(`${input}/mindmap.md`, "大纲", "需要可读正文");
    if (!resources.mindmap) generated.set("outline.html", markdownPage(outline, title, `${input}/mindmap.md`, files));
    expose("outline", "mindmap.md");
    expose("outlineHtml", "outline.html");
  }
  const srt = files.has("subtitles.srt") ? parseSrt(await text("subtitles.srt"), `${input}/subtitles.srt`) : undefined;
  const raw = files.has("segments.raw.json")
    ? validateSegments(await json("segments.raw.json"), `${input}/segments.raw.json`) : undefined;
  let segments = srt;
  if (files.has("segments.json")) segments = validateSegments(await json("segments.json"), `${input}/segments.json`);
  else if (srt) generated.set("segments.json", `${JSON.stringify(srt)}\n`);
  if (segments) {
    if (!files.has("subtitles.srt")) generated.set("subtitles.srt", toSrt(segments));
    if (!files.has("subtitles.txt")) generated.set("subtitles.txt", toTxt(segments));
  }
  if (raw && segments) {
    generated.set("subtitles.raw.srt", toSrt(raw));
    generated.set("subtitles.raw.txt", toTxt(raw));
    expose("raw", "segments.raw.json");
    expose("rawSrt", "subtitles.raw.srt");
    expose("rawTxt", "subtitles.raw.txt");
  }
  expose("subtitles", "segments.json");
  expose("srt", "subtitles.srt");
  if (files.has("subtitles.txt") && !(await text("subtitles.txt")).trim()) {
    fail(`${input}/subtitles.txt`, "正文", "需要可读字幕");
  }
  expose("txt", "subtitles.txt");
  const view = resources.report ? "report"
    : resources.mindmap || resources.outline ? "mindmap"
    : resources.subtitles || resources.txt ? "subtitles" : null;
  if (!view) fail(input, "成果", "需要可读的总结、导图或字幕");
  const row = {
    id, title: title.trim(), date: published, category: meta.category?.trim() || "未分类",
    source, tags, description, uploader, duration_s, href: `/#/items/${id}/${view}`, resources,
  };
  return { dir, row, files, generated };
}

export async function buildContent({ root = content, out = dist, check = false } = {}) {
  const entries = await readdir(root, { withFileTypes: true }).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const dirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const items = await Promise.all(dirs.map((id) => inspect(root, id)));
  items.sort((a, b) => b.row.date.localeCompare(a.row.date) || a.row.id.localeCompare(b.row.id, "en"));
  const errors = [];
  for (const { dir, files, generated } of items) {
    for (const file of files) {
      if ((await stat(join(dir, file))).size > maxBytes) errors.push(relative(resolve(app, ".."), join(dir, file)));
    }
    for (const [file, value] of generated) {
      if (Buffer.byteLength(value) > maxBytes) errors.push(`content/${basename(dir)}/${file}`);
    }
  }
  if (errors.length) fail(errors.join(", "), "大小", "超过 Cloudflare 单文件 25 MiB 限制");
  const assetCount = items.reduce((count, item) => count + item.files.size + item.generated.size, 2);
  if (assetCount > 20_000) fail("content", "资源数", "超过 Workers 免费方案的 20,000 文件限制");
  if (!check) {
    await mkdir(join(out, "content"), { recursive: true });
    for (const { dir, row, files, generated } of items) {
      const dest = join(out, "content", row.id);
      await mkdir(dest, { recursive: true });
      for (const file of files) {
        await mkdir(dirname(join(dest, file)), { recursive: true });
        await copyFile(join(dir, file), join(dest, file));
      }
      for (const [file, value] of generated) await writeFile(join(dest, file), value);
    }
    const index = items.map(({ row }) => row);
    await writeFile(join(out, "content/index.json"), `${JSON.stringify(index, null, 2)}\n`);
    await writeFile(join(out, "llms.txt"), "# Prometheus\n\n> 公开学习笔记。\n\n- [条目索引](/content/index.json)\n");
  }
  console.log(`Content ${check ? "checked" : "built"}: ${items.length} entries, ${assetCount} files`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildContent({ check: process.argv.includes("--check") }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
