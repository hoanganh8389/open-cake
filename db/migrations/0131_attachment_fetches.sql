-- [2027-01-01 10:50 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-203: hàng chờ tải tệp của tin đến về kho của Cake (URL nguồn có hạn; hỏng thì thử lại rồi báo, không mất dấu).
CREATE TABLE attachment_fetches (
  tenant_id   bigint      NOT NULL,
  message_id  text        NOT NULL REFERENCES messages(message_id) ON DELETE CASCADE,
  idx         int         NOT NULL CHECK (idx >= 0),
  url         text        NOT NULL,
  state       text        NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'failed')),
  attempts    int         NOT NULL DEFAULT 0,
  next_at     timestamptz NOT NULL DEFAULT now(),
  last_error  text,
  PRIMARY KEY (tenant_id, message_id, idx)
);
COMMENT ON TABLE attachment_fetches IS 'Tệp của tin đến chưa tải xong. Tải xong ⇒ xoá dòng, messages.attachments giữ file:<mã>. url có thể chứa vé của kênh — không log.';
CREATE INDEX attachment_fetches_due ON attachment_fetches (next_at) WHERE state = 'pending';

ALTER TABLE messages NO FORCE ROW LEVEL SECURITY;
INSERT INTO attachment_fetches (tenant_id, message_id, idx, url)
SELECT m.tenant_id, m.message_id, a.n - 1, a.v->>'ref'
  FROM messages m CROSS JOIN LATERAL jsonb_array_elements(m.attachments) WITH ORDINALITY AS a(v, n)
 WHERE a.v->>'ref' ~* '^https?://'
ON CONFLICT DO NOTHING;
ALTER TABLE messages FORCE ROW LEVEL SECURITY;

ALTER TABLE attachment_fetches ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachment_fetches FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON attachment_fetches USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
