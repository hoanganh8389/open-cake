// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 11:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-112: quét MỌI action có REST (sinh từ hợp đồng, action mới tự được phủ):
//   không đăng nhập ⇒ 401 · đăng nhập không quyền ⇒ 403 · chủ đơn vị B gọi với mã của đơn vị A ⇒ không thấy chữ nào của A và không dòng nào của A đổi.
//   Giới hạn: đầu vào sinh máy từ schema; action có ràng buộc ngoài schema dừng ở 400 / 404 (số lượt qua được kiểm đầu vào được chốt sàn ở cuối).
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ALL_ACTIONS, type ActionSpec } from '@open-cake/contracts';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const SECRET = 'wp-sso-bi-mat-quet-don-vi-0123456789abcdef';
const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const ticket = (tenant: string, email: string, perms?: string[]) => {
  const iat = Math.floor(Date.now() / 1000);
  const body = b64(JSON.stringify({ email, tenant, iat, exp: iat + 120, ...(perms ? { perms } : {}) }));
  return `${body}.${b64(createHmac('sha256', SECRET).update(body).digest())}`;
};
const REST = ALL_ACTIONS.filter((a) => a.expose.rest);
const ULID = '01JDAB0000000000000000X001';

describe.skipIf(!url)('quét sai đơn vị và sai quyền trên mọi action', () => {
  let app: FastifyInstance;
  let q: (sql: string, v?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  let end: () => Promise<void>;
  let tenantA = '';
  const ids: Record<string, string> = {};
  const marks: string[] = [];
  const token: Record<'none' | 'b', string> = { none: '', b: '' };

  const login = async (tenant: string, email: string, perms?: string[]) => {
    const r = await app.inject({ method: 'POST', url: '/api/v1/auth/wp-sso', payload: { ticket: ticket(tenant, email, perms) } });
    expect(r.statusCode, r.body).toBe(200);
    return String(r.json().data.token);
  };

  /** Đầu vào tối thiểu theo JSON Schema; trường mã nhận mã THẬT của đơn vị A. */
  function sample(s: any, name = ''): unknown { // eslint-disable-line @typescript-eslint/no-explicit-any -- JSON Schema
    if (ids[name]) return ids[name];
    if (s.const !== undefined) return s.const;
    if (s.enum) return s.enum[0];
    const alt = s.anyOf ?? s.oneOf;
    if (alt) return sample(alt.find((x: { type?: string }) => x.type !== 'null') ?? alt[0], name);
    const type = Array.isArray(s.type) ? s.type[0] : s.type;
    if (type === 'object') return Object.fromEntries(Object.entries(s.properties ?? {}).filter(([k]) => (s.required ?? []).includes(k) || ids[k]).map(([k, v]) => [k, sample(v, k)]));
    if (type === 'array') return s.minItems ? [sample(s.items ?? {}, name.replace(/s$/, ''))] : [];
    if (type === 'integer' || type === 'number') return Math.max(1, s.minimum ?? 1);
    if (type === 'boolean') return true;
    return 'x'.repeat(Math.max(1, s.minLength ?? 1));
  }

  function request(a: ActionSpec, bearer?: string) {
    const [method, path] = a.expose.rest!.split(' ') as ['GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', string];
    const input = sample(z.toJSONSchema(a.input, { io: 'input', unrepresentable: 'any' })) as Record<string, unknown>;
    const target = path.replace(/:([A-Za-z]+)/g, (_, k: string) => { delete input[k]; return encodeURIComponent(ids[k] ?? ULID); });
    const headers = { ...(bearer ? { authorization: `Bearer ${bearer}` } : {}), ...(method === 'GET' ? {} : { 'idempotency-key': `quet-${a.id}` }) };
    return method === 'GET'
      ? app.inject({ method, url: target, query: Object.fromEntries(Object.entries(input).map(([k, v]) => [k, String(v)])), headers })
      : app.inject({ method, url: target, payload: input, headers });
  }

  /** Băm mọi dòng của đơn vị A ở các bảng có tenant_id (bằng chứng / hàng chờ của chính lượt quét không tính). */
  async function snapshot() {
    const tables = (await q(`SELECT table_name AS t FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'tenant_id' ORDER BY 1`)).rows.map((r) => String(r.t));
    const out: Record<string, string> = {};
    for (const t of tables.filter((x) => !['audit_logs', 'users'].includes(x))) {
      out[t] = String((await q(`SELECT coalesce(md5(string_agg(x::text, '|' ORDER BY x::text)), '') AS h FROM "${t}" x WHERE tenant_id = $1`, [tenantA])).rows[0]!.h);
    }
    return out;
  }

  beforeAll(async () => {
    process.env.WP_SSO_SECRET = SECRET;
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-quet-0123456789abcdef01';
    const dbUrl = await freshDb(url!, 'quet_don_vi');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    q = (s, v) => admin.query(s, v as unknown[]); end = () => admin.end();
    tenantA = await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    await q(`INSERT INTO tenants (code, name) VALUES ('khac', 'Đơn vị khác')`);
    app = await (await import('../src/server.js')).buildApp({ logger: false });

    const one = async (sqlText: string) => String((await q(sqlText, [tenantA])).rows[0]!.v);
    ids.contactId = await one('SELECT contact_id AS v FROM contacts WHERE tenant_id = $1 ORDER BY 1 LIMIT 1');
    ids.conversationId = await one('SELECT conversation_id AS v FROM conversations WHERE tenant_id = $1 ORDER BY 1 LIMIT 1');
    ids.messageId = await one('SELECT message_id AS v FROM messages WHERE tenant_id = $1 ORDER BY 1 LIMIT 1');
    ids.channelAccountId = await one('SELECT channel_account_id AS v FROM channel_accounts WHERE tenant_id = $1 ORDER BY 1 LIMIT 1');
    await q(`INSERT INTO catalog_items (item_id, tenant_id, sku, name, base_unit, tax_code) VALUES ('01JDAB0000000000000000H001', $1, 'QUET1', 'Váy thử quét đơn vị', 'cái', '8')`, [tenantA]);
    ids.itemId = await one('SELECT item_id AS v FROM catalog_items WHERE tenant_id = $1 ORDER BY 1 LIMIT 1');
    await login('hoa-mai', 'chu-a@dev.local');
    ids.userId = await one(`SELECT id::text AS v FROM users WHERE tenant_id = $1 AND email = 'chu-a@dev.local'`);
    for (const r of (await q('SELECT display_name AS v FROM contacts WHERE tenant_id = $1 UNION SELECT name FROM catalog_items WHERE tenant_id = $1', [tenantA])).rows) if (r.v) marks.push(String(r.v));

    token.none = await login('khac', 'khong-quyen@dev.local', []);
    await login('khac', 'chu-b@dev.local');
    await q(`UPDATE users SET role = 'owner' WHERE email = 'chu-b@dev.local'`);
    token.b = await login('khac', 'chu-b@dev.local');
  }, 240_000);
  afterAll(async () => { await app?.close(); await end?.(); delete process.env.WP_SSO_SECRET; delete process.env.CAKE_SECRET_KEY; });

  it('không đăng nhập ⇒ 401; đăng nhập không quyền ⇒ 403 ở mọi action', async () => {
    const wrong: string[] = [];
    for (const a of REST) {
      const anon = (await request(a)).statusCode;
      const none = (await request(a, token.none)).statusCode;
      if (anon !== 401 || none !== 403) wrong.push(`${a.id}: ${anon}/${none}`);
    }
    expect(wrong).toEqual([]);
  }, 240_000);

  it('chủ đơn vị B dùng mã của đơn vị A: không thấy chữ nào của A, không dòng nào của A đổi', async () => {
    expect(marks.length).toBeGreaterThan(0);
    const before = await snapshot();
    const leaked: string[] = [], broken: string[] = [];
    let reached = 0;
    for (const a of REST) {
      const r = await request(a, token.b);
      if (r.statusCode !== 400) reached++;
      if (r.statusCode >= 500 && r.statusCode !== 501 && r.statusCode !== 503) broken.push(`${a.id}: ${r.statusCode} ${r.body.slice(0, 200)}`);
      const hit = marks.find((m) => r.body.includes(m));
      if (hit) leaked.push(`${a.id}: ${r.statusCode} lộ "${hit}"`);
    }
    expect(leaked).toEqual([]);
    expect(broken).toEqual([]);
    expect(await snapshot()).toEqual(before);
    console.log(`quét: ${reached}/${REST.length} action đi quá bước kiểm đầu vào`);
    expect(reached).toBeGreaterThan(REST.length / 2);
  }, 240_000);
});
