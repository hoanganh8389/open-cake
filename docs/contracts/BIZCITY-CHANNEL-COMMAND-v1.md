# BIZCITY-CHANNEL-COMMAND v1 — `bizcity_channel_command@1`

> **Phiên bản:** 0.1.1-draft · 2026-11-26 · **Trạng thái:** Nháp — phía Cake có mã (2026-11-26), chờ Hub · **Chủ:** open-cake

<!-- [2026-11-24 02:40 PM Johnny Chu - Chu Hoàng Anh] C-CHANNEL-COMMAND — lệnh từ Cake ra kênh qua Hub 1API tới Cell; ba mức trạng thái; hết giờ = unknown, không tự gửi lại. -->

## 1. Đường đi

<!-- [2027-01-01 02:21 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT -->
> **Cập nhật 2027-01-01 — [ADR-0005](../adr/ADR-0005-noi-kenh-truc-tiep.md):** lệnh đi thẳng tới máy kết nối của đơn vị.

Open CRM `POST {máy kết nối}/channel/v1/commands` với `Authorization: Bearer ckn.<đơn vị>.…`, `Idempotency-Key`, `X-Bizcity-Contract: bizcity_channel_command@1`, `X-Bizcity-Signature` (cùng khuôn touch). Trả `202` = đã nhận; kết quả thật về bằng `delivery.updated`.

## 2. Thân

```json
{
  "contract": "bizcity_channel_command@1",
  "operation": "message.send",
  "idempotencyKey": "cake:88123:send:1",
  "channel": "facebook_page",
  "channelAccount": { "cellRef": "acc_9f2", "externalAccountId": "1234567890" },
  "target": { "externalThreadId": "t_2468", "anchor": null },
  "content": { "type": "text", "text": "Dạ còn ạ, chị lấy size nào?", "attachments": [] },
  "options": { "messageTag": null, "quoteExternalMessageId": null },
  "requestedBy": { "kind": "user", "id": "7" }
}
```

| `operation` | Ghi chú |
|---|---|
| `message.send` | Page ngoài 24 h ⇒ Cake đã chặn trước (`CAKE_WINDOW_CLOSED`) trừ khi `options.messageTag` hợp lệ |
| `comment.reply` | `target.anchor.commentId` bắt buộc |
| `comment.private_reply` | một lần / người / comment, trong 7 ngày |
| `thread.mark_read` | |
| `history.sync` | `{cursor, limit}`; kết quả về bằng `bizcity_touch@1` `backfill: true` |
| `account.test` | thắng nhỏ khi kết nối kênh |

`requestedBy` chỉ là siêu dữ liệu bằng chứng; Hub **không** tin nó để cấp quyền.

## 3. Kết quả

Máy kết nối trả `202 {accepted: true}` ngay. Kết quả thật về Cake bằng `bizcity_touch@1` `type: delivery.updated` với `delivery: {status: sent|delivered|read|failed|unknown, externalMessageId?, errorCode?}` và cùng `idempotencyKey` trong `hints.commandKey`.

**Luật:** `accepted ≠ sent ≠ delivered`; hết giờ chờ ⇒ `unknown`; **không tự gửi lại** — nhân viên mở hội thoại kiểm rồi bấm gửi lại (khoá mới `:send:2`).

## 4. Hiện thực phía Cake

<!-- [2026-11-26 12:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-006 S006-3 -->
`apps/api/src/care/send.ts`. Header gửi đi: xem §1.

## Bổ sung 0.3 (chỉ thêm)

<!-- [2027-01-01 10:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-201 -->
- `target.threadKind`: `dm · group_thread · comment_thread` (máy kết nối không phải đoán nhóm).
- `content.type` thêm `video`, `audio`; `options.mentions`.
- `command.status` + `options.commandKey`: hỏi lại lệnh chưa rõ kết quả; trả bằng `delivery.updated` (tin) hoặc `command.updated`.
- `comment.hide`, `comment.delete` (`target.anchor.commentId`).
- Tệp: máy kết nối không gửi được một tệp trong `content.attachments` thì phải từ chối cả lệnh, không bao giờ báo `sent`. `ref` của tệp đi ra là URL có hạn của Cake.
- Hết giờ / không rõ ⇒ `unknown` và GIỮ khoá chống trùng.

## Changelog

- 0.1.0-draft (2026-11-24): bản đầu.
- 0.1.1-draft (2026-11-26): ghi header + khoá account.test của bản hiện thực phía Cake (§4).
