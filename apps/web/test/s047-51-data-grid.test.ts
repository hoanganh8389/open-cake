// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-23 01:36 PM Võ Hoàng] S047-51 — open-cake dùng lại DataGrid của lõi (@bizcity/web-shell 0.9.7) cho bảng thô; test giữ hành vi cũ:
//   không thêm ô lọc / lọc nhanh / sắp xếp mà màn cũ không có, bấm dòng vẫn chạy, bảng trống có chữ. Ma trận Vai & quyền để lại (ghi lý do ở PR). (đóng góp)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GRID_CSS, PlainGrid } from '../src/app/grid.js';

const SRC = join(__dirname, '..', 'src');
const CONVERTED = ['screens/Contacts.tsx', 'screens/RecordTypeScreen.tsx', 'screens/catalog/item-table.tsx', 'screens/orders/ContactDebt.tsx',
  'screens/orders/OrderSheet.tsx', 'screens/staff/apikeys.tsx', 'screens/staff/people.tsx'];
const src = (f: string) => readFileSync(join(SRC, f), 'utf8');

type Row = { id: string; name: string };
const rows: Row[] = [{ id: 'a', name: 'An' }, { id: 'b', name: 'Binh' }];
const columns = [{ key: 'name', header: 'Name' }];
/** Markup không kèm thẻ <style> (chuỗi CSS của lõi có sẵn tên lớp như bz-click, bz-grid-funnel). */
const markup = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
const html = (extra: Record<string, unknown> = {}) =>
  markup(createElement(PlainGrid<Row>, { rows, columns, rowKey: (r: Row) => r.id, ...extra }));

describe('S047-51 — bảng thô của open-cake dùng DataGrid của lõi', () => {
  it.each(CONVERTED)('S047-51: %s không còn <table> tự dựng, đi qua PlainGrid (DataGrid của lõi)', (f) => {
    const s = src(f);
    expect(s).not.toMatch(/<table\b/);
    expect(s).toMatch(/<PlainGrid\b/);
  });

  it('S047-51: PlainGrid vẽ bằng DataGrid của lõi, không thêm lọc nhanh / sắp xếp mà màn cũ không có', () => {
    const out = html({ onRowClick: () => undefined });
    expect(out).toContain('bz-grid-table');
    expect(out).not.toContain('bz-grid-funnel');
    expect(out).not.toContain('bz-grid-sort');
    expect(out).not.toContain('bz-grid-tools');
    expect(out).toContain('cake-grid');
    expect(renderToStaticMarkup(createElement(PlainGrid<Row>, { rows, columns, rowKey: (r: Row) => r.id }))).toContain('--space-2:');
    expect(out).toContain('An');
  });

  it('S047-51: bấm dòng giữ nguyên — có onRowClick thì dòng mang dấu bấm được, không có thì không', () => {
    expect(html({ onRowClick: () => undefined })).toContain('bz-click');
    expect(html()).not.toContain('bz-click');
  });

  it('S047-51: bảng trống hiện chữ trống của màn', () => {
    const out = markup(createElement(PlainGrid<Row>, { rows: [], columns, rowKey: (r: Row) => r.id, emptyText: 'EMPTY-X' }));
    expect(out).toContain('EMPTY-X');
  });

  it('S047-51: cột vẫn tự đặt lại được (cột khai noFilter: false thì có ô lọc)', () => {
    const out = markup(createElement(PlainGrid<Row>, { rows, columns: [{ key: 'name', header: 'Name', noFilter: false }], rowKey: (r: Row) => r.id }));
    expect(out).toContain('bz-grid-funnel');
  });

  it('S047-51: token khoảng cách mà DataGrid đọc có mặt (open-cake tokens.css chưa khai --space-*)', () => {
    for (const k of ['--space-1', '--space-2', '--space-3', '--space-5', '--font-mono']) expect(GRID_CSS).toContain(`${k}:`);
  });

  it('S047-51: ma trận Vai & quyền để lại bảng riêng (ô là nút ba trạng thái, tiêu đề cột có nút bật / tắt vai)', () => {
    expect(src('screens/staff/roles.tsx')).toMatch(/<table className="mx">/);
  });
});
