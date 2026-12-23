// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-24 05:44 PM Johnny Chu - Chu Hoàng Anh] PHASE-017 S017-6/8 — bảng hàng gọn (mockup-hang-hoa / mockup-ke-toan-giu): Mã · Tên (⚠ nếu thiếu chuẩn) · ĐVT · Thuế · Giá;
//   Kế Toán giữ ⇒ giá chỉ đọc + cột "Bán trong CRM" bật / tắt ngay (cột riêng ở lớp mềm, luôn sửa được).
// [2026-11-25 12:06 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — R-WEB-11: chữ hiển thị chuyển sang i18n/vi/catalog.ts.
// [2026-12-23 02:08 PM Võ Hoàng] S047-51 — bảng hàng sang DataGrid của lõi (PlainGrid): cùng cột, độ rộng, bấm dòng mở hàng; cột "Bán trong CRM" chỉ khi Kế Toán giữ. (đóng góp)
import { catalogItemUpdate, type Item, type PriceRow } from '@open-cake/contracts';
import { useAction } from '@open-cake/action-client';
import { Ic } from '@open-cake/ui-kit';
import { PlainGrid, type Column } from '../../app/grid.js';
import { PriceCell } from './price-cell.js';
import { needPermission, useCan } from '../../app/permissions.js';
import { TAX_LABEL } from './use-catalog.js';
import { t } from '../../i18n/index.js';

const L = t.catalog.items;

function Sellable({ it }: { it: Item }) {
  const up = useAction(catalogItemUpdate);
  const can = useCan('cake:catalog-sua'); // R-WEB-7
  return (
    <input type="checkbox" aria-label={L.col.sellable} checked={it.local.sellable} disabled={up.isPending || !can} title={can ? undefined : needPermission('cake:catalog-sua')}
      onClick={(e) => e.stopPropagation()} onChange={(e) => up.mutate({ itemId: it.itemId, patch: { local: { sellable: e.target.checked } } })} />
  );
}

export function ItemTable({ rows, prices, readonly, onOpen }: { rows: Item[]; prices: Map<string, PriceRow>; readonly: boolean; onOpen: (id: string) => void }) {
  const unitOf = (it: Item) => it.units.find((u) => u.isDefaultSale)?.unit ?? it.baseUnit;
  const columns: Column<Item>[] = [
    { key: 'sku', header: L.col.sku, width: 150, value: (it) => it.sku, render: (it) => <code>{it.sku}</code> },
    { key: 'name', header: L.col.name, value: (it) => it.local.displayName ?? it.name, render: (it) => (<>
      {it.local.displayName ?? it.name}
      {it.warnings.length > 0 && <span className="warnmark" title={it.warnings.map((w) => w.message).join('\n')} aria-label={L.warnMissing}><Ic.warn /></span>}
      {it.local.displayName && <div className="xs subtle">{it.name}</div>}
    </>) },
    { key: 'unit', header: L.col.unit, width: 90, value: unitOf },
    { key: 'tax', header: L.col.tax, width: 120, value: (it) => TAX_LABEL[it.taxCode] },
    { key: 'price', header: L.col.price, width: 240, className: 'bz-num', value: (it) => prices.get(it.itemId)?.price ?? null,
      render: (it) => <PriceCell itemId={it.itemId} unit={unitOf(it)} price={prices.get(it.itemId)?.price ?? null} readonly={readonly} /> },
    ...(readonly ? [{ key: 'sellable', header: L.col.sellable, width: 140, noExport: true, render: (it: Item) => <Sellable it={it} /> }] : []),
  ];
  return <PlainGrid rows={rows} columns={columns} rowKey={(it) => it.itemId} storageKey="cake.catalog.items" onRowClick={(it) => onOpen(it.itemId)} />;
}
