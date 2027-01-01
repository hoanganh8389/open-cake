// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 02:05 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — đặt máy kết nối cho đơn vị thử (sau freshDb + seed); trả khoá nối + bí mật để test ký như máy kết nối thật.
export async function linkConnector(connectorUrl: string, slug = 'hoa-mai'): Promise<{ key: string; secret: string }> {
  const { db } = await import('@bizcity/platform/db/client');
  const { sql } = await import('kysely');
  const { issueConnectorKey } = await import('../src/care/channel-link.js');
  const { rows: [t] } = await sql<{ id: string }>`SELECT id::text AS id FROM tenants WHERE code = ${slug}`.execute(db);
  const k = issueConnectorKey(t!.id);
  // [2027-01-01 11:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-105: ghi trong đơn vị (RLS đóng).
  const { withTenant } = await import('../src/with-tenant.js');
  await withTenant(t!.id, () => db.insertInto('channel_links').values({ tenant_id: t!.id, mode: 'self', connector_url: connectorUrl, updated_by: 'test', updated_at: new Date(), ...k.row } as never).execute());
  return k.issued;
}
