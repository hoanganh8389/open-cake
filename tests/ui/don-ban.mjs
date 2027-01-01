// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 12:10 PM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-310/326: chốt đơn và thu tiền ngay trong hội thoại (bản build, bộ giả lập, Chrome).
//   pnpm run web:build && node tests/ui/don-ban.mjs      (mã thoát 1 = còn lỗi; SHOT_DIR=<thư mục> để lưu ảnh)
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 4194;
const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'apps/web', stdio: 'ignore' });
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
let failed = 0;
const check = (ok, name) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); if (!ok) failed++; };
const shot = async (page, name) => { if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` }); };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (let i = 0; i < 40; i++) { try { await page.goto(`http://localhost:${PORT}/?api=mock#/inbox`); break; } catch { await page.waitForTimeout(250); } }
  await page.locator('.ditem').nth(0).click();
  await page.getByTitle('Gửi giá').click();
  await page.locator('.pick-row .add').first().click();
  await page.locator('.dchat .hd button', { hasText: /Đơn nháp/ }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Số nhận hàng').fill('0909123456');
  await sheet.getByLabel('Địa chỉ').fill('12 Lê Lợi, Quận 1');
  await shot(page, 'sheet-chot-don');
  await sheet.getByRole('button', { name: 'Chốt đơn' }).click();
  await page.locator('.dchat .msgs .card', { hasText: 'Đã chốt' }).first().waitFor({ timeout: 5000 });
  const card = page.locator('.dchat .msgs .card').last();
  check(/Đã chốt/.test(await card.innerText()), 'thẻ đơn "Đã chốt" hiện trong hội thoại');
  check(/Chưa nối Kế toán/.test(await card.innerText()), 'thẻ ghi "Chưa nối Kế toán"');
  await card.getByRole('button', { name: 'Thêm' }).click();
  await card.getByRole('button', { name: 'Thu tiền' }).click();
  await shot(page, 'sheet-thu-tien');
  await page.getByRole('dialog').getByRole('button', { name: /^Ghi thu/ }).click();
  await page.waitForTimeout(400);
  check(/Đã thu đủ/.test(await card.innerText()), 'thu đủ ⇒ thẻ "Đã thu đủ"');
  check(/Shop đã nhận/.test(await page.locator('#composer').inputValue()), 'câu báo khách điền sẵn ở ô soạn, chưa gửi');
  await shot(page, 'hoi-thoai-sau-thu');
  await page.getByTitle('Mở Contact 360').click();
  await page.getByRole('tab', { name: /Đơn/ }).or(page.getByRole('button', { name: /^Đơn \(/ })).first().click();
  await page.getByText(/đã mua/).waitFor({ timeout: 5000 });
  check(true, 'Contact 360 hiện tổng theo đơn CRM');
  await shot(page, 'contact-360-don');
  check(errors.length === 0, `không lỗi trang ${errors.join(' | ')}`);
} catch (e) {
  check(false, e.message);
} finally {
  await browser.close();
  preview.kill();
}
process.exit(failed ? 1 : 0);
