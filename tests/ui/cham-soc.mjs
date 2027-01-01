// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:08 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-303/309/311/318 trên trình duyệt thật, bản giả lập: nháp qua F5, mất mạng khoá gửi, ghi chú không thành tin, lưu thông tin ở hồ sơ, "Nhắn tin" mở đúng hội thoại.
// Chạy: pnpm run web:build && (cd apps/web && pnpm exec vite preview --port 4193) ; node tests/ui/cham-soc.mjs http://localhost:4193
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:4193';
const shots = process.argv[3];
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ok = (c, m) => { console.log(`${c ? 'ĐẠT' : 'TRƯỢT'}: ${m}`); if (!c) process.exitCode = 1; };

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/?api=mock#/inbox`);
  await page.waitForSelector('.ditem');
  await page.locator('.ditem').nth(0).click();
  const box = page.locator('#composer');
  await box.fill('nháp chưa gửi');
  await page.reload();
  await page.waitForSelector('#composer');
  ok((await box.inputValue()) === 'nháp chưa gửi', 'nháp còn sau khi tải lại');
  await page.locator('.ditem').nth(1).click();
  ok((await box.inputValue()) === '', 'sang khách khác: ô soạn trống');
  await page.locator('.ditem').nth(0).click();
  ok((await box.inputValue()) === 'nháp chưa gửi', 'về lại: còn chữ');

  await ctx.setOffline(true);
  await page.getByText('Đang giữ nháp trên máy').waitFor({ timeout: 3000 }).catch(() => undefined);
  ok(await page.getByRole('button', { name: 'Gửi', exact: true }).isDisabled(), 'mất mạng: nút Gửi khoá');
  await ctx.setOffline(false);

  const bubbles = await page.locator('.dmsg').count();
  await page.getByRole('button', { name: 'Ghi chú nội bộ' }).click();
  await page.getByLabel('Soạn ghi chú nội bộ').fill('khách hay nhận sau 17 giờ');
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await page.locator('.msgs .note', { hasText: 'khách hay nhận sau 17 giờ' }).waitFor({ timeout: 5000 }).catch(() => undefined);
  ok((await page.locator('.msgs .note', { hasText: 'khách hay nhận sau 17 giờ' }).count()) === 1 && (await page.getByLabel('Soạn ghi chú nội bộ').inputValue()) === '', 'ghi chú đã lưu, ô ghi chú trống');
  ok((await page.locator('.dmsg').count()) === bubbles, 'ghi chú hiện trong dòng chat, không thành tin gửi khách');
  if (shots) await page.screenshot({ path: `${shots}/ghi-chu.png` });
  await page.getByRole('button', { name: 'Trả lời khách' }).click();

  const card = page.getByText('Lưu thông tin từ tin này?');
  await card.waitFor({ timeout: 5000 }).catch(() => undefined);
  ok((await card.count()) === 1, 'tin của khách có địa chỉ ⇒ có thẻ gợi ý');
  await page.locator('.msgs').getByRole('button', { name: 'Lưu', exact: true }).click();
  await card.waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined);
  ok((await card.count()) === 0, 'lưu xong thẻ biến mất');

  await page.getByRole('button', { name: 'Mở Contact 360' }).click();
  await page.getByRole('button', { name: 'Thêm thông tin' }).click();
  await page.getByRole('dialog').locator('input.input').fill('12 Láng Hạ, Đống Đa');
  await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
  await page.getByText('12 Láng Hạ, Đống Đa').waitFor({ timeout: 5000 });
  ok(true, 'hồ sơ: lưu địa chỉ và hiện ở "Thông tin đã lưu"');
  if (shots) await page.screenshot({ path: `${shots}/ho-so.png` });
  await page.getByRole('button', { name: 'Nhắn tin' }).click();
  await page.waitForSelector('#composer');
  ok(new URL(page.url()).hash.includes('conv='), '"Nhắn tin" mở đúng hội thoại (có conv trên URL)');
  ok(errors.length === 0, `không lỗi trang${errors.length ? `: ${errors[0]}` : ''}`);
} finally {
  await browser.close();
}
