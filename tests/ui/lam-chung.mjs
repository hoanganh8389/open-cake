// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:44 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312/315/316/317 trên trình duyệt thật (bản giả lập): tin nhắn nhanh "/mã", bảng lệnh Ctrl+K, giao hội thoại, bố cục 390 px.
// Chạy: (cd apps/web && pnpm exec vite --port 4195 --strictPort) ; node tests/ui/lam-chung.mjs http://localhost:4195 <thư-mục-ảnh>
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:4195';
const shots = process.argv[3];
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ok = (c, m) => { if (c) console.log(`ĐẠT: ${m}`); else { console.error(`TRƯỢT: ${m}`); process.exitCode = 1; } };
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const open = async (viewport) => {
  const page = await browser.newPage({ viewport });
  await page.goto(`${base}/?api=mock#/inbox`);
  await page.waitForSelector('.ditem');
  return page;
};
const seen = (page, sel) => page.locator(sel).first().isVisible();
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
try {
  const desk = await open({ width: 1440, height: 900 });
  await desk.waitForSelector('#composer');
  await desk.locator('#composer').fill('/');
  await desk.waitForSelector('.slash');
  await desk.keyboard.press('Enter');
  const filled = await desk.locator('#composer').inputValue();
  ok(filled.length > 10 && !filled.startsWith('/'), '"/" + Enter chèn tin nhắn nhanh');
  await desk.keyboard.press('Control+k');
  await desk.waitForSelector('.sheet.palette');
  await shot(desk, 'bang-lenh');
  await desk.keyboard.type('giao');
  await desk.keyboard.press('Enter');
  await desk.waitForSelector('[role="dialog"] .pitem');
  ok(await seen(desk, '[role="dialog"] .pitem'), 'Ctrl+K → "giao" → Enter mở bảng giao');
  await desk.keyboard.press('Enter');
  await desk.waitForFunction(() => !document.querySelector('[role="dialog"] .pitem'), undefined, { timeout: 5000 }).catch(() => undefined);
  ok(!(await desk.locator('[role="dialog"] .pitem').count()), 'Enter giao cho người đầu danh sách, bảng đóng');

  const phone = await open({ width: 390, height: 844 });
  ok((await seen(phone, '.ditem')) && !(await seen(phone, '#composer')), '390 px: vào hộp thư chỉ thấy danh sách');
  await shot(phone, 'dt-danh-sach');
  await phone.locator('.ditem').first().click();
  await phone.waitForSelector('#composer');
  ok((await seen(phone, '#composer')) && !(await seen(phone, '.ditem')), 'chạm hội thoại ⇒ chỉ thấy khung chat');
  const width = (sel) => phone.locator(sel).first().evaluate((e) => e.getBoundingClientRect().width);
  ok((await width('.dchat')) >= 380 && (await width('#composer')) >= 300, 'khung chat và ô soạn rộng hết màn hình');
  await shot(phone, 'dt-khung-chat');
  await phone.locator('[data-cmd="info"]').click();
  await phone.waitForSelector('.dback');
  ok((await seen(phone, '.dback')) && !(await seen(phone, '#composer')), 'mở hồ sơ ⇒ tầng 360');
  await shot(phone, 'dt-ho-so');
  await phone.locator('.dback').click();
  ok(await seen(phone, '#composer'), 'quay lại từ hồ sơ về khung chat');
  await phone.locator('.dchat .phone-only').first().click();
  await phone.waitForSelector('.ditem');
  ok((await seen(phone, '.ditem')) && !(await seen(phone, '#composer')), 'quay lại lần nữa về danh sách');
  ok(await phone.evaluate(() => document.documentElement.scrollWidth <= 390), 'không cuộn ngang ở 390 px');
} finally {
  await browser.close();
}
