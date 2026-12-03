import { readFile } from "node:fs/promises";

export async function readJson(path, label) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`${label} [JSON] ${error.message}`);
  }
}

export function validateTree(value, file) {
  function visit(node, field, root = false) {
    const types = root ? ["root"] : ["theme", "topic", "leaf"];
    if (!node || typeof node !== "object" || !types.includes(node.type)) {
      throw new Error(`${file} [${field}.type] 需要 ${types.join(" / ")}`);
    }
    if (typeof node.label !== "string" || !node.label.trim()) {
      throw new Error(`${file} [${field}.label] 需要非空标签`);
    }
    for (const key of ["summary", "detail"]) {
      if (node[key] != null && typeof node[key] !== "string") throw new Error(`${file} [${field}.${key}] 需要文本`);
    }
    if (node.time != null && (!Number.isFinite(node.time) || node.time < 0)) {
      throw new Error(`${file} [${field}.time] 需要非负秒数`);
    }
    if (!Array.isArray(node.children)) throw new Error(`${file} [${field}.children] 需要节点数组`);
    node.children.forEach((child, index) => visit(child, `${field}.children[${index}]`));
  }
  if (typeof value?.title !== "string" || !value.title.trim()) throw new Error(`${file} [title] 需要非空标题`);
  visit(value.root, "root", true);
}

export function validateSegments(value, file) {
  if (!Array.isArray(value) || !value.length) throw new Error(`${file} [segments] 需要非空字幕数组`);
  for (const [index, row] of value.entries()) {
    if (!row || !Number.isFinite(row.start) || row.start < 0 || !Number.isFinite(row.end) || row.end < row.start) {
      throw new Error(`${file} [${index}.start/end] 需要非负且有序的起止秒数`);
    }
    if (typeof row.text !== "string" || !row.text.trim() || (row.zh != null && typeof row.zh !== "string")) {
      throw new Error(`${file} [${index}.text/zh] 需要字幕文本，译文可选`);
    }
  }
  return value;
}

export function parseSrt(text, file) {
  const rows = text.replace(/^\uFEFF/, "").trim().split(/\r?\n[\t ]*\r?\n/);
  const time = "(\\d{2,}):([0-5]\\d):([0-5]\\d)[,.](\\d{3})";
  const range = new RegExp(`^${time}\\s*-->\\s*${time}(?:\\s+.*)?$`);
  return validateSegments(rows.map((cue, i) => {
    const lines = cue.split(/\r?\n/);
    if (/^\s*\d+\s*$/.test(lines[0])) lines.shift();
    const clock = range.exec(lines.shift()?.trim() ?? "");
    if (!clock) throw new Error(`${file} [第 ${i + 1} 段时间码] 需要 HH:MM:SS,mmm --> HH:MM:SS,mmm`);
    const seconds = (offset) => Number(clock[offset]) * 3600 + Number(clock[offset + 1]) * 60
      + Number(clock[offset + 2]) + Number(clock[offset + 3]) / 1000;
    return { start: seconds(1), end: seconds(5), text: lines.join("\n") };
  }), file);
}

function timestamp(milliseconds) {
  const two = (n) => String(n).padStart(2, "0");
  const seconds = Math.floor(milliseconds / 1000);
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

function srtTime(seconds) {
  const ms = Math.round(seconds * 1000);
  return `${timestamp(ms)},${String(ms % 1000).padStart(3, "0")}`;
}

export function toSrt(rows) {
  return rows.map(({ start, end, text, zh }, i) =>
    `${i + 1}\n${srtTime(start)} --> ${srtTime(end)}\n${text}${zh ? `\n${zh}` : ""}\n`).join("\n");
}

export function toTxt(rows) {
  return rows.map(({ start, text, zh }) => {
    const prefix = `[${timestamp(Math.floor(start) * 1000)}] `;
    return `${prefix}${text}${zh ? `\n${" ".repeat(prefix.length)}${zh}` : ""}\n`;
  }).join("");
}
