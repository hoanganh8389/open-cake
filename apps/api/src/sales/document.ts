// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-411: bốn loại chứng từ phản chiếu lên trục chứng từ chung (cake.order, cake.receipt, cake.return, cake.quote). Bảng của app là nguồn; lõi giữ đầu phiếu.
import { defineDocumentType, documentSpine } from '@bizcity/platform/core/document-spine';
import type { Db } from '@bizcity/platform/db/client';

export const SALES_ORDER_DOC = defineDocumentType({
  type: 'cake.order', label: 'Đơn bán',
  mirror: { statuses: { draft: 'draft', confirmed: 'approved', shipping: 'in_progress', delivered: 'done', returned: 'done', cancelled: 'cancelled' } },
});
export const SALES_RECEIPT_DOC = defineDocumentType({ type: 'cake.receipt', label: 'Phiếu thu', mirror: { statuses: { recorded: 'done', voided: 'cancelled' } } });
export const SALES_RETURN_DOC = defineDocumentType({ type: 'cake.return', label: 'Phiếu trả hàng', mirror: { statuses: { created: 'done' } } });
export const SALES_QUOTE_DOC = defineDocumentType({ type: 'cake.quote', label: 'Báo giá', mirror: { statuses: { draft: 'draft', sent: 'pending', accepted: 'done' } } });

export const docRefOf = (type: string, id: string) => `${type}:${id}`;
export const dayVN = (d: Date | string = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(d));

export type Head = { key: string; docNo: string; status: string; date: string; title: string; partnerRef: string; branch: string | null; total: number; version?: number };
export async function mirrorDoc(tx: Db, tenantId: string, type: string, h: Head, actor: string, reason?: string): Promise<void> {
  await documentSpine.mirror(tx, tenantId, type, {
    key: h.key, docNo: h.docNo, status: h.status, version: h.version ?? 1, date: h.date, title: h.title, partnerRef: h.partnerRef, orgUnitCode: h.branch ?? '', total: h.total,
  }, actor, reason ? { reason } : {});
}
