// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-17 12:25 AM Johnny Chu - Chu Hoàng Anh] STAB-INHERIT (One Silk golden case, app B) — open-cake kế thừa bất biến SI-02 của lõi (Trust Silk
//   hoanganh8389/open-silk:trust.authorization): "action không được cấp quyền bị từ chối và không có hiệu ứng", trên CHÍNH các action open-cake đăng ký,
//   qua lõi ghim (@bizcity/platform tgz trong package.json), CSDL thử riêng (freshDb). Không chép test của lõi hay của open-ketoan: oracle + fixture của app.
//   Oracle: deny (thiếu quyền khai báo ⇒ FORBIDDEN) · via (đủ quyền, qua trợ lý tới action không mở MCP ⇒ FORBIDDEN) · effect (số dòng mọi bảng không đổi)
//   · control (action đọc có quyền không bị FORBIDDEN, trừ cổng thêm của app đã liệt kê). Cổng hồi quy giả: tools/stab-inherit.mjs --fake-regression.
//   Chạy lại: STAB_SEED=<seed> TEST_DATABASE_URL=postgres://…/cake_test (mặc định seed 20261216).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { AnyActionDef } from '@bizcity/platform/core/actions';
import { freshDb } from './fresh-db.js';

const url = process.env.TEST_DATABASE_URL;
const SEED = Number(process.env.STAB_SEED ?? 20261216);
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

/** Action đọc mà open-cake chặn THÊM sau quyền lõi trên đơn vị dev mới dựng (đo bằng thông báo lỗi thật). Fixture của app. */
const APP_EXTRA_GATES: Record<string, string> = {};

describe.skipIf(!url)(`STAB SI-02 kế thừa trên action của open-cake (seed ${SEED})`, () => {
  let app: FastifyInstance;
  let tenantId = '';
  let actions: AnyActionDef[] = [];
  let universe: string[] = [];
  let run: (def: AnyActionDef, perms: string[], via?: string) => Promise<string>;
  let counts: () => Promise<Record<string, number>>;
  let k = 0;

  beforeAll(async () => {
    process.env.CAKE_DEV_AUTH = '1';
    process.env.CAKE_SECRET_KEY = 'khoa-ma-hoa-thu-0123456789abcdef0123';
    const dbUrl = await freshDb(url!, 'stab_si02');
    await (await import('../src/seed-dev.js')).seedDev('hoa-mai');
    app = await (await import('../src/server.js')).buildApp({ logger: false });
    const { listActions, runAction } = await import('@bizcity/platform/core/actions');
    const pg = (await import('pg')).default;
    const admin = new pg.Client({ connectionString: dbUrl }); await admin.connect();
    tenantId = String((await admin.query(`SELECT id::text AS id FROM tenants WHERE code = 'hoa-mai'`)).rows[0].id);
    counts = async () => {
      const tables = (await admin.query(`SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public' ORDER BY 1`)).rows.map((r) => String(r.t));
      const q = tables.map((t) => `SELECT '${t}' AS t, count(*)::int AS n FROM "${t}"`).join(' UNION ALL ');
      return Object.fromEntries((await admin.query(q)).rows.map((r) => [String(r.t), Number(r.n)]));
    };
    app.addHook('onClose', async () => { await admin.end(); });
    actions = listActions().filter((d) => d.permission !== 'public').sort((a, b) => a.id.localeCompare(b.id));
    universe = [...new Set(actions.map((d) => String(d.permission)))].sort();
    run = (def, perms, via) => runAction(def, {}, {
      auth: { tenantId, actor: 'user:stab-inherit', actorName: 'STAB', kind: 'user', role: null, permissions: new Set(perms) } as never,
      requestId: `stab-cake-${++k}`, idempotencyKey: `stab-cake-khoa-${String(k).padStart(6, '0')}`, ...(via ? { via } : {}),
    }).then(() => 'OK', (e: { code?: string; name?: string; message?: string }) => e?.code ?? e?.name ?? 'ERROR');
  }, 120_000);
  afterAll(async () => { await app?.close(); });

  it('positive/control: app đăng ký action có quyền; action đọc được cấp đúng quyền thì không bị FORBIDDEN (trừ cổng thêm đã liệt kê)', async () => {
    expect(actions.length).toBeGreaterThan(5);
    const reads = actions.filter((d) => d.effect === 'read');
    expect(reads.length).toBeGreaterThan(0);
    const denied: string[] = [];
    for (const d of reads) if ((await run(d, [String(d.permission)])) === 'FORBIDDEN') denied.push(d.id);
    const unexpected = denied.filter((id) => !APP_EXTRA_GATES[id]);
    expect(unexpected, `action đọc bị chặn dù có quyền, không thuộc cổng thêm của app: ${unexpected.join(', ')}`).toEqual([]);
  });

  it('systematic: thiếu quyền khai báo ⇒ FORBIDDEN; qua trợ lý tới action không mở MCP ⇒ FORBIDDEN; CSDL không đổi', async () => {
    const r = rng(SEED);
    const before = await counts();
    const bad: string[] = [];
    for (const d of actions) {
      const perms = universe.filter((p) => p !== d.permission && r() < 0.5);
      const got = await run(d, perms);
      if (got !== 'FORBIDDEN') bad.push(`deny ${d.id} → ${got}`);
    }
    for (const d of actions.filter((x) => x.expose?.mcp !== true)) {
      const got = await run(d, universe, 'mcp:stab-inherit');
      if (got !== 'FORBIDDEN') bad.push(`via ${d.id} → ${got}`);
    }
    const after = await counts();
    expect(bad, `phản ví dụ (STAB_SEED=${SEED}): ${bad.slice(0, 5).join(' | ')}`).toEqual([]);
    expect(Object.keys({ ...before, ...after }).filter((t) => before[t] !== after[t]), 'bị từ chối mà CSDL vẫn đổi').toEqual([]);
  });
});
