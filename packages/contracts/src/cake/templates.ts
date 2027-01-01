// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-315: biến của tin mẫu. MỘT chỗ cho web, máy chủ và giả lập: biến nào có, điền thế nào, còn thiếu gì.
//   Biến không điền được vẫn nằm nguyên trong chữ ({so_don}) ⇒ nhân viên thấy chỗ phải sửa, đường gửi từ chối tới khi sửa xong.
export const TEMPLATE_VARS = {
  ten_khach: 'Tên khách',
  ten_nhan_vien: 'Tên nhân viên',
  so_don: 'Số đơn',
  tong_tien: 'Tổng tiền',
} as const;
export type TemplateVar = keyof typeof TEMPLATE_VARS;
export type TemplateValues = Partial<Record<TemplateVar, string | null | undefined>>;

const VAR = /\{(ten_khach|ten_nhan_vien|so_don|tong_tien)\}/g;

/** Biến còn nguyên trong chữ (không trùng, theo thứ tự gặp). Dấu ngoặc khác ({abc}) là chữ thường. */
export const unresolvedVars = (text: string): TemplateVar[] => [...new Set([...text.matchAll(VAR)].map((m) => m[1] as TemplateVar))];

export function fillTemplate(body: string, values: TemplateValues): { text: string; missing: TemplateVar[] } {
  const text = body.replace(VAR, (raw, k: TemplateVar) => values[k]?.trim() || raw);
  return { text, missing: unresolvedVars(text) };
}

export const missingVarsMessage = (missing: readonly TemplateVar[]) => `Tin còn thiếu: ${missing.map((v) => `${TEMPLATE_VARS[v]} {${v}}`).join(', ')}.`;
