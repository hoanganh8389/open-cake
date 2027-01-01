-- [2027-01-01 11:26 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-209: báo trạng thái tài khoản của máy kết nối — giữ giờ quan sát để báo cũ đến sau không đè báo mới, và lý do để người vận hành đọc.
ALTER TABLE channel_accounts ADD COLUMN IF NOT EXISTS status_observed_at timestamptz;
ALTER TABLE channel_accounts ADD COLUMN IF NOT EXISTS status_reason text;
