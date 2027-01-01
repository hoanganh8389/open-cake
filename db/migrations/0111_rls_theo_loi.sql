-- [2027-01-01 02:40 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-104: trả bizcity_tenant_visible về đúng thân hàm của lõi.
-- =============================================================================
-- 0101 (đã phát hành, không sửa) định nghĩa lại hàm RLS theo kiểu cũ: thiếu đơn vị thì thấy hết. Migration chạy theo tên tệp, nên ở bản cài MỚI
-- trên lõi ≥ 0.9.18 tệp 0101 chạy SAU 0039 / 0042 của lõi và mở lại RLS. Tệp này đặt lại thân hàm của tệp lõi mới nhất ĐÃ ÁP:
--   * có 0042 ⇒ thân hàm 0042 (mở phạm vi hệ thống chỉ cho thành viên vai hệ thống);
--   * có 0039 ⇒ thân hàm 0039 (đóng khi thiếu đơn vị);
--   * lõi cũ hơn (0.9.7) ⇒ không làm gì: hàm vẫn như lõi viết; nâng lõi sau này thì 0039 / 0042 tự áp.
-- Lõi ra thân hàm mới sau 0042 ⇒ phải thêm migration mới (apps/api/test/rls-0101.pg.test.ts báo đỏ).
-- =============================================================================
DO $khoi$
BEGIN
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE name = '0042_platform_vai_pham_vi_he_thong.sql') THEN
    EXECUTE $ham$
      CREATE OR REPLACE FUNCTION public.bizcity_tenant_visible(row_tenant bigint) RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $function$
        SELECT CASE WHEN COALESCE(current_setting('bizcity.tenant_scope', true) = 'all', false) AND to_regrole(public.bizcity_system_role()) IS NOT NULL
                    THEN pg_has_role(current_user, public.bizcity_system_role(), 'MEMBER') ELSE false END
            OR row_tenant IS NULL
            OR COALESCE(NULLIF(current_setting('bizcity.tenant_id', true), '')::bigint = row_tenant, false)
      $function$
    $ham$;
  ELSIF EXISTS (SELECT 1 FROM schema_migrations WHERE name = '0039_platform_dong_khi_thieu_don_vi.sql') THEN
    EXECUTE $ham$
      CREATE OR REPLACE FUNCTION public.bizcity_tenant_visible(row_tenant bigint) RETURNS boolean LANGUAGE sql STABLE PARALLEL SAFE AS $function$
        SELECT COALESCE(current_setting('bizcity.tenant_scope', true) = 'all', false)
            OR row_tenant IS NULL
            OR COALESCE(NULLIF(current_setting('bizcity.tenant_id', true), '')::bigint = row_tenant, false)
      $function$
    $ham$;
  END IF;
END $khoi$;
