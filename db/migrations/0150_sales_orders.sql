-- [2027-01-01 10:30 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-411…416: đơn bán của CRM (cake.order), phiếu thu (cake.receipt), phiếu trả (cake.return). Chạy một mình (S0).
--   Khác order_requests (yêu cầu gửi cửa hàng, đã thành lịch sử): đơn bán là sự thật bán của CRM. Không có tồn kho, không định khoản, không nộp Kế toán ở đợt này.
--   `version` tăng khi nội dung đã đóng băng được sửa; `rev` tăng mỗi lần ghi (chống hai người đè nhau). Tiền đã thu / còn thiếu KHÔNG lưu — tính từ phiếu.
CREATE TABLE sales_orders (
  tenant_id          bigint        NOT NULL,
  order_id           text          NOT NULL CHECK (order_id ~ '^[0-9A-HJKMNP-TV-Z]{26}$'),
  contact_id         text          NOT NULL,
  conversation_id    text,
  status             text          NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','confirmed','shipping','delivered','returned','cancelled')),
  version            int           NOT NULL DEFAULT 1 CHECK (version >= 1),
  rev                int           NOT NULL DEFAULT 1 CHECK (rev >= 1),
  branch_code        text          CHECK (branch_code IS NULL OR branch_code ~ '^[A-Z0-9_.-]{1,20}$'),
  channel_code       text          CHECK (channel_code IS NULL OR channel_code ~ '^[A-Z0-9_]{2,20}$'),
  customer           jsonb         NOT NULL,   -- { name, phone, partnerCode, verified } chụp lúc lưu
  ship_to            jsonb,
  fulfilment         text          NOT NULL CHECK (fulfilment IN ('carrier','pickup')),
  payment            text          NOT NULL CHECK (payment IN ('cod','prepaid')),
  carrier            text,
  tracking_code      text,
  ship_fee           numeric(18,2) NOT NULL DEFAULT 0 CHECK (ship_fee >= 0),
  note               text          NOT NULL DEFAULT '',
  total              numeric(18,2) NOT NULL DEFAULT 0,
  net_total          numeric(18,2) NOT NULL DEFAULT 0,
  tax_total          numeric(18,2) NOT NULL DEFAULT 0,
  fulfilled_by       text          NOT NULL DEFAULT 'cake' CHECK (fulfilled_by IN ('cake','kiot')),
  source_quote_id    text,
  source_request_id  text,
  sold_at            timestamptz,             -- ngày bàn giao = ngày bán
  created_by         text          NOT NULL,
  created_at         timestamptz   NOT NULL DEFAULT now(),
  updated_at         timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, order_id)
);
CREATE INDEX sales_orders_contact ON sales_orders (tenant_id, contact_id, created_at DESC);
CREATE INDEX sales_orders_conversation ON sales_orders (tenant_id, conversation_id, created_at DESC);
CREATE UNIQUE INDEX sales_orders_one_draft ON sales_orders (tenant_id, contact_id, COALESCE(conversation_id, '')) WHERE status = 'draft';

