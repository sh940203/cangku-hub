import { expect, test } from "@playwright/test";
import { pngPhoto } from "./fixtures";

// 5a: a draft collects photos (compressed on the phone) and facts before any product exists.
test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 390, height: 844 } }); // phone-sized

let draftUrl = "";
const photo = (name: string, rgb: [number, number, number]) => ({
  name,
  mimeType: "image/png",
  buffer: pngPhoto(2400, 1800, rgb), // bigger than 1600 px so compression has work to do
});

test("an empty list says how to start", async ({ page }) => {
  await page.goto("/list");
  await expect(page.getByText("還沒有上架草稿")).toBeVisible();
});

test("create a draft and upload photos", async ({ page }) => {
  await page.goto("/list");
  await page.getByRole("button", { name: "新增草稿" }).click();
  await expect(page).toHaveURL(/\/list\/\d+$/);
  draftUrl = new URL(page.url()).pathname;

  await page.locator('input[type="file"]').setInputFiles([photo("red.png", [200, 30, 30]), photo("blue.png", [30, 30, 200])]);
  await expect(page.getByText("2 / 9")).toBeVisible();
  const imgs = page.locator("main img");
  await expect(imgs).toHaveCount(2);
  await expect(page.getByAltText("主圖")).toBeVisible();

  // Stored as a compressed JPEG no larger than 1600 px.
  const src = await imgs.first().getAttribute("src");
  expect(src).toMatch(/^\/api\/photos\/p\/[0-9a-f]{32}\.jpg$/);
  const res = await page.request.get(src!);
  expect(res.headers()["content-type"]).toBe("image/jpeg");
  const size = await imgs.first().evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(size).toEqual([1600, 1200]);
});

test("set the cover, delete a photo", async ({ page }) => {
  await page.goto(draftUrl);
  const second = await page.locator("main img").nth(1).getAttribute("src");
  await page.getByRole("button", { name: "設為主圖" }).click();
  await expect(page.getByAltText("主圖")).toHaveAttribute("src", second!);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "刪除", exact: true }).nth(1).click();
  await expect(page.getByText("1 / 9")).toBeVisible();
  await expect(page.getByAltText("主圖")).toHaveAttribute("src", second!);
});

test("rejects files that are not photos", async ({ page, request }) => {
  const id = draftUrl.split("/").pop();
  const res = await request.post(`/api/drafts/${id}/photos`, { data: Buffer.from("<svg onload=alert(1)>"), headers: { "content-type": "image/jpeg" } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error).toContain("JPG");
  expect((await request.get("/api/photos/p/../../package.json")).status()).toBe(404);
  await page.goto(draftUrl);
  await expect(page.getByText("1 / 9")).toBeVisible();
});

test("save the facts and see them in the list", async ({ page }) => {
  await page.goto(draftUrl);
  await page.locator('textarea[name="notes"]').fill("魔戒 索倫之劍 鋁合金護手 鋅合金手柄 附壁掛展示板");
  await page.locator('textarea[name="referenceText"]').fill("https://example.com/sauron-sword");
  await page.locator('input[name="weightG"]').fill("1750");
  await page.locator('input[name="lengthCm"]').fill("131");
  await page.locator('input[name="widthCm"]').fill("32.5");
  await page.locator('input[name="heightCm"]').fill("7.5");
  await page.getByLabel("刀劍槍械").check();
  await page.getByLabel("7-ELEVEN").check();
  await page.getByLabel("蝦皮店到店", { exact: true }).check();
  await page.getByRole("button", { name: "儲存草稿" }).click();
  await expect(page.getByText("已儲存。")).toBeVisible();
  await page.reload();
  await expect(page.locator('input[name="widthCm"]')).toHaveValue("32.5");
  await expect(page.getByLabel("刀劍槍械")).toBeChecked();
  await expect(page.getByLabel("7-ELEVEN")).toBeChecked();
  await expect(page.getByLabel("蝦皮店到店", { exact: true })).toBeChecked();
  await expect(page.getByLabel("全家")).not.toBeChecked();

  await page.goto("/list");
  const row = page.getByRole("link", { name: /魔戒 索倫之劍/ });
  await expect(row).toContainText("1 張照片");
  await expect(row.locator("img")).toBeVisible();
});

test("rejects bad numbers", async ({ page }) => {
  await page.goto(draftUrl);
  await page.locator('input[name="weightG"]').fill("1.5kg");
  await page.getByRole("button", { name: "儲存草稿" }).click();
  await expect(page.getByText("重量請填 0 以上的整數")).toBeVisible();
});

test("delete the draft and its photos", async ({ page, request }) => {
  await page.goto(draftUrl);
  const cover = await page.getByAltText("主圖").getAttribute("src");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "刪除草稿" }).click();
  await expect(page).toHaveURL(/\/list$/);
  await expect(page.getByText("還沒有上架草稿")).toBeVisible();
  expect((await request.get(cover!)).status()).toBe(404);
});
