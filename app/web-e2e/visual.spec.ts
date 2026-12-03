import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const item = "/#/items/three-pockets";
const title = "三个口袋里的钱如何流动";
const viewports = [
  { name: "phone-360", width: 360, height: 800, touch: true },
  { name: "phone-390", width: 390, height: 844, touch: true },
  { name: "phone-landscape", width: 844, height: 390, touch: true },
  { name: "tablet-768", width: 768, height: 512, touch: true },
  { name: "tablet-1024", width: 1024, height: 683, touch: true },
  { name: "tablet-3x2", width: 1200, height: 800, touch: true },
  { name: "tablet-portrait", width: 800, height: 1200, touch: true },
  { name: "desktop", width: 1440, height: 900, touch: false },
  { name: "desktop-200-reflow", width: 720, height: 450, touch: false },
];

test("checks all four views on phones, 3:2 tablets, and desktop", async ({ browser }, info) => {
  test.setTimeout(120_000);
  const baseURL = "http://127.0.0.1:8787";
  for (const { name, width, height, touch } of viewports) {
    const page = await browser.newPage({ baseURL, viewport: { width, height }, hasTouch: touch, isMobile: touch,
      deviceScaleFactor: name === "desktop-200-reflow" ? 2 : 1, reducedMotion: "reduce" });
    try {
      const save = (view: string) => page.screenshot({ path: info.outputPath(`${name}-${view}.png`), animations: "disabled" });
      const checkWidth = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(1);
        const bounds = await page.getByRole("main").boundingBox();
        expect(bounds && bounds.height, name).toBeGreaterThan(height / 2);
      };
      await page.goto("/");
      await expect(page.getByRole("link", { name: title })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await checkWidth();
      await save("library");
      if (name === "phone-390") {
        await page.getByRole("button", { name: "分类", exact: true }).tap();
        await page.getByRole("button", { name: "经济学", exact: true }).tap();
        await expect(page.getByRole("link", { name: title })).toBeVisible();
        await expect(page.getByRole("button", { name: "经济学", exact: true })).toBeFocused();
      }

      await page.goto(`${item}/report`);
      const paper = page.frameLocator("iframe");
      await expect(paper.getByRole("heading", { name: title })).toBeVisible();
      await expect(paper.getByRole("button", { name: /工资、消费与税费/ })).toBeVisible();
      expect(await paper.locator("html").evaluate((el) => el.scrollWidth - el.clientWidth), name).toBeLessThanOrEqual(1);
      await checkWidth();
      await save("report");

      await page.goto(`${item}/mindmap`);
      const map = page.locator(".web-mindmap");
      await expect(map.locator(".mind-node.root")).toBeVisible();
      await checkWidth();
      await map.locator(".mind-node.root").click();
      const details = page.getByRole("complementary", { name: "节点摘要" });
      await expect(details).toBeVisible();
      const canvas = await map.locator(".mind-canvas").boundingBox();
      expect(canvas && canvas.height, name).toBeGreaterThan(115);
      if (touch) {
        const panel = await details.boundingBox();
        expect(panel && canvas && (panel.y >= canvas.y + canvas.height - 1 || panel.x >= canvas.x + canvas.width - 1), name).toBe(true);
        await expect.poll(async () => {
          const root = await map.locator(".mind-node.root").boundingBox();
          return Boolean(root && canvas && root.y >= canvas.y && root.y + root.height <= canvas.y + canvas.height);
        }, { message: name }).toBe(true);
      }
      await save("mindmap");
      await details.getByRole("button", { name: "关闭节点摘要" }).click();
      await expect(details).toHaveCount(0);
      const transform = () => map.locator(".react-flow__viewport").evaluate((el) => (el as HTMLElement).style.transform);
      const before = await transform();
      await map.locator(".react-flow__controls-zoomin").click();
      await expect.poll(transform).not.toBe(before);

      await page.goto(`${item}/subtitles`);
      await expect(page.getByTestId("subtitle-zh").first()).toBeVisible();
      await checkWidth();
      await save("subtitles");
      await page.getByRole("link", { name: "返回知识库" }).click();
      await expect(page.getByRole("link", { name: title })).toBeVisible();
    } finally {
      await page.close();
    }
  }
});

