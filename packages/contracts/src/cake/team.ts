// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312 / S020-314: ai nhận được hội thoại này, và ai đang soạn trả lời nó.
import { z } from 'zod';
import { defineActionSpec } from '../base/action.js';
import { ConversationIdSchema } from './channel.js';

const UserId = z.string().regex(/^[1-9][0-9]{0,18}$/);

/** Chỉ người ĐANG HOẠT ĐỘNG và thấy được hội thoại (thành viên tài khoản kênh, hoặc có quyền xem mọi hộp thư). */
export const conversationAssignees = defineActionSpec({
  id: 'cake.conversation.assignees', capability: 'cake.conversation.manage', title: 'Người nhận được hội thoại', kind: 'query',
  input: z.object({ conversationId: ConversationIdSchema }), output: z.array(z.object({ userId: UserId, name: z.string(), me: z.boolean() })),
  permission: 'cake:inbox-xem', risk: 'read', expose: { rest: 'GET /api/v1/conversations/:conversationId/assignees', ui: true },
});

/** Vừa báo "tôi đang soạn" (typing), vừa đọc ai KHÁC đang soạn. Tự hết sau vài giây không báo lại; không ghi cơ sở dữ liệu. */
export const conversationPresence = defineActionSpec({
  id: 'cake.conversation.presence', capability: 'cake.conversation.manage', title: 'Ai đang soạn trả lời', kind: 'query',
  input: z.object({ conversationId: ConversationIdSchema, typing: z.boolean().default(false) }), output: z.array(z.object({ userId: UserId, name: z.string() })),
  permission: 'cake:inbox-xem', risk: 'read', expose: { rest: 'GET /api/v1/conversations/:conversationId/presence', ui: true },
});

/** Báo "đang soạn" còn hiệu lực bao lâu (ms). Web báo lại mỗi 4 giây. */
export const TYPING_TTL_MS = 8000;

export const TEAM_ACTIONS = [conversationAssignees, conversationPresence] as const;
