// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-427: chữ đang gõ và giỏ của khách A không được theo sang khách B (bản build, bộ giả lập, Chrome).
//   pnpm run web:build && node tests/ui/doi-khach.mjs      (mã thoát 1 = còn lỗi)
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 4187;
const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'apps/web', stdio: 'ignore' });
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
let failed = 0;
const check = (ok, name) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); if (!ok) failed++; };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (let i = 0; i < 40; i++) { try { await page.goto(`http://localhost:${PORT}/#/inbox`); break; } catch { await page.waitForTimeout(250); } }
  const composer = page.locator('#composer');
  const cart = () => page.locator('.dchat .hd button', { hasText: /Đơn nháp|Tạo đơn/ }).innerText();
  await page.locator('.ditem').nth(0).click();
  await composer.fill('chữ riêng của khách A');
  await page.getByTitle('Gửi giá').click();
  await page.locator('.pick-row .add').first().click();
  check(/Đơn nháp · 1 món/.test(await cart()), 'A: giỏ có 1 món');

  await page.locator('.ditem').nth(1).click();
  await page.waitForTimeout(300);
  check((await composer.inputValue()) === '', 'B: ô soạn trống');
  check(!/Đơn nháp/.test(await cart()), 'B: giỏ trống');
  check((await page.locator('.pick-row').count()) === 0, 'B: bảng Gửi giá của A đã đóng');
  await composer.fill('chữ của khách B');

  await page.locator('.ditem').nth(0).click();
  await page.waitForTimeout(300);
  check((await composer.inputValue()) === 'chữ riêng của khách A', 'về A: chữ còn nguyên');
  check(/Đơn nháp · 1 món/.test(await cart()), 'về A: giỏ còn nguyên');
} catch (e) {
  check(false, e.message);
} finally {
  await browser.close();
  preview.kill();
}
process.exit(failed ? 1 : 0);
