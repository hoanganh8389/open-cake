# 25 — Kết nối kênh: nối trực tiếp Zalo / Facebook

<!-- [2027-01-01 02:21 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — viết lại theo ADR-0005: một đường duy nhất. Bản hai luồng (Tự cài · Hub) còn trong lịch sử git. -->

> **Trạng thái:** có mã ở Open CRM; **chưa nghiệm thu bằng tài khoản thật** (đã tới bước quét QR Zalo). **Liên quan:** [ADR-0005](../adr/ADR-0005-noi-kenh-truc-tiep.md), [`bizcity_touch@1`](../contracts/BIZCITY-TOUCH-v1.md), [`bizcity_channel_command@1`](../contracts/BIZCITY-CHANNEL-COMMAND-v1.md).

## 1. Đường đi

```text
máy kết nối ──ký HMAC (khoá nối)──► Open CRM   POST /ingress/v1/touch
Open CRM    ──ký HMAC, Idempotency-Key──► máy kết nối   POST /channel/v1/commands
máy kết nối ──► Zalo (zca-js) · Facebook (fbchat-v2)
```

- Khoá nối và bí mật ký do Open CRM sinh lúc cài (job `db-migrate`, volume `cake-link`), lưu mã hoá; không phải dán.
- Phiên đăng nhập nằm ở volume `cake-connector-data` trên máy chủ của doanh nghiệp, không vào CSDL Open CRM.
- Máy kết nối chỉ mở trong mạng Compose; nó chỉ gọi ra ngoài tới Zalo / Facebook.
- Tài khoản kênh chưa được ghi vào Open CRM ⇒ cổng nhận trả 503, máy kết nối giữ tin và gửi lại.

## 2. Bốn bước

① khoá nối (có sẵn) · ② máy kết nối đang chạy (kiểm thật) · ③ quét QR Zalo hoặc đăng nhập Facebook · ④ chọn người trực và nhắn thử hai chiều. Chỉ báo "Đạt" theo dữ liệu máy chủ.

## 3. Chưa làm được

| Việc | Ghi chú |
|---|---|
| Gửi ảnh / tệp ra Zalo | máy kết nối chỉ gửi chữ; Open CRM chặn sớm |
| Fanpage, Zalo OA, nhóm Facebook | chưa có đường trực tiếp |
| Trạng thái phiên tự báo (`account.status`) | S020-208, S020-209 |

## 3a. Nối zalo-hub vào Open CRM — Zalo (zca) + Facebook cá nhân (fbchat-v2)

<!-- [2026-11-26 05:40 PM Johnny Chu - Chu Hoàng Anh] KN-2 — chủ 2026-11-26: "zalo-hub đã ready cho fbchat v2; nối vào open-cake + self host zca, fbchat là ok". -->

<!-- [2026-11-26 06:01 PM Johnny Chu - Chu Hoàng Anh] KN-3 — chủ: "tự cài chỉ cần đơn giản có zca, fbchat để kết nối zalo, fb; không cần tính năng trợ lý, agent". -->
**Máy kết nối gọn `zalo-hub-connector`** (từ mã zalo-hub): chỉ phần kênh — `zca-js` (Zalo) và `fbchat-v2` (Facebook cá nhân), không có trợ lý, agent hay mô hình AI.

| Đã có ở zalo-hub `main` (2026-11-26) | Bằng chứng |
|---|---|
| Zalo cá nhân qua `zca-js`: QR, tin hai chiều, chống trùng gửi | `src/zalo/**`, `/wp/outbound` |
| Facebook cá nhân qua `fbchat-v2`: bridge `fbchat-bridge-e2ee` + `fbchat-login` (repo AGPL `bizcity-fb-bridge`) **đóng sẵn trong image** (`FB_BRIDGE_BIN=/app/bin/fbchat-bridge-e2ee`), đăng nhập mật khẩu, tin hai chiều | PHASE-017, hợp đồng `zalo-hub-bridge/1.3`, PR #8 #9 |
| Tin FB đi ra cùng đường tin Zalo, thêm `platform: facebook_personal` và cờ `e2ee` | `contracts/fixtures/fb017/inbound_forward.facebook.json` |
| Dựng `bizcity_touch@1` cho tin Zalo (chưa nối vào đường tin đến) | PR #4 PHASE-018, `src/hub-sink/bizcity-touch.ts` |
| Chế độ "cell-local" (tenant 0): chạy không cần Hub nhưng **không phát gì ra ngoài** | `src/hub-sink/hub-sink.ts` `isHubAccount` |

**Ánh xạ tin Facebook cá nhân → `bizcity_touch@1`** (thêm vào `buildBizcityTouch`, cùng hàm với Zalo):

| Trường | Zalo cá nhân | Facebook cá nhân |
|---|---|---|
| `channel` | `zalo_personal` | `facebook_personal` |
| `channelAccount.externalAccountId` | uid Zalo của nick | `fbUid` của nick |
| `docKey` | `zalo_personal\|uid\|thread\|msgId` | `facebook_personal\|fbUid\|thread\|mid.$…` |
| `sender.scope` | `global` | `global` (luật của Cake: FB cá nhân chỉ `global`) |
| `encryption` | `{e2ee:false, decryptedOnCell:false}` | `{e2ee: <cờ e2ee>, decryptedOnCell: <cờ e2ee>}` — tin mã hoá đầu-cuối được giải ở Cell, khoá không rời Cell |
| Lệnh ra (`message.send`) | lõi `/wp/outbound` | lõi `/wp/outbound` với `platform=facebook_personal` (đã có ở 1.3) |

**Hai bản đóng gói:**

| Phần | Máy kết nối |
|---|---|
| Tin vào | thẳng `/ingress/v1/touch`, ký bằng khoá nối |
| Lệnh ra | thẳng `/channel/v1/commands` |
| Đăng nhập | Open CRM gọi API tài khoản của máy kết nối |

**Giấy phép:** bridge Facebook là AGPL và chạy như tiến trình riêng trong image; bản Tự cài ghi rõ nguồn (repo `bizcity-fb-bridge`) ở Cài đặt › Kết nối kênh và trong `NOTICE`. Không gộp mã bridge vào Open CRM.

**Việc theo repo, theo thứ tự:**

| # | Repo | Việc | Cần cho |
|---|---|---|---|
| K1 | zalo-hub (PHASE-018) | nối `buildBizcityTouch` vào đường tin đến sau cờ `targets` (S018-5/6) | Hub, Zalo |
| K2 | zalo-hub (PHASE-018) | `buildBizcityTouch` nhận tin FB (bảng trên); `/channel/v1/commands` nhận `channel=facebook_personal` | Hub + Tự cài, FB |
| K2b | open-cake + zalo-hub | hợp đồng 0.2 + năng lực §3b: tên / ảnh, danh bạ (`directory.sync`, `contact.find`), nhóm (`thread.updated`), trích dẫn, @nhắc, thu hồi, reaction | cả hai |
| | | <!-- [2026-11-26 08:37 PM Johnny Chu - Chu Hoàng Anh] KN K2b --> **Tiến độ 2026-11-26:** open-cake — K2b-1 máy chủ (hợp đồng touch 0.2, migration 0107, kernel; a3c3176) ☑ · K2b-2 mô hình đọc + giao diện (ảnh theo kênh, nhóm, người gửi từng tin, @nhắc, trích dẫn, thu hồi; ảnh [app-kn-hop-thu-nhom](../phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/evidence/build-shots/app-kn-hop-thu-nhom.png)) ☑ · K2b-3 open-cake: lệnh 0.2 (`directory.sync`, `contact.find`, `message.revoke`, `reaction.add`) + nút Thu hồi / Thả tim / Đồng bộ từ kênh / Tìm theo SĐT ☑ · còn K2b-3 Cell: route `/channel/v1/commands` thực hiện các lệnh, điền `avatarRef` / `thread.info` / trích dẫn / @nhắc; touch thu hồi dùng `version` lớn hơn mọi bản trước (vd giây unix) | |
| K4 | zalo-hub | **bản gọn `zalo-hub-connector`**: điểm vào riêng (`src/connector/main.ts`) chỉ nạp phần kênh (zca, fbchat-v2, hàng gửi, chống trùng) + Dockerfile target `connector`; không kéo mã trợ lý / agent / LLM / MCP. Hành vi: `CAKE_URL` + `CAKE_CONNECTOR_SECRET` ⇒ phát touch thẳng Cake (ký HMAC) cho tài khoản cell-local; `/channel/v1/commands` + API tài khoản nhận chữ ký khoá nối thay cho cell secret của Hub | Tự cài |
| K5 | open-cake | cấu hình kết nối theo đơn vị (`mode`, đích lệnh, bí mật — mã hoá); cổng nhận chấp nhận chữ ký của máy kết nối; `cake.channel.connect-start` / trạng thái 4 bước gọi Cell (Tự cài) hoặc Hub | cả hai |
| | | <!-- [2026-11-26 10:02 PM Johnny Chu - Chu Hoàng Anh] KN K5 --> **Tiến độ 2026-11-26:** migration 0108 `channel_links` (hub | self, khoá / bí mật máy kết nối mã hoá); `cake.channel-link.get / set / test`; khoá nối `ckn.<đơn vị>.…` + bí mật do Cake sinh, trả một lần; lệnh ra kênh đi theo đơn vị (Hub hoặc máy kết nối, cùng hàng chờ / gửi lại); cổng nhận chấp nhận chữ ký máy kết nối của đúng đơn vị, sai / đã đổi khoá ⇒ 401 (không rơi sang Hub). Test `channel-link.http.test.ts` 4/4 với máy kết nối giả; 164/164. Còn: bước ③ (thêm số + QR qua máy kết nối, ghi `channel_accounts`) — làm cùng K7 | |
| K6 | open-cake | `docker-compose.yml` thêm `cake-connector` (image `zalo-hub-connector`, cổng nội bộ, volume phiên), open-setup sinh khoá nối nội bộ cho cả hai phía ⇒ ① ② Đạt sẵn | Tự cài |
| | | <!-- [2026-11-26 10:27 PM Johnny Chu - Chu Hoàng Anh] KN K6 --> **Tiến độ 2026-11-26:** `docker-compose.yml` thêm `cake-connector` (profile `connector`, volume phiên `cake-connector-data`, khoá nối nạp từ volume `cake-link`); job db-migrate chạy `connector-link.js` khi có `CAKE_CONNECTOR_URL`: đơn vị chưa có cách kết nối ⇒ đặt Tự cài + sinh khoá / bí mật (mã hoá) + ghi tệp 0600 cho máy kết nối ⇒ ① ② Đạt sẵn không dán gì; chạy lại không đổi khoá, mất volume ⇒ ghi lại cùng khoá, đơn vị đã chọn Hub ⇒ không đụng. Test `connector-link.test.ts` 2/2; `docker compose config` hợp lệ cả hai chế độ. **Còn:** Dockerfile target `connector` ở zalo-hub (W4b, sau khi PR #12 được duyệt) để ảnh `zalo-hub-connector` có thật; chạy compose thật cần ảnh đó. | |
| K7 | open-cake (PHASE-007 S007-6) | màn Cài đặt › Kết nối kênh + 4 bước theo mockup kết nối ①–④ | cả hai |
| | | <!-- [2026-11-26 10:20 PM Johnny Chu - Chu Hoàng Anh] KN K7 --> **Tiến độ 2026-11-26:** máy chủ — `cake.channel.connect-start` (Tự cài: thêm số trên máy kết nối + QR; `flowId` ⇒ tạo mã mới cho đúng số đó), `connect_status` (hỏi lại), `connect_finish` (ghi `channel_accounts`: uid Zalo, `cell_ref`, người phụ trách) — test PG với máy kết nối giả 6/6 (0b1261a). Giao diện — Cài đặt › Kết nối kênh (①) + Thiết lập Zalo trong 4 bước (②) + thắng nhỏ (③), gợi ý Hub không chặn; ảnh [app-kn-cai-dat-ket-noi](../phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/evidence/build-shots/app-kn-cai-dat-ket-noi.png), [app-kn-bon-buoc-qr](../phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/evidence/build-shots/app-kn-bon-buoc-qr.png), [app-kn-bon-buoc-xong](../phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/evidence/build-shots/app-kn-bon-buoc-xong.png) (`tests/ui/ket-noi-kenh.mjs`). **Còn:** ③ qua Hub (Hub chưa có hợp đồng luồng QR — K3), ④ phần trợ lý (chỉ ở Hub), bảng từng kênh của máy kết nối (máy kết nối chưa báo theo kênh), Facebook cá nhân trên máy kết nối (W4b), thử số thật (S018-10). | |
| | | <!-- [2026-11-26 10:53 PM Johnny Chu - Chu Hoàng Anh] KN W4b-2 --> **Tiến độ 2026-11-26 (Facebook cá nhân):** zalo-hub W4b-2 (PR chờ duyệt) — máy kết nối nhận / gửi / đăng nhập Facebook; open-cake — `cake.channel.fb-login` (start / submit / wait / cancel / cookies; thân đi nguyên sang máy kết nối, runtime băm đầu vào đã bỏ mật khẩu / mã / cookie — test PG kiểm mật khẩu và mã không nằm ở audit_logs / action_requests), `connect_start` / `connect_finish` nhận `facebook_personal`, bước ③ có nút chọn Zalo / Facebook + form đăng nhập (mã xác minh, duyệt trên điện thoại, checkpoint nói rõ), 4 bước tự kiểm máy kết nối một lần khi mở. Ảnh [app-kn-bon-buoc-facebook-ma](../phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/evidence/build-shots/app-kn-bon-buoc-facebook-ma.png), [app-kn-bon-buoc-facebook-xong](../phases/PHASE-007-GIAO-DIEN-HOP-THU-DANH-BA-360/evidence/build-shots/app-kn-bon-buoc-facebook-xong.png). Compose: `CONNECTOR_FB_ENABLED` (mặc định tắt). **Còn:** nhập cookie dự phòng ở giao diện (hợp đồng đã có), tệp đính kèm, thử nick thật (S018-10). |  | |

Đề xuất làm **K1 → K2 → K2b → K4 → K5 → K6 → K7** (K3 song song ở router): chạy thật được Zalo + FB qua Hub trước, rồi đóng gói bản gọn cho Tự cài từ cùng mã kênh.

## 3b. Năng lực máy kết nối: gọn nhưng đủ năng lực kênh

<!-- [2026-11-26 06:01 PM Johnny Chu - Chu Hoàng Anh] KN-4 — chủ 2026-11-26: "cake-connector lean để kết nối và đảm bảo danh bạ, nhóm, tên, ảnh, các năng lực tại Zalo, FB full là ok. Còn lại đồng ý." -->

**"Gọn"** = không trợ lý / agent / LLM / MCP. **"Đủ"** = mọi năng lực Zalo cá nhân và Facebook cá nhân mà CRM cần — giống hệt Cell đầy đủ, vì cùng mã kênh. Bảng dưới là phạm vi bắt buộc của `zalo-hub-connector` (và của Cell khi đi qua Hub).

| Năng lực | Zalo (zca — hàm Cell đang dùng) | Facebook (fbchat-v2) | Hợp đồng chở | Open CRM dùng ở |
|---|---|---|---|---|
| Tin chữ · ảnh · tệp · thoại · nhãn dán · video, hai chiều | `sendMessage`, `sendSticker`, sự kiện tin đến | tin 1-1 và nhóm (1.3) | touch `message.*` + `attachments` · command `message.send` ✓ có | Hộp thư |
| **Tên + ảnh đại diện người nhắn** | `getUserInfo`, thông tin người gửi trong tin | `threadName` / hồ sơ (PR #9) | touch `sender.displayName` + `sender.avatarRef` ✓ có — **máy kết nối phải điền `avatarRef`** (hiện builder để `null`) | Hộp thư, Danh bạ, Contact 360 |
| **Danh bạ** (bạn bè của nick) | `getAllFriends`, `findUser` (SĐT ⇒ uid) | danh sách bạn (cần kiểm bridge) | **thêm** command `directory.sync` ⇒ trả về từng touch `profile.updated` `backfill: true` · **thêm** command `contact.find` (SĐT ⇒ uid, bằng chứng `phone`) | Danh bạ (khách `asserted`; SĐT tìm được ⇒ danh tính `proven`) |
| **Nhóm**: tên, ảnh, thành viên, phó nhóm | `getAllGroups`, `getGroupInfo`, `getGroupMembersInfo`, `getPendingGroupMembers` | nhóm chat FB (cần kiểm bridge) | **thêm** touch `thread.updated` `{name, avatarRef, memberCount, members[]?}` (khi đổi + khi `directory.sync`) | Hộp thư nhóm, Danh bạ › Nhóm |
| Hồ sơ đổi (đổi tên / ảnh) | sự kiện của zca | sự kiện của bridge | **thêm** touch `profile.updated` | Danh bạ, Contact 360 (không ghi đè tên nhân viên đã sửa tay) |
| Trích dẫn · @nhắc | `quote`, `mentions` trong tin | trả lời tin (cần kiểm) | **thêm** `content.quote`, `content.mentions[]` vào touch và command | Hộp thư |
| Thu hồi tin | `undo` | gỡ tin (cần kiểm) | **thêm** command `message.revoke`; touch version+1 `content.type = revoked` | Hộp thư |
| Reaction | `addReaction`, sự kiện reaction | reaction (cần kiểm) | touch `reaction.added` ✓ có · **thêm** command `reaction.add` | Hộp thư |
| Đã xem · đang gõ | sự kiện đã xem, `sendTypingEvent` | đã đọc (cần kiểm) | command `thread.mark_read` ✓ có; `delivery.updated` `read` ✓ có; đang gõ: bỏ qua | Hộp thư (Đã xem) |
| Lịch sử cũ | `getGroupChatHistory`, `getContext` | lịch sử (cần kiểm) | command `history.sync` ✓ có ⇒ touch `backfill: true` | Hộp thư, Contact 360 |
| Quản lý nhóm (thêm / bớt thành viên, đổi tên, đổi ảnh, phó nhóm, chặn, chuyển trưởng nhóm, tạo nhóm) | `addUserToGroup`, `removeUserFromGroup`, `changeGroupName`, `changeGroupAvatar`, `add/removeGroupDeputy`, `add/removeGroupBlockedMember`, `changeGroupOwner`, `createGroup` | — | **thêm** command `group.*` (đợt sau) | Danh bạ › Nhóm |
| Kết bạn | `sendFriendRequest` | — | **thêm** command `friend.request` (đợt sau) | Contact 360 |
| Bình chọn · ghi chú nhóm | `createPoll`, `createNote` | — | để sau | — |
| Tin mã hoá đầu-cuối | — | `fbchat-bridge-e2ee` | touch `encryption` ✓ có (giải ở máy kết nối) | Hộp thư |

**Luật năng lực:**

| Mã | Luật |
|---|---|
| KN-CAP-1 | Máy kết nối gọn và Cell đầy đủ **chung một mã kênh**; năng lực kênh mới thêm một lần, có ở cả hai bản |
| KN-CAP-2 | Máy kết nối báo `capabilities` của từng tài khoản (`account.status`); Open CRM chỉ hiện nút cho năng lực có trong danh sách — FB thiếu gì thì nút đó không hiện, không lỗi |
| KN-CAP-3 | Ảnh (đại diện, nhóm, tệp) đi bằng `avatarRef` / `ref` là URL có hạn của máy kết nối; Open CRM tải về kho tệp của mình khi cần giữ lâu, không giữ cookie để tải |
| KN-CAP-4 | Danh bạ từ kênh vào Open CRM là danh tính `asserted`; chỉ SĐT tìm được bằng `contact.find` / khách tự gửi mới thành `proven` (R-CAKE-ID-2 — không ghép theo tên) |
| KN-CAP-5 | `directory.sync` chạy khi đăng nhập xong (bước ③) và theo yêu cầu; kết quả là touch `backfill: true` ⇒ không bắn tự động, không thông báo |

**Hợp đồng cần nâng** (đợt K2b, trước K4): `bizcity_touch@1` 0.2 — loại `profile.updated`, `thread.updated`; `content.quote`, `content.mentions`, `content.type = revoked`. `bizcity_channel_command@1` 0.2 — `directory.sync`, `contact.find`, `message.revoke`, `reaction.add`; `group.*`, `friend.request` để đợt sau. Thêm trường vẫn giữ `@1` (chỉ thêm, không đổi nghĩa).

## Changelog

- 2026-11-26: bản đầu (hai luồng) và §3a, §3b.
- 2027-01-01: ADR-0005 — bỏ BizCity Hub; viết lại §1–§3. §3a, §3b giữ làm bảng năng lực; dòng nào nói "Hub" là lịch sử.