CREATE TABLE sales_order_lines (
  tenant_id   bigint        NOT NULL,
  order_id    text          NOT NULL,
  line_key    text          NOT NULL CHECK (line_key ~ '^[0-9A-HJKMNP-TV-Z]{26}$'),  -- máy chủ cấp, không dùng lại
  position    int           NOT NULL,
  item_id     text          NOT NULL,
  sku         text          NOT NULL,
  name        text          NOT NULL,
  unit        text          NOT NULL,
  unit_qty    numeric(18,4) NOT NULL CHECK (unit_qty > 0),
  unit_ratio  numeric(18,6) NOT NULL CHECK (unit_ratio > 0),
  qty_base    numeric(18,4) NOT NULL CHECK (qty_base > 0),
  unit_price  numeric(18,2) NOT NULL CHECK (unit_price >= 0),
  discount    numeric(18,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  gross       numeric(18,2) NOT NULL,
  tax_code    text          NOT NULL CHECK (tax_code IN ('KCT','0','5','8','10','KKKN')),
  net         numeric(18,2) NOT NULL,
  tax         numeric(18,2) NOT NULL CHECK (tax = gross - net),
  PRIMARY KEY (tenant_id, order_id, line_key),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_orders (tenant_id, order_id)
);

CREATE TABLE sales_receipts (
  tenant_id      bigint        NOT NULL,
  receipt_id     text          NOT NULL CHECK (receipt_id ~ '^[0-9A-HJKMNP-TV-Z]{26}$'),
  order_id       text          NOT NULL,
  contact_id     text          NOT NULL,
  method         text          NOT NULL CHECK (method IN ('TM','CK')),
  collected_via  text          NOT NULL CHECK (collected_via IN ('direct','carrier')),
  amount         numeric(18,2) NOT NULL CHECK (amount > 0),
  received_at    timestamptz   NOT NULL,
  business_date  date          NOT NULL,
  reference      text,
  note           text          NOT NULL DEFAULT '',
  received_by    text          NOT NULL,
  voided_at      timestamptz,
  void_reason    text,
  PRIMARY KEY (tenant_id, receipt_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_orders (tenant_id, order_id)
);
CREATE INDEX sales_receipts_order ON sales_receipts (tenant_id, order_id);

-- Lời khách báo đã chuyển khoản: chỉ là lời báo, KHÔNG phải tiền; receipt_id có khi người thật xác nhận.
CREATE TABLE sales_payment_claims (
  tenant_id    bigint        NOT NULL,
  claim_id     text          NOT NULL CHECK (claim_id ~ '^[0-9A-HJKMNP-TV-Z]{26}$'),
  order_id     text          NOT NULL,
  amount       numeric(18,2) NOT NULL CHECK (amount > 0),
  note         text          NOT NULL DEFAULT '',
  receipt_id   text,
  created_by   text          NOT NULL,
  created_at   timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, claim_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_orders (tenant_id, order_id)
);
CREATE INDEX sales_payment_claims_order ON sales_payment_claims (tenant_id, order_id);

CREATE TABLE sales_returns (
  tenant_id      bigint        NOT NULL,
  return_id      text          NOT NULL CHECK (return_id ~ '^[0-9A-HJKMNP-TV-Z]{26}$'),
  order_id       text          NOT NULL,
  contact_id     text          NOT NULL,
  cause          text          NOT NULL CHECK (cause IN ('return','delivery_failed','cancel')),
  reason         text          NOT NULL,
  refund_method  text          NOT NULL CHECK (refund_method IN ('none','TM','CK','credit')),
  refund_amount  numeric(18,2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
  business_date  date          NOT NULL,
  created_by     text          NOT NULL,
  created_at     timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, return_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES sales_orders (tenant_id, order_id)
);
CREATE INDEX sales_returns_order ON sales_returns (tenant_id, order_id);

CREATE TABLE sales_return_lines (
  tenant_id  bigint        NOT NULL,
  return_id  text          NOT NULL,
  line_key   text          NOT NULL,
  qty        numeric(18,4) NOT NULL CHECK (qty > 0),
  gross      numeric(18,2) NOT NULL,
  PRIMARY KEY (tenant_id, return_id, line_key),
  FOREIGN KEY (tenant_id, return_id) REFERENCES sales_returns (tenant_id, return_id)
);

DO $rls$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['sales_orders','sales_order_lines','sales_receipts','sales_payment_claims','sales_returns','sales_return_lines'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id))', t);
  END LOOP;
END $rls$;

COMMENT ON TABLE sales_orders IS 'Đơn bán của CRM (cake.order:<id>). Đầu phiếu phản chiếu ở business_documents; doanh số tính theo sold_at (ngày bàn giao).';
COMMENT ON TABLE sales_receipts IS 'Tiền thật đã về (cake.receipt:<id>). Bỏ phiếu ghi nhầm bằng voided_at, không xoá.';
COMMENT ON TABLE sales_returns IS 'Phiếu trả (cake.return:<id>) theo ngày nhận lại hàng; cause=cancel chỉ hoàn tiền thu trước của đơn huỷ.';
