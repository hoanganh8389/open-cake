// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2026-12-14 10:12 PM Johnny Chu - Chu Hoàng Anh] PHASE-019 S019-5 — khai CRM thành MỘT module của lõi (bizcity_module@1), khoá `cake`.
//   Vì sao không phải `cake.crm`: mã action và quyền đã phát hành là `cake.*` / `cake:*`, lõi gác module theo đoạn đầu của mã. Đổi khoá là đổi API.
//   `dir` chỉ chứa bizcity.module.json ⇒ băm ở sổ phủ KHAI BÁO (danh sách action, phiên bản), không phủ mã. Thêm / bớt action thì nâng `version` trong tệp đó,
//   nếu không job cài ở bản thật từ chối (MODULE_IMMUTABLE). Mã chạy thật do ảnh Docker + BIZCITY_GIT_SHA nhận dạng.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineModule, type ModuleManifestLike } from '@bizcity/module-sdk';
import type { AnyActionDef } from '@bizcity/platform/core/actions';
import { cakePermissions, registerCakeAuthz } from './auth/authz.js';
import { cakeActions } from './handlers.js';

const KEY = 'cake';
export const CAKE_MODULE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../module');
const own = (id: string) => id.startsWith(`${KEY}.`);

function build() {
  registerCakeAuthz(); // quyền + vai khai trước khi nạp module
  const manifest = JSON.parse(readFileSync(path.join(CAKE_MODULE_DIR, 'bizcity.module.json'), 'utf8')) as ModuleManifestLike & { version: string };
  return {
    ...defineModule({
      manifest,
      permissions: [...cakePermissions().keys()].filter((p) => p.startsWith(`${KEY}:`)),
      actions: [...cakeActions().values()].filter((a) => own(a.id)),
    }),
    dir: CAKE_MODULE_DIR, required: true,
  };
}
let built: ReturnType<typeof build> | undefined;
/** Module CRM của open-cake (dựng một lần: lõi không nhận hai định nghĩa cùng khoá). `required`: ở app này CRM là cả ứng dụng, không tắt ở đơn vị, không gỡ khỏi bản cài. */
export const cakeModule = () => (built ??= build());
/** Action lớp mềm `core.record.*`: tiền tố thuộc lõi nên không nằm trong module cake. */
export const recordActions = (): AnyActionDef[] => [...cakeActions().values()].filter((a) => !own(a.id));
