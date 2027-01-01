-- [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006: thuộc tính của khách có hiệu lực (chỉ thêm, giữ lịch sử, giữ tin nguồn).
-- =============================================================================
-- contact_facts: "điều đang đúng về khách" (địa chỉ, ngày sinh, cỡ, nhu cầu, tên thật, người nhận hộ). Đổi giá trị = đóng dòng cũ (valid_to) + thêm dòng mới.
-- Số điện thoại / email CỦA KHÁCH không ở đây mà ở contact_identities. Ảnh chụp giá trị hiện hành vẫn nằm ở entity_meta (bộ lọc danh bạ đang đọc),
-- chỉ care-kernel ghi, cùng giao dịch. value là dữ liệu cá nhân: không bao giờ chép sang touch_events / touch_ledger (R-CAKE-PII-1).
-- =============================================================================
CREATE TABLE contact_facts (
  fact_id      bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id    bigint      NOT NULL,
  contact_id   text        NOT NULL REFERENCES contacts(contact_id),
  key          text        NOT NULL CHECK (key ~ '^cake\.contact\.[a-z][a-z0-9_.]*$'),
  value        jsonb,
  confidence   text        NOT NULL DEFAULT 'asserted' CHECK (confidence IN ('proven', 'asserted', 'guessed')),
  source       text        NOT NULL,
  source_ref   text,
  event_id     text        NOT NULL REFERENCES touch_events(event_id),
  valid_from   timestamptz NOT NULL,
  valid_to     timestamptz,
  redacted_at  timestamptz,
  CHECK (valid_to IS NULL OR valid_to >= valid_from),
  CHECK ((value IS NULL) = (redacted_at IS NOT NULL))
);
COMMENT ON TABLE contact_facts IS 'Thuộc tính có hiệu lực của khách (chỉ thêm). source_ref = message:<hội thoại>:<tin> khi lấy từ tin. value là dữ liệu cá nhân.';
CREATE UNIQUE INDEX contact_facts_live ON contact_facts (tenant_id, contact_id, key) WHERE valid_to IS NULL;
CREATE INDEX contact_facts_contact ON contact_facts (tenant_id, contact_id, valid_from);

-- Chỉ hai kiểu sửa: đóng valid_to một lần; che giá trị (value -> NULL kèm redacted_at). Không DELETE, không TRUNCATE.
CREATE OR REPLACE FUNCTION cake_contact_facts_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND (NEW.fact_id, NEW.tenant_id, NEW.contact_id, NEW.key, NEW.confidence, NEW.source, NEW.source_ref, NEW.event_id, NEW.valid_from)
         IS NOT DISTINCT FROM (OLD.fact_id, OLD.tenant_id, OLD.contact_id, OLD.key, OLD.confidence, OLD.source, OLD.source_ref, OLD.event_id, OLD.valid_from)
     AND (NEW.valid_to IS NOT DISTINCT FROM OLD.valid_to OR OLD.valid_to IS NULL)
     AND (NEW.value IS NOT DISTINCT FROM OLD.value OR (NEW.value IS NULL AND NEW.redacted_at IS NOT NULL))
  THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Thuộc tính khách chỉ được thêm, đóng hiệu lực hoặc che giá trị (%).', TG_OP USING ERRCODE = 'P0001', HINT = 'R-CAKE-LEDGER-1';
END $$;
CREATE TRIGGER contact_facts_guard BEFORE UPDATE OR DELETE ON contact_facts FOR EACH ROW EXECUTE FUNCTION cake_contact_facts_guard();
CREATE TRIGGER contact_facts_no_truncate BEFORE TRUNCATE ON contact_facts FOR EACH STATEMENT EXECUTE FUNCTION cake_contact_facts_guard();

ALTER TABLE contact_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_facts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON contact_facts USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
