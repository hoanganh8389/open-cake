// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2027-01-01 10:32 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-201: bizcity_touch@1 / channel_command@1 bản 0.3 chỉ thêm — thân cũ vẫn qua, loại mới qua cửa mà không thành lượt chạm.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ChannelCommandSchema, TouchSchema } from '@open-cake/contracts';
import { MemoryRepo, submitTouchIn } from '../src/index.js';
import { ACCOUNTS, testClockAndIds } from './scenarios.js';

const base = () => JSON.parse(readFileSync(join(__dirname, '..', '..', 'contracts', 'fixtures', 'touch.page-message.json'), 'utf8'));

describe('bizcity_touch@1 0.3', () => {
  it('tệp video / âm thanh được nhận', () => {
    for (const type of ['video', 'audio'] as const) expect(TouchSchema.safeParse({ ...base(), content: { type, text: null, attachments: [{ type, ref: 'https://may.example/x' }] } }).success).toBe(true);
  });
  it('account.status kèm khả năng, command.updated kèm kết quả: nhận, không thêm dòng sổ', async () => {
    const repo = new MemoryRepo({ accounts: structuredClone(ACCOUNTS) });
    const deps = { repo, ...testClockAndIds() };
    const common = { ...base(), sender: null, content: { type: 'none', text: null, attachments: [] } };
    const status = { ...common, type: 'account.status', docKey: 'facebook_page|1234567890|_|status-1', account: { status: 'auth_required', reason: 'hết phiên', observedAt: '2026-11-24T08:00:00Z', capabilities: { operations: { 'message.send': { limits: { attachments: ['image'], maxBytes: 100 } } } } } };
    const result = { ...common, type: 'command.updated', docKey: 'facebook_page|1234567890|_|cmd-1', hints: { commandKey: 'cake:1:comment_hide:1' }, result: { status: 'unknown' } };
    for (const t of [status, result]) expect(await submitTouchIn(deps, t)).toMatchObject({ status: 'accepted', touchId: null });
    expect(repo.data.ledger).toHaveLength(0);
    expect(TouchSchema.safeParse({ ...result, result: undefined }).success).toBe(false);
  });
  it('lệnh 0.3: command.status cần commandKey; comment.hide cần commentId', () => {
    const cmd = (operation: string, extra: Record<string, unknown>) => ChannelCommandSchema.safeParse({ contract: 'bizcity_channel_command@1', operation, idempotencyKey: 'cake:1:x:1', channel: 'facebook_page', channelAccount: { cellRef: 'a', externalAccountId: 'b' }, target: { externalThreadId: null, anchor: null }, content: { type: 'none', text: null, attachments: [] }, options: { messageTag: null, quoteExternalMessageId: null }, requestedBy: { kind: 'user', id: '1' }, ...extra });
    expect(cmd('command.status', {}).success).toBe(false);
    expect(cmd('command.status', { options: { messageTag: null, quoteExternalMessageId: null, commandKey: 'cake:9:message_send:1' } }).success).toBe(true);
    expect(cmd('comment.hide', {}).success).toBe(false);
    expect(cmd('comment.hide', { target: { externalThreadId: null, anchor: { postId: 'p', commentId: 'c' }, threadKind: 'comment_thread' } }).success).toBe(true);
  });
});

// [2027-01-01 10:41 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-202: tệp của tin đến được ghi; bản sau không mang tệp thì giữ; thu hồi thì xoá.
describe('tệp của tin đến', () => {
  it('ghi, giữ qua bản sau, không bị URL nguồn đè sau khi đã tải, xoá khi thu hồi', async () => {
    const repo = new MemoryRepo({ accounts: structuredClone(ACCOUNTS) });
    const deps = { repo, ...testClockAndIds() };
    const msg = base();
    const att = { type: 'image', ref: 'https://cdn.example/a.jpg', ttlSeconds: 60 };
    await submitTouchIn(deps, { ...msg, content: { type: 'image', text: null, attachments: [att] } });
    const stored = () => repo.data.messages[0]!;
    expect(stored().attachments).toEqual([{ type: 'image', ref: att.ref }]);
    stored().attachments = [{ type: 'image', ref: 'file:01JDAB0000000000000000F001' }];
    await submitTouchIn(deps, { ...msg, version: 2, content: { type: 'image', text: null, attachments: [att] } });
    expect(stored().attachments![0]!.ref).toMatch(/^file:/);
    await submitTouchIn(deps, { ...msg, version: 3, content: { type: 'image', text: 'x', attachments: [] } });
    expect(stored().attachments).toHaveLength(1);
    await submitTouchIn(deps, { ...msg, version: 4, content: { type: 'revoked', text: null, attachments: [] } });
    expect(stored().attachments).toEqual([]);
  });
});

// [2027-01-01 11:40 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-209: trạng thái tài khoản theo giờ quan sát; báo cũ đến sau không đè.
describe('account.status', () => {
  it('áp trạng thái mới, bỏ báo cũ', async () => {
    const repo = new MemoryRepo({ accounts: structuredClone(ACCOUNTS) });
    const deps = { repo, ...testClockAndIds() };
    const at = (status: string, observedAt: string, n: number) => ({ ...base(), type: 'account.status', sender: null, docKey: `facebook_page|1234567890|_|s${n}`, content: { type: 'none', text: null, attachments: [] }, account: { status, observedAt } });
    expect((await submitTouchIn(deps, at('auth_required', '2026-11-24T08:00:00Z', 1))).accountChanged).toMatchObject({ from: 'connected', to: 'auth_required' });
    expect((await submitTouchIn(deps, at('connected', '2026-11-24T07:00:00Z', 2))).accountChanged).toBeUndefined();
    expect(repo.data.accounts[0]!.status).toBe('auth_required');
  });
});
