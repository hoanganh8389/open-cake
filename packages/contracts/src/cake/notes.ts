// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 11:00 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311: ghi chú nội bộ trên hội thoại + nhắc đồng nghiệp. Ghi chú KHÔNG BAO GIỜ đi đường gửi cho khách.
import { z } from 'zod';
import { defineActionSpec } from '../base/action.js';
import { ConversationIdSchema } from './channel.js';

export const NoteSchema = z.object({ body: z.string(), byName: z.string(), at: z.string(), mentioned: z.array(z.string()) });
export type Note = z.infer<typeof NoteSchema>;
export const NotePersonSchema = z.object({ userId: z.string(), name: z.string() });

export const conversationNotes = defineActionSpec({
  id: 'cake.conversation.notes', capability: 'cake.conversation.manage', title: 'Ghi chú nội bộ của hội thoại', kind: 'query',
  input: z.object({ conversationId: ConversationIdSchema }),
  /** people = đồng nghiệp xem được hội thoại này (nhắc được). */
  output: z.object({ notes: z.array(NoteSchema), people: z.array(NotePersonSchema) }),
  permission: 'cake:inbox-xem', risk: 'read', expose: { rest: 'GET /api/v1/conversations/:conversationId/notes', ui: true },
});
export const conversationNoteAdd = defineActionSpec({
  id: 'cake.conversation.note-add', capability: 'cake.conversation.manage', title: 'Thêm ghi chú nội bộ', kind: 'command',
  input: z.object({ conversationId: ConversationIdSchema, body: z.string().trim().min(1).max(2000), mentionUserIds: z.array(z.string().max(40)).max(20).default([]) }),
  output: z.object({ ok: z.literal(true), mentioned: z.number().int().min(0) }),
  permission: 'cake:inbox-lap', risk: 'low', idempotent: true, expose: { rest: 'POST /api/v1/conversations/:conversationId/notes', ui: true },
});
export const NOTE_ACTIONS = [conversationNotes, conversationNoteAdd] as const;
