// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-12-23 02:06 PM Võ Hoàng] S047-51 — bảng danh sách của open-cake đi qua DataGrid của lõi (@bizcity/web-shell 0.9.7), không tự dựng <table>.
//   PlainGrid chỉ đặt mặc định để giữ hành vi màn cũ: không ô lọc / lọc nhanh / sắp xếp (cột tự bật lại được), không thanh công cụ, không thu chiều cao
//   (trang cuộn như cũ). GRID_CSS bù token --space-* / --font-mono mà tokens.css của open-cake chưa khai (tên token theo TOKEN_NAMES của lõi),
//   và hai dấu dòng: mờ (bản ghi lưu trữ / khoá thu hồi / người nghỉ) và không bấm được (Chủ). Chuỗi CSS hằng, không màu hex. (đóng góp)
import type { ReactElement } from 'react';
import { DataGrid, DataGridStyles, type Column, type DataGridProps } from '@bizcity/web-shell/data-grid';

export type { Column } from '@bizcity/web-shell/data-grid';

/** CSS bổ sung cho DataGrid trong open-cake: token khoảng cách + dấu dòng. */
export const GRID_CSS = [
  '.cake-grid .bz-grid{--space-1:4px;--space-2:8px;--space-3:12px;--space-4:16px;--space-5:20px;--font-mono:ui-monospace,Consolas,monospace}',
  '.cake-grid .bz-grid-filter{display:none}',
  '.cake-grid .bz-grid-table td{white-space:normal}',
  '.cake-grid .bz-grid-table tr.cake-row-dim td{opacity:.55}',
  '.cake-grid .bz-grid-table tr.cake-row-static{cursor:default}',
].join('\n');

/** Cột mặc định không lọc, không sắp — như bảng cũ; cột khai `noFilter: false` / `noSort: false` thì giữ ý của cột. */
const plain = <T,>(cols: Column<T>[]): Column<T>[] => cols.map((c) => ({ noFilter: true, noSort: true, ...c }));

/**
 * DataGrid của lõi với mặc định của danh sách open-cake (giữ hành vi bảng cũ).
 * Trạng thái đang tải / lỗi / trống của dữ liệu vẫn do `QueryView` quyết (R-WEB-5); `emptyText` chỉ cho trường hợp lọc ở màn ra 0 dòng.
 */
export function PlainGrid<T>(p: DataGridProps<T>): ReactElement {
  return (
    <div className="cake-grid">
      <DataGridStyles />
      <style>{GRID_CSS}</style>
      <DataGrid slim hideCount maxHeight="none" {...p} columns={plain(p.columns)} />
    </div>
  );
}
