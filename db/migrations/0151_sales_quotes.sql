-- [2027-01-01 10:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-417/418: báo giá (cake.quote). Không gửi Kế toán; đồng ý thì thành đơn nháp giữ giá đã báo.
CREATE TABLE sales_quotes (
  tenant_id        bigint        NOT NULL,
  quote_id         text          NOT NULL CHECK (quote_id ~ '^[0-9A-HJKMNP-TV-Z]{26}$'),
  contact_id       text          NOT NULL,
  conversation_id  text,
  status           text          NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','accepted')),  -- 'expired' tính từ valid_until, không lưu
  valid_until      date          NOT NULL,
  rev              int           NOT NULL DEFAULT 1,
  lines            jsonb         NOT NULL,
  total            numeric(18,2) NOT NULL,
  note             text          NOT NULL DEFAULT '',
  order_id         text,
  created_by       text          NOT NULL,
  created_at       timestamptz   NOT NULL DEFAULT now(),
  updated_at       timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, quote_id)
);
CREATE INDEX sales_quotes_contact ON sales_quotes (tenant_id, contact_id, created_at DESC);
ALTER TABLE sales_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_quotes FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sales_quotes USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
COMMENT ON TABLE sales_quotes IS 'Báo giá của CRM (cake.quote:<id>): dòng chụp giá lúc báo.';
