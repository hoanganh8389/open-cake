// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2026-11-24 04:17 PM Johnny Chu - Chu Hoàng Anh] PHASE-003 — S003-9: danh mục action đầy đủ của app = action cake + action lớp mềm (core.record.*).
import { createActionCatalog } from './base/action.js';
import { NOTE_ACTIONS } from './cake/notes.js'; // [2027-01-01 11:01 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-311
import { FACT_ACTIONS } from './cake/facts.js'; // [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006
import { CAKE_ACTIONS } from './cake/actions.js';
import { TEAM_ACTIONS } from './cake/team.js'; // [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312 / S020-314
import { FLEX_ACTIONS } from './flex/records.js';
import { CATALOG_ACTIONS } from './catalog/actions.js';
import { STAFF_ACTIONS } from './cake/staff.js'; // [2026-11-24 11:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-7
import { API_KEY_ACTIONS } from './cake/apikeys.js';
import { PARTNER_ACTIONS } from './cake/partner.js';
import { CHANNEL_OP_ACTIONS } from './cake/channel-ops.js';
import { CHANNEL_CONNECT_ACTIONS, CHANNEL_LINK_ACTIONS } from './cake/channel-link.js'; // [2026-11-26 09:55 PM Johnny Chu - Chu Hoàng Anh] KN K5 // [2026-11-26 08:43 PM Johnny Chu - Chu Hoàng Anh] KN K2b-3 // [2026-11-26 12:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-2/3
import { FILE_ACTIONS, FILE_ACCESS_ACTIONS } from './cake/files.js'; // [2026-11-27 11:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-018 S018-4
import { ORDER_ACTIONS } from './cake/orders.js'; // [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 — luồng đơn xuyên app // [2026-11-24 11:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 S004-3

import { SALES_ACTIONS } from './cake/sales-actions.js'; // [2027-01-01 10:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020
export const ALL_ACTIONS = [...SALES_ACTIONS, ...FILE_ACTIONS, ...CAKE_ACTIONS, ...FACT_ACTIONS, ...NOTE_ACTIONS, ...TEAM_ACTIONS, ...STAFF_ACTIONS, ...API_KEY_ACTIONS, ...ORDER_ACTIONS, ...PARTNER_ACTIONS, ...CHANNEL_OP_ACTIONS, ...CHANNEL_LINK_ACTIONS, ...CHANNEL_CONNECT_ACTIONS, ...FLEX_ACTIONS, ...CATALOG_ACTIONS, ...FILE_ACCESS_ACTIONS] as const;
export const appCatalog = createActionCatalog(ALL_ACTIONS);
