// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 02:04 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — Open CRM nối TRỰC TIẾP Zalo / Facebook qua máy kết nối của đơn vị (ADR-0005: bỏ BizCity Hub và CAKE_HUB_*).
//   channelTarget(): lệnh ra kênh ⇒ {connector_url}/channel/v1/commands bằng khoá / bí mật của đơn vị.
//   connectorAuth(): cổng nhận đọc tenant_id từ khoá `ckn.<tenant>.<ngẫu nhiên>` ⇒ so khoá + trả bí mật để kiểm chữ ký (thân touch không có tenantId).
import { randomBytes } from 'node:crypto';
import type { Db } from '@bizcity/platform/db/client';
import type { ChannelLink } from '@open-cake/contracts';
import { failure, newUlid, type Ctx, type Handler } from '../runtime.js';
import { open, seal, signBody } from '../orders/clients.js';
import { notifyChanged } from '../stream.js';
import { withTenant } from '../with-tenant.js';

export const CONNECTOR_COMMANDS_PATH = '/channel/v1/commands';
export type ChannelTarget = { base: string; url: string; key: string; secret: string };

/** Đích lệnh của đơn vị. Chưa cấu hình ⇒ NOT_READY (không ghi tin "đang gửi" treo). */
export async function channelTarget(tx: Db, tenantId: string): Promise<ChannelTarget> {
  const l = await tx.selectFrom('channel_links').selectAll().where('tenant_id', '=', tenantId).executeTakeFirst();
  if (!l?.connector_url || !l.key_sealed || !l.secret_sealed) throw failure('NOT_READY', 'Chưa có máy kết nối kênh — mở Cài đặt › Kết nối kênh.');
  const base = l.connector_url.replace(/\/+$/, '');
  return { base, url: base + CONNECTOR_COMMANDS_PATH, key: open(l.key_sealed), secret: open(l.secret_sealed) };
}

/** Cổng nhận: khoá Bearer `ckn.<tenant>.…` ⇒ {tenantId, secret} nếu đúng khoá của đơn vị; sai ⇒ null. */
export async function connectorAuth(tx: Db, bearer: string): Promise<{ tenantId: string; secret: string } | null> {
  const m = /^ckn\.([1-9][0-9]{0,18})\.[A-Za-z0-9_-]{20,}$/.exec(bearer);
  if (!m) return null;
  // [2027-01-01 02:37 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-103: cổng nhận chưa có đơn vị trong ngữ cảnh (RLS đóng) ⇒ đọc trong đơn vị ghi ở khoá; vẫn phải khớp NGUYÊN khoá đã lưu của đơn vị đó. `tx` phải là db gốc.
  const l = await withTenant(m[1]!, async () => tx.selectFrom('channel_links').selectAll().where('tenant_id', '=', m[1]!).executeTakeFirst());
  if (!l?.key_sealed || open(l.key_sealed) !== bearer) return null;
  return { tenantId: m[1]!, secret: open(l.secret_sealed!) };
}

