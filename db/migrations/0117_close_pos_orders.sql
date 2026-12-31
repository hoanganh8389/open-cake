-- [2027-01-01 02:32 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401: chuẩn bị gỡ đường Open POS. Không xoá bảng, không xoá cột, không đổi `status` cũ (lịch sử).
--   1) Chi nhánh đang có hiệu lực (pos_links được ưu tiên hơn tenant_links) chép sang tenant_links; giá trị bị thay được giữ ở cột riêng để tra.
--   2) Yêu cầu đã rời trạng thái nháp được đóng (legacy_closed_at) và chép pos_ref / order_ref / send_state / lỗi cuối vào một dòng lịch sử cake.legacy-closed.
--      Yêu cầu 'pending' đóng lại nhưng CHƯA BIẾT cửa hàng đã nhận hay chưa — người vận hành phải hỏi cửa hàng (Cài đặt › Yêu cầu cũ cần kiểm).
--   Nháp chưa gửi giữ nguyên, vẫn sửa / huỷ được. Migration chạy bằng chủ bảng: tạm bỏ FORCE để thấy mọi đơn vị, bật lại ở cuối (cùng giao dịch). Chạy lại an toàn.
ALTER TABLE tenant_links         NO FORCE ROW LEVEL SECURITY;
ALTER TABLE pos_links            NO FORCE ROW LEVEL SECURITY;
ALTER TABLE order_requests       NO FORCE ROW LEVEL SECURITY;
ALTER TABLE order_request_events NO FORCE ROW LEVEL SECURITY;

ALTER TABLE tenant_links ADD COLUMN IF NOT EXISTS branch_code_before_pos_removal text;
UPDATE tenant_links t SET branch_code_before_pos_removal = t.branch_code, branch_code = p.branch_code
  FROM pos_links p WHERE p.tenant_id = t.tenant_id AND t.branch_code IS DISTINCT FROM p.branch_code;

ALTER TABLE order_requests ADD COLUMN IF NOT EXISTS legacy_closed_at timestamptz;
INSERT INTO order_request_events (tenant_id, event_id, order_request_id, type, data, at)
SELECT tenant_id, 'local:legacy-closed:' || order_request_id, order_request_id, 'cake.legacy-closed',
       jsonb_build_object('status', status, 'sendState', send_state, 'posRef', pos_ref, 'orderRef', order_ref, 'lastError', last_error), now()
  FROM order_requests WHERE status <> 'draft' OR pos_ref IS NOT NULL OR last_error IS NOT NULL
ON CONFLICT (tenant_id, event_id) DO NOTHING;
UPDATE order_requests SET legacy_closed_at = now() WHERE status <> 'draft' AND legacy_closed_at IS NULL;

ALTER TABLE tenant_links         FORCE ROW LEVEL SECURITY;
ALTER TABLE pos_links            FORCE ROW LEVEL SECURITY;
ALTER TABLE order_requests       FORCE ROW LEVEL SECURITY;
ALTER TABLE order_request_events FORCE ROW LEVEL SECURITY;
