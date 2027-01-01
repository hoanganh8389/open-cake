---
silk: bizcity_silk_thread@1
kind: trust
property_refs: [SI-02]
id: trust.action-authorization
title: Action của open-cake thiếu quyền thì bị từ chối, không đổi dữ liệu
intent: Mọi action có quyền của open-cake từ chối người gọi thiếu quyền hoặc gọi qua trợ lý tới action không mở, và không để lại hiệu ứng.
keywords: [SI-02, phân quyền, quyền, từ chối, FORBIDDEN, trợ lý, authorization, permission, inherit]
version: 0.2.0
language: vi
repo: hoanganh8389/open-cake
commit: 9bdd6d36861cc6c12b34749ebd3dd3d013d52420
updated: 2027-01-01
origin: retrospective
spec: proposed
implementation: partial
verification: reported
acceptance: not-recorded
sharing: repo
derived_from: [hoanganh8389/open-silk:trust.authorization]
contributors: [gh:hoanganh8389]
neuralese:
  schema: open_neuralese@1
  asset_type: trust-silk
  concepts: [authorization, permission-check, least-privilege, inherited-invariant]
  aliases: [thiếu quyền vẫn làm được, trợ lý gọi lách quyền]
---

<!-- [2026-12-17 12:25 AM Johnny Chu - Chu Hoàng Anh] STAB-INHERIT — sợi trust của open-cake (app B) kế thừa gốc lõi trust.authorization (CR2); pilot kỹ thuật, không phải sợi native -->

# Silk — Action của open-cake thiếu quyền thì bị từ chối

## Ý định

open-cake kế thừa bất biến SI-02 của lõi: action không được cấp quyền thì bị từ chối và không có hiệu ứng. Bất biến được chạy trên chính các action app đăng ký, qua lõi ghim, với oracle và fixture của app.

## Quy tắc hiện hành

| ID | Quy tắc | Loại | Nguồn |
|---|---|---|---|
| R01 | Người gọi thiếu quyền khai báo của một action có quyền nhận FORBIDDEN, và CSDL không đổi | invariant | `apps/api/test/stab-inherit-si02.test.ts#counts` |
| R02 | Gọi qua trợ lý tới action không mở cho MCP thì bị FORBIDDEN, kể cả khi đủ quyền | invariant | `apps/api/test/stab-inherit-si02.test.ts#expose` |
| R03 | App chỉ được chặn chặt hơn lõi ở các action đã liệt kê kèm lý do (hiện không có) | invariant | `apps/api/test/stab-inherit-si02.test.ts#APP_EXTRA_GATES` |
| R04 | Cổng của app chạy trên lõi ghim, và bỏ kiểm quyền trong lõi thì cổng phải đỏ | invariant | `tools/stab-inherit.mjs#fake-regression` |
| R05 | Mọi action mở qua REST: chưa đăng nhập thì 401, đã đăng nhập mà không có quyền nào thì 403. Danh sách sinh từ hợp đồng nên action mới tự vào phép thử | invariant | `apps/api/test/tenant-sweep.http.test.ts#REST` |

## Phạm vi áp dụng

- Mọi action có quyền ≠ `public` mà open-cake đăng ký khi dựng app thử, trên đơn vị dev hoa-mai, CSDL riêng (freshDb).
- Lõi: @bizcity/platform 0.9.18 (ghim trong package.json).

## Cảnh báo

- Chưa có lượt chạy R01–R05 nào được lưu trên lõi 0.9.18; bằng chứng đã có là của lõi 0.9.4.
- Bằng chứng ở mức LOCAL_REPORTED, chưa ký. Dùng lại đã kiểm chứng (CR4) còn chờ thư viện ký kèm đồng ý (Q-SILK-3).

## Tests

- `apps/api/test/stab-inherit-si02.test.ts`: positive/control và systematic, seed qua `STAB_SEED`.
- `tools/stab-inherit.mjs --fake-regression`: ca âm (hồi quy lõi giả).
- `apps/api/test/tenant-sweep.http.test.ts`, ca "không đăng nhập ⇒ 401; đăng nhập không quyền ⇒ 403 ở mọi action": R05. Cần PostgreSQL; lượt hồi cứu không chạy.

## Nguồn

`docs/trust/STAB-INHERIT.md`

## Lịch sử

<!-- [2027-01-01 05:41 PM Johnny Chu - Chu Hoàng Anh] OSFL-B — thêm R05 từ PR #75, ghim lại lõi 0.9.18 -->

- 0.2.0 (2027-01-01): thêm R05 (quét mọi action REST), hồi cứu từ PR #75.
- 0.1.0 (2026-12-17): bản đầu.
