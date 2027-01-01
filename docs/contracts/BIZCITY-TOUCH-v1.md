# BIZCITY-TOUCH v1 — `bizcity_touch@1`

> **Phiên bản:** 0.1.0-draft · 2026-11-24 · **Trạng thái:** Nháp — **phía Cake có mã** (`apps/api/src/care/ingress.ts`, 2026-11-24); Cell / Hub chưa · **Chủ:** open-cake

<!-- [2026-11-24 02:40 PM Johnny Chu - Chu Hoàng Anh] C-TOUCH — một lần chạm khách từ kênh (Cell) vào Cake qua Hub; thay inbound_forward của zalo-hub-bridge cho bản web. -->

## 1. Đường đi

<!-- [2027-01-01 02:21 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT -->
> **Cập nhật 2027-01-01 — [ADR-0005](../adr/ADR-0005-noi-kenh-truc-tiep.md):** người gửi duy nhất là máy kết nối của đơn vị.

Máy kết nối `POST https://<site>/ingress/v1/touch`. Header: `X-Bizcity-Contract: bizcity_touch@1` · `Idempotency-Key: <docKey>|<version>` · `traceparent` · `X-Bizcity-Signature: t=<unix>,v1=<hex hmac-sha256(bí mật, t + "." + thân)>` · `Authorization: Bearer ckn.<đơn vị>.…`. Lệch giờ tối đa 300 giây. Tài khoản kênh chưa được ghi ⇒ 503 `NOT_READY` (`details.reason = CAKE_CHANNEL_NOT_CONNECTED`), người gửi giữ tin và thử lại (ít nhất 48 giờ); ghi số xong, gửi lại đúng thân cũ thì được nhận một lần.

## 2. Thân

```json
{
  "contract": "bizcity_touch@1",
  "eventId": "01JDA…",
  "type": "message.received",
  "occurredAt": "2026-11-24T08:00:00Z",
  "source": "cell:zalohub-01",
  "docKey": "facebook_page|1234567890|t_2468|m_abc123",
  "version": 1,
  "channel": "facebook_page",
  "channelAccount": { "externalAccountId": "1234567890", "kind": "page" },
  "thread": { "externalThreadId": "t_2468", "kind": "dm", "anchor": null },
  "sender": { "externalId": "2468", "scope": "page:1234567890", "displayName": "Nguyễn Văn A", "avatarRef": null },
  "direction": "inbound",
  "content": { "type": "text", "text": "Còn hàng không shop?", "attachments": [] },
  "hints": { "phone": null, "email": null, "privateReplyOf": null },
  "encryption": { "e2ee": false, "decryptedOnCell": false },
  "delivery": null,
  "history": { "backfill": false, "cursor": null }
}
```

| Trường | Bắt buộc | Luật |
|---|---|---|
| `type` | ✓ | `message.received` · `message.sent` (chủ gửi từ máy khác) · `delivery.updated` · `comment.received` · `comment.replied` · `reaction.added` · `account.status` · `history.sync.completed`. Cell chỉ phát loại có trong `capabilities` của tài khoản |
| `docKey` | ✓ | Cell tạo: `channel|externalAccountId|externalThreadId|externalMessageId` (comment: `…|comment_id`). Bất biến. Thiếu id nguồn ⇒ surrogate băm + `hints.surrogate: true` |
| `version` | ✓ | tăng khi tin được sửa / thu hồi / đổi `delivery` |
| `channel` | ✓ | enum `zalo_personal · zalo_oa · facebook_personal · facebook_page · facebook_comment · facebook_group`; không bao giờ `facebook` trơn |
| `sender.scope` | ✓ | `global` · `page:<id>` · `oa:<id>` · `comment:<page_id>` · `group:<id>` |
| `thread.anchor` | comment | `{postId, commentId, parentId}` |
| `hints.privateReplyOf` | — | comment_id khi tin Page là trả lời của private reply ⇒ resolver ghép `proven` |
| `content.attachments[]` | — | `{type, ref, mime, size, ttlSeconds}` — `ref` là URL có hạn của Cell, **không** khoá E2EE |
| `history.backfill` | — | `true` ⇒ Cake ghi sổ nhưng **không** bắn tự động / thông báo |

**Cấm** trong thân: `contactId`, `tenantId`, `siteId`, cookie, token, khoá.

## 3. Trả lời

```json
{ "ok": true, "data": { "status": "accepted", "touchId": "88123", "contactId": "01JD…" }, "meta": { "requestId": "r_…" } }
```

`status`: `accepted` · `unchanged` (cùng `docKey` + `version`) · lỗi 409 `CONFLICT` reason `CAKE_TOUCH_VERSION_STALE` (version nhỏ hơn) · 400 `VALIDATION_ERROR` · 401 chữ ký sai / lệch giờ > 300 s · 503 `SITE_UPGRADING` (Hub giữ hàng đợi và thử lại). Hub coi 2xx là đã giao; 409 / 400 là cuối, vào dead-letter của Hub.

## 4. Bảo đảm

Ít nhất một lần từ Hub; Cake idempotent theo `(source, docKey, version)`; thứ tự **không** bảo đảm giữa các thread, Cake sắp theo `occurredAt`.

## 5. Bổ sung 0.3 (chỉ thêm)

<!-- [2027-01-01 10:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-201 -->
Cake nhận trước, máy kết nối mới phát sau: trường lạ ở Cake cũ là 400 và máy kết nối bỏ tin.

| Trường | Luật |
|---|---|
| `content.type` | thêm `video`, `audio` |
| `content.attachments[].ref` | URL `https` còn hạn, hoặc URL cùng nguồn với máy kết nối của đơn vị (Cake tải kèm khoá nối). Cake tải tệp về kho của mình; không hiển thị URL này |
| `type: account.status` + `account` | `{status, reason?, capabilities?, observedAt}`. `status`: `connected · connecting · auth_required · checkpoint · degraded · disconnected`. Báo có `observedAt` cũ hơn bản đã áp bị bỏ qua. `capabilities`: `{operations: {"message.send": {limits: {attachments: ["image","file"], maxBytes, maxCount}}}}` |
| `type: command.updated` | `hints.commandKey` + `result: {status: done · failed · unknown, errorCode?}`; không cần `sender`; không phải lượt chạm |
| `thread.referral` | `{source, adId?, postId?}` |
| `delivery.status` | `failed` = chắc chắn chưa gửi; không rõ (hết giờ, đứt giữa chừng) = `unknown`, không bao giờ `sent` |

## Changelog

- 0.3.0-draft (2027-01-01): video / audio, `account`, `command.updated`, `thread.referral` (S020-201).

- 0.1.0-draft (2026-11-24): bản đầu.