// [2026-11-26 10:06 PM Johnny Chu - Chu Hoàng Anh] KN K7 — gọi API tài khoản của máy kết nối (Bearer khoá nối; POST ký thân như lệnh).
async function connectorCall<T>(tx: Db, tenantId: string, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const t = await channelTarget(tx, tenantId);
  const raw = body === undefined ? undefined : JSON.stringify(body);
  let res: Response;
  try {
    res = await fetch(t.base + path, {
      method, body: raw, signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${t.key}`, ...(raw !== undefined ? { 'content-type': 'application/json', 'x-bizcity-signature': signBody(t.secret, raw) } : {}) },
    });
  } catch { throw failure('NOT_READY', 'Không tới được máy kết nối — kiểm Cài đặt › Kết nối kênh.'); }
  const j = (await res.json().catch(() => null)) as T & { error?: { code?: string; message?: string } } | null;
  if (!res.ok) throw failure(res.status === 404 ? 'NOT_FOUND' : 'CONFLICT', j?.error?.message ?? `Máy kết nối trả ${res.status}`, { reason: 'CAKE_CHANNEL_NOT_CONNECTED' });
  return j as T;
}
type QrView = { status: string; qrDataUri?: string; error?: string };
const qrOut = (flowId: string, q: QrView) => ({ flowId, status: (q.status ?? 'idle') as never, qrRef: q.qrDataUri ?? null, error: q.error ?? null });

/** Sinh khoá nối + bí mật mới của đơn vị (đã mã hoá cho CSDL + bản rõ để trả MỘT lần). Dùng ở cake.channel-link.set và ở cấp khoá lúc cài (connector-link.ts). */
export function issueConnectorKey(tenantId: string) {
  const issued = { key: `ckn.${tenantId}.${randomBytes(24).toString('base64url')}`, secret: randomBytes(32).toString('base64url') };
  return { issued, row: { key_sealed: seal(issued.key), key_prefix: `${issued.key.slice(0, issued.key.indexOf('.', 4) + 5)}…`, secret_sealed: seal(issued.secret) } };
}

async function view(tx: Db, tenantId: string, issued: ChannelLink['issued'] = null): Promise<ChannelLink> {
  const l = await tx.selectFrom('channel_links').selectAll().where('tenant_id', '=', tenantId).executeTakeFirst();
  const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);
  return {
    connectorUrl: l?.connector_url ?? null, keyPrefix: l?.key_prefix ?? null, hasSecret: !!l?.secret_sealed,
    lastOkAt: iso(l?.last_ok_at), lastError: l?.last_error ?? null, issued,
  };
}

export const channelLinkHandlers: Record<string, Handler> = {
  'cake.channel-link.get': ({ tx, tenantId }: Ctx) => view(tx, tenantId),
  'cake.channel-link.set': async ({ tx, tenantId, actor }: Ctx, i) => {
    const prev = await tx.selectFrom('channel_links').selectAll().where('tenant_id', '=', tenantId).executeTakeFirst();
    let issued: ChannelLink['issued'] = null;
    const v: Record<string, unknown> = { mode: 'self', connector_url: i.connectorUrl, updated_by: actor, updated_at: new Date() };
    if (i.rotate || !prev?.key_sealed) {
      const k = issueConnectorKey(tenantId);
      issued = k.issued;
      Object.assign(v, k.row);
    }
    if (prev) await tx.updateTable('channel_links').set(v as never).where('tenant_id', '=', tenantId).execute();
    else await tx.insertInto('channel_links').values({ ...v, tenant_id: tenantId } as never).execute();
    return view(tx, tenantId, issued);
  },
  'cake.channel.connect-start': async ({ tx, tenantId }: Ctx, i) => {
    if (i.channel !== 'zalo_personal' && i.channel !== 'facebook_personal') throw failure('CONFLICT', 'Open CRM đang nối trực tiếp được Zalo cá nhân và Facebook cá nhân; Fanpage, Zalo OA và nhóm Facebook chưa có.', { reason: 'CAKE_CHANNEL_NOT_CONNECTED' });
    const fb = i.channel === 'facebook_personal';
    // [2027-01-01 11:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-209: đăng nhập lại ⇒ dùng đúng phiên máy kết nối của tài khoản đó, không tạo số mới.
    const again = i.channelAccountId ? await tx.selectFrom('channel_accounts').select(['cell_ref', 'channel']).where('tenant_id', '=', tenantId).where('channel_account_id', '=', i.channelAccountId).executeTakeFirst() : undefined;
    if (i.channelAccountId && (!again?.cell_ref || again.channel !== i.channel)) throw failure('NOT_FOUND', 'Không tìm thấy tài khoản kênh để đăng nhập lại.');
    const id = again?.cell_ref ?? i.flowId ?? (await connectorCall<{ account: { id: string } }>(tx, tenantId, 'POST', '/accounts', { label: i.label, ...(fb ? { platform: 'facebook_personal' } : {}) })).account.id;
    if (fb) return { flowId: id, nextStep: 'approve_on_device' as const, qrRef: null }; // Facebook: nhập tài khoản ở giao diện, không QR
    const q = await connectorCall<QrView>(tx, tenantId, 'POST', `/accounts/${encodeURIComponent(id)}/qr`, {});
    return { flowId: id, nextStep: 'qr' as const, qrRef: q.qrDataUri ?? null };
  },
  'cake.channel.connect-status': async ({ tx, tenantId }: Ctx, i) => qrOut(i.flowId, await connectorCall<QrView>(tx, tenantId, 'GET', `/accounts/${encodeURIComponent(i.flowId)}/qr`)),
  'cake.channel.connect-finish': async ({ tx, tenantId, userId }: Ctx, i) => {
    const list = await connectorCall<{ accounts: { id: string; label: string; platform?: string; zaloUid: string | null; fbUid?: string | null; running: boolean }[] }>(tx, tenantId, 'GET', '/accounts');
    const a = list.accounts.find((x) => x.id === i.flowId);
    const fb = a?.platform === 'facebook_personal';
    const uid = fb ? a?.fbUid : a?.zaloUid;
    if (!a || !uid || !a.running) throw failure('CONFLICT', fb ? 'Nick Facebook chưa đăng nhập xong — hoàn tất các bước xác minh rồi thử lại.' : 'Số chưa đăng nhập xong — quét QR rồi thử lại.', { reason: 'CAKE_CHANNEL_NOT_CONNECTED' });
    const channel = fb ? 'facebook_personal' : 'zalo_personal';
    const now = new Date();
    const prev = await tx.selectFrom('channel_accounts').select(['channel_account_id']).where('tenant_id', '=', tenantId).where('channel', '=', channel).where('external_account_id', '=', uid).executeTakeFirst();
    // [2027-01-01 11:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-209: phiên này đang là của một tài khoản khác ⇒ quét nhầm người; giữ nguyên tài khoản cũ.
    const holder = await tx.selectFrom('channel_accounts').select(['external_account_id', 'label']).where('tenant_id', '=', tenantId).where('channel', '=', channel).where('cell_ref', '=', a.id).executeTakeFirst();
    if (holder && holder.external_account_id !== uid) throw failure('CONFLICT', `Bạn vừa đăng nhập bằng một tài khoản khác. Đăng nhập lại đúng tài khoản "${holder.label}", hoặc dùng "Kết nối kênh" để thêm tài khoản mới.`, { reason: 'CAKE_CHANNEL_NOT_CONNECTED' });
    const id = prev?.channel_account_id ?? newUlid();
    if (prev) await tx.updateTable('channel_accounts').set({ cell_ref: a.id, status: 'connected', status_reason: null, status_observed_at: now, connected_at: now, label: a.label }).where('tenant_id', '=', tenantId).where('channel_account_id', '=', id).execute();
    else await tx.insertInto('channel_accounts').values({ channel_account_id: id, tenant_id: tenantId, channel, kind: 'personal', external_account_id: uid, label: a.label, owner_user_id: userId ?? null, cell_ref: a.id, status: 'connected', connected_at: now } as never).execute();
    await notifyChanged(tx, tenantId, ['cake.channel.manage']);
    return { channelAccountId: id, externalAccountId: uid, label: a.label, status: 'connected' as const };
  },
  // [2026-11-26 10:39 PM Johnny Chu - Chu Hoàng Anh] KN W4b-2 — một bước đăng nhập Facebook; thân đi nguyên sang máy kết nối (không giữ lại), kết quả chỉ gồm trạng thái / ô cần nhập.
  'cake.channel.fb-login': async ({ tx, tenantId }: Ctx, i) => {
    const body = i.action === 'start' ? { action: 'start', identifier: i.identifier, password: i.password } : i.action === 'submit' ? { action: 'submit', input: i.answers } : i.action === 'cookies' ? { action: 'cookies', cookies: i.cookies } : { action: i.action };
    const r = await connectorCall<{ login: { status: string; message?: string; fields?: { id: string; type: string; name?: string; description?: string; options?: string[] }[]; uid?: string } }>(tx, tenantId, 'POST', `/accounts/${encodeURIComponent(i.flowId)}/fb-login`, body);
    const l = r.login;
    return { status: l.status as never, message: l.message ?? null, uid: l.uid ?? null, fields: l.fields?.map((f) => ({ id: f.id, type: f.type, name: f.name ?? null, description: f.description ?? null, options: f.options ?? null })) ?? null };
  },
  'cake.channel-link.test': async ({ tx, tenantId }: Ctx) => {
    const t = await channelTarget(tx, tenantId);
    let status = 0;
    try { status = (await fetch(`${t.base}/health`, { headers: { authorization: `Bearer ${t.key}` }, signal: AbortSignal.timeout(5000) })).status; } catch { status = 0; } // nuot-loi: ghi vào last_error
    await tx.updateTable('channel_links').set(status === 200 ? { last_ok_at: new Date(), last_error: null } : { last_error: status ? `HTTP ${status}` : 'không tới được máy kết nối' }).where('tenant_id', '=', tenantId).execute();
    return view(tx, tenantId);
  },
};
