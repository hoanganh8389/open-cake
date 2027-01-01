// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer kernel
// [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-001: ngữ pháp "ai ghi" của sổ chạm khách và ai được ghi gì. Người gọi đưa chuỗi đã dựng sẵn
//   (user:7, auto:nhan-vip@3…); kernel chỉ kiểm khuôn, không tự ghép tiền tố (trước đây ra user:user:7). apikey:<id> = khoá máy của chính bản cài.
import { KernelError } from './errors.js';

const NAME = '[A-Za-z0-9_.-]{1,80}';
const GRAMMAR = new RegExp(`^(?:(?:user|apikey|mcp|app|cell|import|system):${NAME}|auto:${NAME}@${NAME})$`);

export type Write = 'merge' | 'tag' | 'assign' | 'send' | 'ref' | 'facts' | 'confirm' | 'note';
const STAFF = ['user', 'apikey', 'auto', 'system'];
/** Ghép / tách: chỉ người. mcp chỉ đề xuất (chưa có đường duyệt); app bạn chỉ ghi dòng tham chiếu của mình. */
const MAY: Record<Write, string[]> = { merge: ['user'], tag: STAFF, assign: STAFF, send: STAFF, ref: [...STAFF, 'app'],
  facts: STAFF, confirm: ['user'],
  note: STAFF }; // [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006: lưu thông tin khách; xác nhận số / email chỉ người.

/** Sai khuôn ⇒ CAKE_SOURCE_INVALID; loại nguồn không được làm việc này ⇒ CAKE_SOURCE_NOT_ALLOWED. Trả loại nguồn. */
export function assertSource(source: string, write: Write): string {
  if (!GRAMMAR.test(source)) throw KernelError.of('CAKE_SOURCE_INVALID');
  const kind = source.slice(0, source.indexOf(':'));
  if (!MAY[write].includes(kind)) throw KernelError.of('CAKE_SOURCE_NOT_ALLOWED');
  return kind;
}
