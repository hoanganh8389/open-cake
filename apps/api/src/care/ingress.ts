// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-11-24 08:34 PM Johnny Chu - Chu Hoàng Anh] PHASE-006/007 — cổng nhận bizcity_touch@1 (contracts/BIZCITY-TOUCH-v1 §1):
//   POST /ingress/v1/touch · Authorization: Bearer <khoá dịch vụ> · X-Bizcity-Signature: t=<unix>,v1=<hex hmac-sha256(bí mật, t + "." + thân THÔ)> · lệch ≤ 300 s ·
//   thân ≤ 256 KB · X-Bizcity-Contract = bizcity_touch@1. Hợp lệ ⇒ MỘT CỬA submitTouchIn (PgCareRepo). Cake không giữ phiên kênh nào (R-CAKE-CELL-1).
// [2027-01-01 02:04 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — người gửi DUY NHẤT là máy kết nối của đơn vị (khoá `ckn.<đơn vị>.…` + bí mật ở channel_links); bỏ đường Hub và CAKE_HUB_KEY / CAKE_HUB_SECRET (ADR-0005).
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { ok } from '@bizcity/platform/core/http';
import { sendNotification } from '@bizcity/platform/core/notify';
import { db } from '@bizcity/platform/db/client';
import { submitTouchIn } from '@open-cake/care-kernel';
import { cakeError, failure, fromKernel, newUlid } from '../runtime.js';
import { PgCareRepo } from './pg-care-repo.js';
import { notifyChanged } from '../stream.js';
import { cakeMetrics } from '../observability.js';
import { withTenant } from '../with-tenant.js';
import { connectorAuth } from './channel-link.js'; // [2026-11-26 09:55 PM Johnny Chu - Chu Hoàng Anh] KN K5 — máy kết nối Tự cài

export const INGRESS_MAX_BYTES = 256 * 1024;
export const INGRESS_SKEW_S = 300;

/** Chữ ký của máy kết nối cho một thân (dùng ở test). */
export const signTouch = (secret: string, body: string, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function verify(headers: Record<string, unknown>, raw: string, secret: string, nowS: number): void {
  if (headers['x-bizcity-contract'] !== 'bizcity_touch@1') throw failure('VALIDATION_ERROR', 'Thiếu hoặc sai X-Bizcity-Contract (cần bizcity_touch@1).');
  const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(String(headers['x-bizcity-signature'] ?? ''));
  if (!m) throw cakeError('CAKE_SIGNATURE_INVALID');
  const t = Number(m[1]);
  if (Math.abs(nowS - t) > INGRESS_SKEW_S) throw cakeError('CAKE_SIGNATURE_INVALID', 'Chữ ký lệch giờ quá 300 giây.');
  if (!same(m[2]!, createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex'))) throw cakeError('CAKE_SIGNATURE_INVALID');
}

export function registerIngress(app: FastifyInstance, opts: { now?: () => number } = {}): void {
  void app.register(async (r) => {
    // Thân THÔ cho chữ ký: bộ đọc JSON riêng của nhánh này (không đụng route khác).
    r.addContentTypeParser('application/json', { parseAs: 'string', bodyLimit: INGRESS_MAX_BYTES }, (req, body, done) => {
      (req as unknown as { rawBody: string }).rawBody = String(body);
      try { done(null, JSON.parse(String(body))); } catch { done(failure('VALIDATION_ERROR', 'Thân không phải JSON.'), undefined); }
    });
    r.post('/ingress/v1/touch', async (req) => {
      const nowS = Math.floor((opts.now?.() ?? Date.now()) / 1000);
      const raw = (req as unknown as { rawBody: string }).rawBody;
      // khoá nối cho biết ĐÚNG đơn vị; khoá lạ / đã đổi ⇒ chặn
      const bearer = String(req.headers.authorization ?? '').replace(/^Bearer /, '');
      const conn = await connectorAuth(db, bearer);
      if (!conn) throw cakeError('CAKE_SIGNATURE_INVALID', 'Khoá máy kết nối không đúng hoặc đã đổi.');
      verify(req.headers, raw, conn.secret, nowS);
      // [2027-01-01 02:37 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-103: từ đây mọi đọc / ghi (kể cả notifyChanged) chạy trong đơn vị của khoá đã kiểm (RLS đóng).
      return withTenant(conn.tenantId, async () => {
        // tài khoản kênh của sự kiện phải thuộc đơn vị của khoá: máy kết nối chỉ nói thay tài khoản kênh của đơn vị mình
        const acc = (req.body as { channelAccount?: { externalAccountId?: string; kind?: string } })?.channelAccount;
        const own = acc?.externalAccountId ? await db.selectFrom('channel_accounts').select('channel_account_id').where('tenant_id', '=', conn.tenantId)
          .where('external_account_id', '=', acc.externalAccountId).where('kind', '=', String(acc.kind)).executeTakeFirst() : undefined;
        // [2027-01-01 02:05 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — 503 thay vì 409: khách nhắn ngay sau khi quét QR, trước bước ghi số ⇒ máy kết nối giữ tin và gửi lại; 4xx thì tin bị bỏ hẳn.
        if (!own) throw failure('NOT_READY', 'Tài khoản kênh chưa được ghi vào Open CRM — hoàn tất bước kết nối.', { reason: 'CAKE_CHANNEL_NOT_CONNECTED' });
        const tenantId = conn.tenantId;
        try {
          const res = await submitTouchIn({ repo: new PgCareRepo(tenantId, db), now: () => new Date().toISOString(), newId: () => newUlid() }, req.body);
          cakeMetrics.touches.inc({ result: res.status }); // [2026-11-25 05:04 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 R-STD-OBS-1 — số đo chạm khách
          if (res.status === 'accepted') await notifyChanged(db, tenantId, ['cake.conversation.manage', 'cake.message.send', 'cake.contact.read', ...(res.accountChanged ? ['cake.channel.manage'] : [])]);
          // [2027-01-01 11:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-209: rời trạng thái đang nối ⇒ báo người lắp kênh (thông báo trong app của nền).
          const ch = res.accountChanged;
          if (ch && ch.from === 'connected') await db.transaction().execute((tx) => sendNotification(tx, tenantId, 'cake.channel', { to: { permission: 'cake:channels-lap' }, title: `Tài khoản ${ch.label} đã ngắt`.slice(0, 200), body: 'Mở Kênh để đăng nhập lại. Tin khách gửi trong lúc ngắt có thể chưa vào hộp thư.', link: '/channels' })); // [2026-11-25 10:02 AM Johnny Chu - Chu Hoàng Anh] PHASE-007 — R-WEB-9: tin vào ⇒ gợi ý (sau commit của kernel)
          return ok({ status: res.status, touchId: res.touchId === null ? null : String(res.touchId), contactId: res.contactId });
        } catch (e) { cakeMetrics.touches.inc({ result: 'rejected' }); throw fromKernel(e); }
      });
    });
  });
}
