import { expect, test } from "@playwright/test";

test("reads a Git-published Markdown note through Workers static assets", async ({ page, request }) => {
  const requested: string[] = [];
  page.on("request", (event) => requested.push(event.url()));
  await page.goto("/");
  const title = "三个口袋里的钱如何流动";
  await expect(page.getByRole("heading", { name: "知识库", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  expect(requested.filter((url) => url.includes("/content/"))).toEqual(["http://127.0.0.1:8787/content/index.json"]);
  expect(requested.some((url) => /\/assets\/(Mindmap|Subtitles|Report)-/.test(url))).toBe(false);
  await page.getByRole("searchbox").fill("财政");
  await page.getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(/#\/items\/three-pockets\/report$/);
  const frame = page.frameLocator("iframe");
  await expect(frame.getByRole("heading", { name: title })).toBeVisible();
  await expect(frame.getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "目录" }).click();
  await expect(page.getByRole("menuitem", { name: /存量与流量/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "目录" })).toBeFocused();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "MD", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("summary.md");
  await page.reload();
  await expect(frame.getByRole("heading", { name: title })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("searchbox")).toHaveValue("财政");
  await page.goForward();
  await expect(frame.getByRole("heading", { name: title })).toBeVisible();
  expect(requested.every((value) => value.startsWith("http://127.0.0.1:8787/") && !value.includes("/api/"))).toBe(true);
  expect((await request.get("/content/three-pockets/absent.json")).status()).toBe(404);
  expect(await (await request.get("/llms.txt")).text()).toContain("/content/index.json");
});

test("opens, navigates and dismisses a figure, then follows a timed map leaf", async ({ page }) => {
  await page.goto("/#/items/three-pockets/report");
  const paper = page.frameLocator("iframe");
  const figure = paper.getByRole("button", { name: "工资、消费与税费把三类账户连在一起" });
  await expect(figure).toBeVisible();
  expect(await figure.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  await figure.focus();
  await page.keyboard.press("Enter");
  const lightbox = paper.getByRole("dialog", { name: "图片查看器" });
  await expect(lightbox).toBeVisible();
  await lightbox.getByRole("button", { name: "下一张" }).click();
  await expect(lightbox).toContainText("2 / 2");
  await page.keyboard.press("Escape");
  await expect(lightbox).toHaveCount(0);
  await expect(paper.getByRole("button", { name: "余额是时点上的数，流入和流出发生在两个时点之间" })).toBeFocused();

  await page.getByRole("navigation", { name: "阅读视图" }).getByRole("link", { name: "导图" }).click();
  await page.getByRole("button", { name: "适应画布" }).click();
  await page.locator(".mind-label").getByText("存量与流量", { exact: true }).click();
  await expect(page.getByRole("complementary", { name: "节点摘要" })).toContainText("期末余额");
  await page.getByRole("link", { name: "在精读中查看" }).click();
  await expect(page).toHaveURL(/\/report\?t=42$/);
  await expect(paper.locator("h2[data-current-chapter]")).toContainText("存量与流量");
  await page.reload();
  await expect(paper.locator("h2[data-current-chapter]")).toContainText("存量与流量");
});

test("reads legacy HTML, an outline, plain TXT and a Bilibili P3 SRT", async ({ page }) => {
  await page.goto("/#/items/legacy-html/report?t=125");
  const paper = page.frameLocator("iframe");
  await expect(paper.locator("section[data-current-chapter], h2[data-current-chapter]")).toBeAttached();
  const external = paper.getByRole("link", { name: "原报告外链" });
  await expect(external).toHaveAttribute("target", "_blank");
  await expect(external).toHaveAttribute("href", /p=3&t=125/);
  await expect(page.getByRole("button", { name: /要点/ })).toBeVisible();
  await page.getByRole("link", { name: "字幕", exact: true }).click();
  await expect(page.getByText("只从 SRT 恢复字幕时间。")).toBeVisible();
  await expect(page.getByRole("link", { name: "00:02:05" })).toHaveAttribute("href", /p=3&t=125$/);
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.goto("/#/items/plain-subtitles/subtitles");
  await expect(page.getByText("仅有文本的旧字幕。")).toBeVisible();
  await expect(page.getByRole("link", { name: "下载 TXT" })).toBeVisible();
  await expect(page.getByRole("link", { name: "下载 SRT" })).toHaveCount(0);
  await page.goto("/#/items/legacy-outline/mindmap");
  await expect(paper.getByRole("heading", { name: "两种记录" })).toBeVisible();
  await expect(page.getByRole("link", { name: "下载大纲" })).toBeVisible();
});

test("shows a missing view, an unknown note and a recoverable resource error", async ({ page }) => {
  await page.goto("/#/items/unknown/report");
  await expect(page.getByRole("heading", { name: "此笔记不存在" })).toBeVisible();
  await page.goto("/#/items/only-summary/mindmap");
  await expect(page.getByText("这篇笔记没有该视图。")).toBeVisible();
  await expect(page.getByRole("link", { name: "打开精读" })).toBeVisible();
  await page.route("**/content/three-pockets/report.html", (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto("/#/items/three-pockets/report");
  await expect(page.getByRole("alert")).toContainText("精读报告打不开");
  await page.getByRole("button", { name: "重试" }).click();
  await expect(page.frameLocator("iframe").getByRole("heading", { name: "三个口袋里的钱如何流动" })).toBeVisible();
});

test("touch lookup and 1,000 virtual subtitle rows at narrow and tablet widths", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    await page.goto("http://127.0.0.1:8787/#/items/long-subtitles/subtitles");
    const subtitle = page.locator(".subtitle-list");
    await expect(subtitle.getByText("Sentence", { exact: true }).first()).toBeVisible();
    const word = subtitle.getByRole("button", { name: "Compare", exact: true }).first();
    await word.tap();
    const lookup = page.getByRole("dialog", { name: "查词" });
    await expect(lookup).toBeVisible();
    await expect(lookup.getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
    await expect.poll(async () => {
      const bounds = await lookup.boundingBox();
      return Boolean(bounds && bounds.x >= 7 && bounds.x + bounds.width <= 383);
    }).toBe(true);
    await lookup.getByRole("button", { name: "关闭查词" }).tap();
    await expect(word).toBeFocused();
    await expect(lookup).toHaveCount(0);
    await page.getByRole("switch", { name: "原始识别" }).tap();
    await expect(subtitle.getByText("Original", { exact: true })).toBeVisible();
    await expect(page.getByRole("switch", { name: "译文" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "下载 SRT" })).toHaveAttribute("href", /subtitles\.raw\.srt$/);
    await page.getByRole("switch", { name: "原始识别" }).tap();
    await page.getByRole("switch", { name: "译文" }).tap();
    await expect(page.getByTestId("subtitle-zh")).toHaveCount(0);
    await page.setViewportSize({ width: 1024, height: 683 });
    await page.getByRole("switch", { name: "译文" }).tap();
    await page.getByRole("button", { name: "放大正文" }).tap();
    await expect.poll(() => page.locator(".subtitle-scroll").evaluate((scroll) => {
      scroll.scrollTop = scroll.scrollHeight;
      return Boolean(scroll.querySelector('[data-index="999"]'));
    })).toBe(true);
    await expect(page.getByRole("link", { name: "111:00:09" })).toHaveAttribute("href", /&t=399609s$/);
    const positions = await subtitle.locator("li").evaluateAll((items) => items.map((item) => {
      const rect = item.getBoundingClientRect();
      return [rect.top, rect.bottom];
    }));
    expect(positions.length).toBeLessThan(80);
    expect(positions.slice(1).every(([top], index) => top >= positions[index][1] - 1)).toBe(true);
  } finally {
    await page.close();
  }
});
