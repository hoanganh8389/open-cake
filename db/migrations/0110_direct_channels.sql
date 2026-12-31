-- [2027-01-01 02:04 AM Johnny Chu - Chu Hoàng Anh] CAKE-DIRECT — bỏ đường BizCity Hub (ADR-0005): Open CRM chỉ còn nối TRỰC TIẾP Zalo / Facebook qua máy kết nối của chính đơn vị.
--   Không xoá khách, hội thoại, tin, sổ chạm khách. Số từng nối qua Hub ⇒ 'disconnected' (phiên nằm ở Hub, không mang về được): đăng nhập lại ĐÚNG số đó ⇒ khớp lại theo
--   external_account_id, lịch sử giữ nguyên. Cột mode giữ lại (chỉ còn 'self') để bản cũ còn đọc được bảng.
--   Migration chạy bằng chủ bảng: tạm bỏ FORCE để thấy mọi đơn vị, bật lại ở cuối (cùng giao dịch).
ALTER TABLE channel_links    NO FORCE ROW LEVEL SECURITY;
ALTER TABLE channel_accounts NO FORCE ROW LEVEL SECURITY;

UPDATE channel_accounts a SET status = 'disconnected'
 WHERE a.status <> 'disconnected'
   AND (a.channel NOT IN ('zalo_personal', 'facebook_personal')
        OR NOT EXISTS (SELECT 1 FROM channel_links l WHERE l.tenant_id = a.tenant_id AND l.mode = 'self'));

-- Dòng hub chưa từng có khoá máy kết nối chỉ ghi lựa chọn cũ; có khoá thì giữ khoá và quay về máy kết nối.
DELETE FROM channel_links WHERE mode = 'hub' AND (connector_url IS NULL OR key_sealed IS NULL OR secret_sealed IS NULL);
UPDATE channel_links SET mode = 'self', last_ok_at = NULL, last_error = NULL WHERE mode = 'hub';

ALTER TABLE channel_links DROP CONSTRAINT channel_links_mode_check;
ALTER TABLE channel_links ALTER COLUMN mode SET DEFAULT 'self';
ALTER TABLE channel_links ADD CONSTRAINT channel_links_mode_check CHECK (mode = 'self');
COMMENT ON TABLE channel_links IS 'Máy kết nối kênh của đơn vị (nối trực tiếp Zalo / Facebook). Khoá / bí mật lưu mã hoá; không bao giờ trả lại nguyên văn sau lần sinh.';

ALTER TABLE channel_links    FORCE ROW LEVEL SECURITY;
ALTER TABLE channel_accounts FORCE ROW LEVEL SECURITY;
