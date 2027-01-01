// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006: thông tin khách (số, email, địa chỉ, ngày sinh, cỡ, nhu cầu, tên thật) — ba action và
//   hàm chuẩn hoá dùng chung cho máy chủ, giả lập và màn hình.
import { z } from 'zod';
import { defineActionSpec } from '../base/action.js';
import { ContactIdSchema, ConversationIdSchema, MessageIdSchema } from './channel.js';

export const FACT_KINDS = ['phone', 'email', 'address', 'birthday', 'name', 'size', 'need', 'gender'] as const;
export type FactKind = (typeof FACT_KINDS)[number];

/** Khoá thuộc tính của từng loại (phone / email của khách là DANH TÍNH, không phải thuộc tính). */
export const FACT_KEY: Record<Exclude<FactKind, 'phone' | 'email'>, string> = {
  address: 'cake.contact.address', birthday: 'cake.contact.birthday', name: 'cake.contact.real_name',
  size: 'cake.contact.size', need: 'cake.contact.need', gender: 'cake.contact.gender',
};
/** Số / địa chỉ của người nhận hộ: một thuộc tính {phone, address}, không bao giờ thành danh tính của khách. */
export const RECIPIENT_KEY = 'cake.contact.recipient';

/** Số Việt Nam về dạng 0xxxxxxxxx (+84, 84 đầu; chấm, gạch, cách). Di động 10 số, cố định 02 11 số. Không ra dạng đó ⇒ null. */
export function normalizePhone(raw: string): string | null {
  const s = raw.replace(/[\s.\-()]/g, '').replace(/^\+?84(?=\d{9,10}$)/, '0');
  return /^0(?:[35789]\d{8}|2\d{9})$/.test(s) ? s : null;
}
export const normalizeEmail = (raw: string): string | null => {
  const s = raw.trim().toLowerCase();
  return /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/.test(s) ? s : null;
};

/** Ngày có thật, dạng YYYY-MM-DD. */
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

export const FactInputSchema = z.object({
  kind: z.enum(FACT_KINDS),
  value: z.string().trim().min(1).max(500),
  role: z.enum(['self', 'recipient']).default('self'),
  /** true = bỏ giá trị này (lịch sử vẫn giữ). */
  remove: z.boolean().default(false),
}).superRefine((f, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: 'custom', path: ['value'], message });
  if (f.role === 'recipient' && f.kind !== 'phone' && f.kind !== 'address') bad('Người nhận hộ chỉ có số điện thoại và địa chỉ.');
  if (f.kind === 'phone' && !normalizePhone(f.value)) bad('Số điện thoại không đúng dạng (0xxxxxxxxx).');
  if (f.kind === 'email' && !normalizeEmail(f.value)) bad('Email không đúng dạng.');
  if (f.kind === 'birthday' && !isDate(f.value)) bad('Ngày sinh phải là ngày có thật, dạng năm-tháng-ngày.');
  if (f.kind === 'gender' && !['Nữ', 'Nam', 'Khác'].includes(f.value)) bad('Giới tính: Nữ, Nam hoặc Khác.');
});
export type FactInput = z.infer<typeof FactInputSchema>;

export const FactRowSchema = z.object({
  factId: z.string(), contactId: ContactIdSchema, key: z.string(), value: z.unknown(), source: z.string(),
  sourceRef: z.string().nullable(), validFrom: z.string(), validTo: z.string().nullable(),
});
export type FactRow = z.infer<typeof FactRowSchema>;
export const FactConflictSchema = z.object({ kind: z.enum(['phone', 'email']), contactId: ContactIdSchema, displayName: z.string(), eventId: z.string() });

export const contactFacts = defineActionSpec({
  id: 'cake.contact.facts', capability: 'cake.contact.read', title: 'Thông tin đã lưu của khách (gồm lịch sử)', kind: 'query',
  input: z.object({ contactId: ContactIdSchema }), output: z.array(FactRowSchema),
  permission: 'cake:contacts-xem', risk: 'read', expose: { rest: 'GET /api/v1/contacts/:contactId/facts', mcp: 'read', ui: true },
});
export const contactFactSave = defineActionSpec({
  id: 'cake.contact.fact-save', capability: 'cake.contact.resolve', title: 'Lưu thông tin khách', kind: 'command',
  input: z.object({
    contactId: ContactIdSchema, facts: z.array(FactInputSchema).min(1).max(10),
    /** Lấy từ tin nào (cả hai hoặc không cái nào). */
    conversationId: ConversationIdSchema.optional(), sourceMessageId: MessageIdSchema.optional(),
  }),
  output: z.object({ saved: z.array(z.string()), conflicts: z.array(FactConflictSchema) }),
  permission: 'cake:contacts-sua', risk: 'low', idempotent: true, reasons: ['CAKE_PHONE_INVALID'],
  expose: { rest: 'POST /api/v1/contacts/:contactId/facts', mcp: 'propose', ui: true },
});
export const contactIdentityConfirm = defineActionSpec({
  id: 'cake.contact.identity-confirm', capability: 'cake.contact.resolve', title: 'Xác nhận số / email của khách', kind: 'command',
  input: z.object({ contactId: ContactIdSchema, channel: z.enum(['phone', 'email']), externalId: z.string().min(3).max(200) }),
  output: z.object({ ok: z.literal(true) }), permission: 'cake:contacts-sua', risk: 'medium', idempotent: true,
  expose: { rest: 'POST /api/v1/contacts/:contactId/identities/confirm', ui: true },
});

export const FACT_ACTIONS = [contactFacts, contactFactSave, contactIdentityConfirm] as const;
