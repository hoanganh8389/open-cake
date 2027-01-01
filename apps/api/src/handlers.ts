// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 10:12 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-5 — một bảng handler của cake và action lõi sinh từ đó; route (routes.ts) và module (module.ts) dùng CÙNG một bộ định nghĩa.
import type { AnyActionDef } from '@bizcity/platform/core/actions';
import { ALL_ACTIONS } from '@open-cake/contracts';
import { specToAction } from './actions.js';
import type { Handler } from './runtime.js';
import { catalogHandlers } from './catalog.js';
import { teamHandlers } from './care/team.js'; // [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312 / S020-314
import { careCommandHandlers } from './care/commands.js';
import { noteHandlers } from './care/notes.js'; // [2027-01-01 11:01 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311
import { factHandlers } from './care/facts.js'; // [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006
import { memberHandlers } from './care/members.js';
import { inboxHandlers } from './care/inbox.js';
import { recordHandlers } from './records.js';
import { staffHandlers } from './auth/staff.js';
import { apiKeyHandlers } from './auth/apikeys.js';
import { orderHandlers } from './orders/service.js';
import { linkHandlers } from './orders/link.js';
import { partnerHandlers } from './orders/partner.js';
import { sendHandlers } from './care/send.js';
import { channelOpHandlers } from './care/channel-ops.js';
import { channelLinkHandlers } from './care/channel-link.js';
import { fileHandlers } from './storage/routes.js';
import { salesHandlers } from './sales/index.js'; // [2027-01-01 10:36 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413…419
import { fileAccessHandlers } from './care/file-access.js';

const HANDLERS: Record<string, Handler> = {
  ...catalogHandlers, ...inboxHandlers, ...careCommandHandlers, ...factHandlers, ...noteHandlers, ...teamHandlers, ...memberHandlers, ...staffHandlers, ...apiKeyHandlers, ...recordHandlers,
  ...orderHandlers, ...linkHandlers, ...partnerHandlers, ...sendHandlers, ...channelOpHandlers, ...channelLinkHandlers, ...fileHandlers, ...salesHandlers, ...fileAccessHandlers,
};

let built: ReadonlyMap<string, AnyActionDef> | undefined;
/** Mã action ⇒ action của lõi, chỉ gồm spec đã có handler. Dựng một lần: sổ action của lõi không nhận hai định nghĩa cùng mã. */
export function cakeActions(): ReadonlyMap<string, AnyActionDef> {
  return (built ??= new Map(ALL_ACTIONS.filter((s) => HANDLERS[s.id]).map((s) => [s.id, specToAction(s, HANDLERS[s.id]!)])));
}
