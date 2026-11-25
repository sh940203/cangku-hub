# cangku-hub

倉庫工作台。規格見 `docs/`，開發規則見 `CLAUDE.md`。

## 本機開發

```bash
pnpm install
cp .env.example .env.local   # 本機可用 TURSO_DATABASE_URL=file:local.db
pnpm db:migrate              # 套用 db/migrations
pnpm db:check                # 列出資料表，確認連線
pnpm dev
```

Service worker 在 `pnpm dev` 時停用。要測 PWA／離線找貨，用正式建置：

```bash
pnpm build && pnpm start
```

## 測試

```bash
pnpm test        # 單元測試（Vitest）：庫存、訂單匯入、個資過濾、平台檔解析
pnpm test:e2e    # 端對端測試（Playwright）
```

- 端對端測試會自己啟動 `next dev --port 3200`，資料庫用專案目錄下的 `e2e.db`（每次重建，不會碰 `local.db` 或 Turso）。
- 第一次要先裝瀏覽器：`pnpm exec playwright install chromium`。
- `e2e/catalog-sync.spec.ts` 用假的蝦皮「價格及庫存」檔跑一次 MVP 循環：匯入商品 → 回填貨號 → 改成組合 → 部件庫存變動 → 產生庫存檔 → 已上傳。
- 失敗時看 `pnpm exec playwright show-trace test-results/<測試>/trace.zip`。

## 資料庫

- schema：`db/schema.ts`；改完執行 `pnpm db:generate` 產生 migration。
- 示範資料：`pnpm db:seed-demo` 在**空的**資料庫寫入膠條四部件、一車份與一把扳手（不空會拒絕執行）。
- 清空本機資料：`rm local.db && pnpm db:migrate`，之後要重開 `pnpm dev`（舊的連線還指著被刪掉的檔案）。
- 連線遠端 Turso：在 `.env.local` 填 `TURSO_DATABASE_URL`（`libsql://...`）與 `TURSO_AUTH_TOKEN`，再執行 `pnpm db:migrate`。

## Cloudflare

```bash
pnpm preview     # 以 Workers runtime 在本機跑正式建置（wrangler，port 8787）
pnpm run deploy  # 部署到 Cloudflare（需先 `pnpm wrangler login`；`pnpm deploy` 是 pnpm 內建指令，要加 run）
```

正式環境的機密用 `pnpm wrangler secret put TURSO_DATABASE_URL` 等方式設定；本機 preview 讀 `.dev.vars`。

### 正式環境

- 網址：https://cangku-hub.<your-subdomain>.workers.dev ，整個 Worker（含 preview）放在 Cloudflare Access 後面，只允許本 Cloudflare 帳號成員，登入有效 7 天。
- 資料庫：Turso 群組 `cangku`（東京 aws-ap-northeast-1）裡的 `cangku-hub`。Worker secret：`TURSO_DATABASE_URL`、`TURSO_AUTH_TOKEN`（只限這個資料庫的 token）。
- 對正式資料庫跑 migration（token 不落地）：

  ```bash
  TURSO_DATABASE_URL=$(turso db show cangku-hub --url) TURSO_AUTH_TOKEN=$(turso db tokens create cangku-hub) pnpm db:migrate
  ```

## 照片（上架草稿）

- 正式環境存在 R2，Worker binding 名稱 `PHOTOS`；匯出平台上架檔時用 `PHOTOS_PUBLIC_URL`（bucket 的公開網址）組圖片連結。
- 本機 `pnpm dev` 沒有 Cloudflare binding，照片存在專案下的 `.photos/`（不進版控）；E2E 用 `.photos-e2e/`。
- 照片在手機端壓成 JPEG（長邊 1600px、約 1.5 MB 以下），伺服器再以檔頭檢查只收 JPG/PNG、2 MB 以下。檔名是 128 位元隨機字串。
- R2 還沒設定前部署也不會壞：上傳照片會顯示「照片儲存空間還沒設定好」。

## 技術備註

- Next.js 16（Turbopack）。`cacheComponents` 未開啟。
- Service worker 原始碼在 `app/sw.ts`。`pnpm build` 在 `next build` 之後執行 `scripts/build-sw.mjs`，輸出 `public/sw.js`（不進版控）。
- 離線找貨：`/find` 預先快取；資料來自 `/api/snapshot`（NetworkFirst，4 秒逾時改用快取）。App 每次開啟都會在背景更新一次快照。
- 樣式 token 在 `app/globals.css`，對應 `docs/design.md`。
