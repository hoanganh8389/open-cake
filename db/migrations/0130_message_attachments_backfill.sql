-- [2027-01-01 10:41 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-202: tin đến trước bản này không được ghi tệp vào messages.attachments, dù thân sự việc vẫn còn.
--   Dựng lại từ bản sự việc mới nhất CÓ tệp (bản hiện hành hoặc bản đã lưu). Không đụng tin đã thu hồi, tin đã có tệp. Chạy lại an toàn.
--   Migration chạy bằng chủ bảng: tạm bỏ FORCE để thấy mọi đơn vị, bật lại ở cuối (cùng giao dịch).
ALTER TABLE messages             NO FORCE ROW LEVEL SECURITY;
ALTER TABLE touch_ledger         NO FORCE ROW LEVEL SECURITY;
ALTER TABLE touch_events         NO FORCE ROW LEVEL SECURITY;
ALTER TABLE touch_event_versions NO FORCE ROW LEVEL SECURITY;

WITH bodies AS (
  SELECT tenant_id, event_id, version, payload FROM touch_events
  UNION ALL
  SELECT tenant_id, event_id, version, payload FROM touch_event_versions
), latest AS (
  SELECT DISTINCT ON (tenant_id, event_id) tenant_id, event_id, payload
    FROM bodies
   WHERE jsonb_typeof(payload #> '{content,attachments}') = 'array' AND jsonb_array_length(payload #> '{content,attachments}') > 0
   ORDER BY tenant_id, event_id, version DESC
)
UPDATE messages m
   SET attachments = (SELECT jsonb_agg(a - 'ttlSeconds') FROM jsonb_array_elements(l2.payload #> '{content,attachments}') AS a)
  FROM touch_ledger l, latest l2
 WHERE l.tenant_id = m.tenant_id AND l.touch_id = m.touch_id AND l2.tenant_id = l.tenant_id AND l2.event_id = l.event_id
   AND m.revoked_at IS NULL AND m.attachments = '[]'::jsonb;

ALTER TABLE messages             FORCE ROW LEVEL SECURITY;
ALTER TABLE touch_ledger         FORCE ROW LEVEL SECURITY;
ALTER TABLE touch_events         FORCE ROW LEVEL SECURITY;
ALTER TABLE touch_event_versions FORCE ROW LEVEL SECURITY;
