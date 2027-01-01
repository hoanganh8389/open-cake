---
silk: bizcity_silk_thread@1
kind: trust
property_refs: [SI-02]
id: trust.chat-file-access
title: Tệp trong hội thoại chỉ mở được bởi người xem được hội thoại đó
intent: Ảnh và tệp khách gửi được giữ lại an toàn và chỉ người có quyền xem hội thoại chứa nó mới mở được.
keywords: [SI-02, tệp đính kèm, ảnh chat, quyền xem tệp, phạm vi hội thoại, đường dẫn ký, tải tệp từ kênh, attachment, S020-203, S020-204]
version: 0.1.1
language: vi
repo: hoanganh8389/open-cake
commit: 9bdd6d36861cc6c12b34749ebd3dd3d013d52420
updated: 2027-01-01
origin: retrospective
spec: proposed
implementation: implemented
verification: reported
acceptance: not-recorded
sharing: repo
derived_from: [hoanganh8389/open-silk:trust.authorization]
related: [trust.action-authorization]
contributors: [gh:hoanganh8389]
---

<!-- [2027-01-01 05:41 PM Johnny Chu - Chu Hoàng Anh] OSFL-B — sợi hồi cứu từ PR #75 (mã đã có trước sợi) -->

# Silk — Tệp trong hội thoại chỉ mở được bởi người xem được hội thoại

## Ý định

Quyền gọi action chưa đủ: người có quyền trả lời khách vẫn không được mở tệp của hội thoại ngoài phạm vi của mình. Tệp đến từ kênh là dữ liệu không tin được, phải kiểm rồi mới cất.

Ngoài phạm vi: gửi tệp ra kênh và kết quả từng phần khi gửi.

## Quy tắc hiện hành

| ID | Quy tắc | Loại | Nguồn |
|---|---|---|---|
| R01 | Ai xem được hội thoại chứa tệp thì mở được tệp; ngoài phạm vi thì báo không có tệp này, không báo thiếu quyền | invariant | `apps/api/src/care/file-access.ts#assertFileVisible` |
| R02 | Tệp vừa tải lên chưa gắn tin nào thì chỉ người tải lên (hoặc người có quyền xem mọi hội thoại) mở được | policy | `apps/api/src/care/file-access.ts#assertFileVisible` |
| R03 | Đường dẫn nguồn của kênh không ra khỏi máy chủ; màn chỉ nhận mã tệp và trạng thái đang tải, hỏng hay xong | invariant | `apps/api/src/care/inbox.ts#safeAttachments` · `apps/api/test/attachment-fetch.http.test.ts#atts` |
| R04 | Tải tệp do kênh đưa chỉ qua https, không tới địa chỉ nội bộ, kiểm lại sau mỗi chuyển hướng, có giới hạn cỡ và thời gian; ngoại lệ duy nhất là đúng nguồn của máy kết nối mà đơn vị đã nối | invariant | `apps/api/src/storage/remote-fetch.ts#fetchRemoteFile` · `apps/api/src/storage/remote-fetch.ts#isInternalAddress` |
| R05 | Loại tệp xác định theo nội dung, không theo tên; tệp chạy được bị chặn cả khi khách gửi | invariant | `apps/api/src/storage/inbound-sniff.ts#sniffInbound` |
| R06 | Tải hỏng thì thử lại có giới hạn; hết lượt thì nói rõ là hỏng và cho tải lại, không im lặng mất tệp | policy | `apps/api/src/care/attachment-fetch.ts#FETCH_MAX_ATTEMPTS` · `apps/api/src/care/file-access.ts#fileAccessHandlers` |
| R07 | Khách đã thu hồi tin trong lúc đang tải thì không gắn tệp vào tin đó | policy | `apps/api/src/care/attachment-fetch.ts#patch` |

## Cảnh báo

- Đường dẫn ký là vé tạm, có hạn ngắn: quyền được kiểm lúc cấp vé, không kiểm lại lúc tải.

## Tests

| Ca | Tệp | Quy tắc | Lần chạy của lượt hồi cứu |
|---|---|---|---|
| "chặn http, địa chỉ nội bộ, tên phân giải ra nội bộ" | `apps/api/test/attachment-fetch.http.test.ts` | R04 | đạt |
| "nhận video / âm thanh / GIF ở đường nhận; tệp chạy được vẫn bị chặn" | `apps/api/test/attachment-fetch.http.test.ts` | R05 | đạt |
| "ảnh tải về kho; tệp hỏng báo failed; URL nguồn không bao giờ ra ngoài" (gồm cả nhân viên ngoài phạm vi nhận không tìm thấy) | `apps/api/test/attachment-fetch.http.test.ts` | R01, R03, R06 | bỏ qua: cần PostgreSQL |
| "đường dẫn ký cho Cell: CAKE_PUBLIC_URL + /files/v1/<vé>, tải không cần đăng nhập; sửa vé / hết hạn ⇒ 403" | `apps/api/test/files.http.test.ts` | cảnh báo | bỏ qua: cần PostgreSQL |

Chưa có test riêng: R02 với người không phải người tải lên; R04 nhánh chuyển hướng và vượt cỡ; R07.

## Nguồn

`docs/architecture/26-NOI-LUU-TEP.md` · `docs/phases/PHASE-020-CARE-COMMERCE-DOC-LAP-LIEN-THONG/20-LANE-2-KENH.md`

## Lịch sử

- 0.1.1 (2027-01-01): R03 dẫn đúng hàm che đường dẫn nguồn. Luật không đổi. <!-- [2027-01-01 07:21 PM Johnny Chu - Chu Hoàng Anh] OSFL-F — sửa theo lượt soát độc lập -->
- 0.1.0 (2027-01-01): hồi cứu từ PR #75.