test("records the chapter-to-picture interaction and grayscale spacing", async ({ page }, info) => {
  const record = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`), animations: "disabled" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("link", { name: title }).click();
  const frame = page.frameLocator("iframe");
  await expect(frame.getByRole("heading", { name: title })).toBeVisible();
  await record("motion-1-report");
  await page.getByRole("link", { name: "导图", exact: true }).click();
  await page.getByRole("button", { name: "适应画布" }).click();
  await page.locator(".mind-label").getByText("存量与流量", { exact: true }).click();
  await record("motion-2-map-detail");
  await page.getByRole("link", { name: "在精读中查看" }).click();
  await expect(frame.locator("[data-current-chapter]")).toContainText("存量与流量");
  await frame.getByRole("button", { name: /余额是时点上的数/ }).click();
  await expect(frame.getByRole("dialog", { name: "图片查看器" })).toHaveAttribute("data-open", "");
  await record("motion-3-image-open");
  await page.keyboard.press("Escape");
  await expect(frame.getByRole("dialog", { name: "图片查看器" })).toHaveCount(0);
  await record("motion-4-image-return");
  for (const [name, url, ready] of [
    ["library", "/", page.getByRole("link", { name: title })],
    ["report", `${item}/report`, frame.getByRole("heading", { name: title })],
    ["subtitles", `${item}/subtitles`, page.getByTestId("subtitle-zh").first()],
  ] as const) {
    await page.goto(url);
    await expect(ready).toBeVisible();
    await page.addStyleTag({ content: "#root { filter: grayscale(1); }" });
    await record(`grayscale-${name}`);
  }
});

test("uses pinch on the map and touch scrolling on the reading surface", async ({ browser }) => {
  const page = await browser.newPage({ baseURL: "http://127.0.0.1:8787", viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  try {
    const cdp = await page.context().newCDPSession(page);
    await page.goto(`${item}/mindmap`);
    await expect(page.locator(".mind-node.root")).toBeVisible();
    const viewport = page.locator(".react-flow__viewport");
    const zoom = () => viewport.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
    await expect.poll(zoom).toBeLessThan(1);
    const start = await zoom();
    const points = (distance: number) => [{ x: 195 - distance, y: 214, id: 0 }, { x: 195 + distance, y: 214, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(32) });
    for (const distance of [44, 56, 72, 88]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(distance) });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(zoom).toBeGreaterThan(start);

    await page.goto(`${item}/report`);
    const frame = page.frameLocator("iframe");
    await expect(frame.getByRole("heading", { name: title })).toBeVisible();
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 712 }] });
    for (const y of [652, 572, 492, 402]) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 200, y }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => frame.locator("html").evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
  } finally {
    await page.close();
  }
});

test("copies the article link on a phone", async ({ browser }) => {
  const page = await browser.newPage({ baseURL: "http://127.0.0.1:8787", viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true });
  try {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`${item}/report?t=42`);
    await expect(page.frameLocator("iframe").getByRole("heading", { name: title })).toBeVisible();
    await page.bringToFront();
    await page.getByRole("button", { name: "复制链接" }).tap();
    await expect(page.getByRole("status")).toHaveText("已复制");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  } finally {
    await page.close();
  }
});

test("measures cold mobile load on a throttled Chromium connection", async ({ browser }, info) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    await page.addInitScript(() => {
      const result = { lcp: 0, cls: 0 };
      Object.assign(window, { proofMetrics: result });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) result.lcp = entry.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[]) {
          if (!entry.hadRecentInput) result.cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 70, downloadThroughput: 4_000_000 / 8, uploadThroughput: 1_000_000 / 8,
      connectionType: "cellular4g",
    });
    const requests: string[] = [];
    page.on("request", (request) => requests.push(new URL(request.url()).pathname));
    await page.goto("http://127.0.0.1:8787/", { waitUntil: "networkidle" });
    await expect(page.getByRole("link", { name: title })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const stats = await page.evaluate(() => (window as typeof window & { proofMetrics: { lcp: number; cls: number } }).proofMetrics);
    await writeFile(info.outputPath("mobile-performance.json"), JSON.stringify({ ...stats, requests }, null, 2));
    expect(stats.lcp).toBeGreaterThan(0);
    expect(stats.lcp).toBeLessThanOrEqual(2500);
    expect(stats.cls).toBeLessThanOrEqual(.1);
    expect(requests.filter((url) => url.startsWith("/content/"))).toEqual(["/content/index.json"]);
  } finally {
    await page.close();
  }
});
