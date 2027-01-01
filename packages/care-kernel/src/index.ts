// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer kernel
// [2026-11-24 04:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 — mặt công khai DUY NHẤT của @open-cake/care-kernel (như @bizcity/kernel của open-ketoan).
export { recordNote } from './notes.js';
export * from './types.js';
export * from './errors.js';
export * from './memory-repo.js';
export { resolveIdentity, type ResolveInput, type ResolveResult } from './identity.js';
export { submitTouchIn, type SubmitResult } from './submit-touch.js';
export { assignConversation, tagContact } from './commands.js';
export { requestSend, deliveryAdvances, type SendResult } from './send.js'; // [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3
export { mergeContacts, unmergeContact, IDENTITY_CONFLICT, UNMERGE_WINDOW_DAYS } from './merge.js';
// [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-001: dòng tham chiếu + ngữ pháp nguồn.
// [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006
export { recordFacts, confirmIdentity, familyOf, type FactsResult } from './facts.js';
export { recordRefTouch, type RefTouchInput, type RefTouchResult } from './ref-touch.js';
export { assertSource, type Write } from './source.js';
export { computeState, effectiveRows, refreshState, sameState } from './state.js';
