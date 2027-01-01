# Rà soát 2027-01-01 — hồi cứu tri thức của PR #75

<!-- [2027-01-01 05:43 PM Johnny Chu - Chu Hoàng Anh] OSFL-B — bảng hồi cứu PR #75 (commit gộp 9bdd6d3, 65 commit, 250 tệp) -->

**Kết luận:** ĐẠT có điều kiện. Một sợi mới, một sợi nâng bản. Sáu nhóm còn là ứng viên: bản nháp của chúng đang ở nhánh khác, chưa lên main, nên không viết bản thứ hai ở đây. Mọi sợi là hồi cứu: viết sau mã, chưa ai nghiệm thu.

**Đã chạy** (01/01/2027, mã trùng nội dung với commit gộp, không có PostgreSQL): 7 tệp test, 58 ca đạt, 3 ca bỏ qua. Ca bỏ qua không tính là đạt.

**Số liệu của PR không dùng làm bằng chứng:**

- "357/357" trong mô tả PR không có biên nhận trong repo. Trạng thái: báo cáo, chưa kiểm lại.
- `docs/scoreboard/care-evidence.json` ghi trước khi PR gộp. Bốn trong tám tệp test đã đổi nội dung sau lần ghi (`diagnose.http`, `files.http`, `restore.pg`, `care-scoreboard`), nên kết quả của bốn tệp đó đã cũ.
- Không có biên nhận nào về việc thử với tài khoản Zalo hay Facebook thật. Một chú thích trong `packages/care-kernel/test/scenarios.ts` nói lỗi 2 dưới đây gặp trên Zalo thật, không kèm chứng cứ. Mọi ca tự động về kênh chạy với máy kết nối giả.

## Bảng hồi cứu

| Nhóm | Nguồn | Trùng hoặc gần với | Quyết định | Trạng thái | Bằng chứng | Người duyệt |
|---|---|---|---|---|---|---|
| Trục khách: nhận ra, ghép, tách khách | `packages/care-kernel/src/merge.ts#mergeContacts`, `facts.ts#confirmIdentity`, `locks.ts#lockPeople` | Kiot `retail.customer` khác luật (một số máy là một khách tại quầy) | CREATE, chờ | Ứng viên: đã có bản nháp ở nhánh khác chưa lên main; không viết bản thứ hai | `kernel.test.ts` 35 ca đạt trên bộ nhớ; `care-lock.pg.test.ts` chưa chạy | chưa có |
| Cùng chăm một khách: ghi chú, giao việc, trả lời trùng, nháp theo khách | `apps/api/src/care/notes.ts`, `team.ts#assertNoNewerReply`, `apps/web/src/app/drafts.ts#createDraftStore` | không có | CREATE, chờ | Ứng viên: như trên | `drafts.test.ts` 2 ca đạt; `team.http.test.ts` chưa chạy | chưa có |
| Gửi và nhận tin qua kênh: không trùng, không mất, nói thật kết quả | `packages/care-kernel/src/send.ts#requestSend`, `apps/api/src/care/send.ts#dispatch` | lõi `trust.effect-uniqueness`, `trust.idempotency` | CREATE (Trust), chờ | Ứng viên: như trên | ca tiếng dội và phát lại đạt trên bộ nhớ; `send.http.test.ts` chưa chạy lại | chưa có |
| Cách ly đơn vị, RLS đóng khi thiếu đơn vị | `db/migrations/0111_rls_theo_loi.sql`, `apps/api/src/moi-don-vi.ts`, `apps/api/src/with-tenant.ts` | lõi `trust.tenant-isolation` | CREATE (Trust, dẫn xuất), chờ | Ứng viên: như trên. Nên thêm luật "vòng nền và sao lưu đi từng đơn vị" khi sợi đó lên main | `rls-0101.pg`, `loops-rls.http`, `tenant-sweep.http`: cần PostgreSQL, chưa chạy | chưa có |
| Quyền gọi action | `apps/api/test/tenant-sweep.http.test.ts` | `trust.action-authorization@0.1.0` | EVOLVE | `trust.action-authorization@0.2.0`, thêm R05 | chưa chạy trên lõi 0.9.18 | chưa có |
| Bán hàng: đơn, báo giá, thu, trả | `apps/api/src/sales/`, `packages/contracts/src/cake/order-state.ts`, `sales-rules.ts` | `open-ketoan:sales.pos-line-money`, Kiot `retail.sale-return`: gần phần tiền, khác ý định | CREATE, chờ | Ứng viên: đã có bản nháp ở nhánh khác. Nên bổ sung hai điều: lần ghi mang bản đã cũ thì bị từ chối; làm tròn tiền trả hàng khác Kế toán | 7 ca luật và kịch bản trên bộ giả lập đạt; kịch bản trên máy chủ bỏ qua | chưa có |
| Tệp và ảnh trong hội thoại | `apps/api/src/care/file-access.ts`, `storage/remote-fetch.ts` | `trust.action-authorization`: khác, vì quyền action không đủ để mở tệp | CREATE (Trust) | `trust.chat-file-access@0.1.0` | 2 ca đạt, 1 ca bỏ qua | chưa có |
| Sao lưu và khôi phục | `apps/api/src/cli/`, `docs/ops/SAO-LUU-KHOI-PHUC.md` | lõi `trust.restore-integrity` | CREATE (Trust, dẫn xuất), chờ | Ứng viên: đã có bản nháp ở nhánh khác | `backup-set.test.ts` 6 ca đạt; `restore.pg` bỏ qua | chưa có |
| Nối Kế toán: nộp chứng từ | chỉ có dấu "chưa cấu hình" | Kế toán giữ thẩm quyền | NO-OP | Chưa có luật chạy được trong PR này; canon sửa ở S020-430 | không có | chưa có |
| Gỡ đường Open POS cũ (D020-5) | `db/migrations/0117_close_pos_orders.sql` | không có | NO-OP | Quyết định dừng một đường, không sinh luật dùng lại; đã ghi ở phase 020 | không có | chưa có |

## Ứng viên sổ lỗi

Chưa cấp mã. "Gần với" là dòng trong `docs/LOI-DA-GAP.md` của open-backend. Cột đỏ trước ghi UNKNOWN khi commit không nói đã thấy test đỏ trước khi sửa.

| # | Triệu chứng | Nguyên nhân | Sửa ở | Test giữ | Đỏ trước khi sửa | Gần với |
|---|---|---|---|---|---|---|
| 1 | Đổi hội thoại mà chữ đang gõ, giỏ và đơn nháp vẫn ở lại, có thể gửi cho nhầm khách | Trạng thái màn giữ chung, không theo khách và hội thoại; máy chủ cho đổi khách của đơn đã có | 3c8ad59 | `tests/ui/doi-khach.mjs`; "S020-427 máy chủ từ chối đổi khách của yêu cầu đã có"; `drafts.test.ts`. **Thiếu:** ca cho `cake.order.save` | có: 4 phép đỏ, theo lời commit | không có |
| 2 | Một tin gửi hiện thành hai khi tiếng dội của kênh về trước báo giao | Ghép tiếng dội chỉ dựa vào mã tin của kênh, mã này lúc đó chưa có | d5ac378 | ca "tiếng dội của kênh tới trước báo giao ⇒ gộp làm một" trong `packages/care-kernel/test/scenarios.ts` | UNKNOWN | không có |
| 3 | Tin đến bị bỏ khi tài khoản kênh chưa ghi xong | Trả mã lỗi mà bên gửi hiểu là bỏ hẳn, không thử lại | 860866a | `apps/api/test/ingress-unregistered.http.test.ts` | UNKNOWN | không có |
| 4 | Ảnh và tệp khách gửi biến mất | Đường nhận chỉ giữ phần chữ | 6183af0, migration 0130 và 0131 | `packages/care-kernel/test/touch-03.test.ts`, `attachment-fetch.http.test.ts` | UNKNOWN | không có |
| 5 | Hàm RLS của lõi bị migration của app định nghĩa lại theo kiểu mở | 0101 chép lại hàm của lõi | 982367a, migration 0111 | `apps/api/test/rls-0101.pg.test.ts` | UNKNOWN | L-263 |
| 6 | Sau khi RLS đóng, đăng nhập, nhận tin, vòng gửi lại, tải tệp và sao lưu đọc ra 0 dòng mà không báo lỗi | Đọc trước khi gắn đơn vị | f74ba34, 7a10963, a6b2385, c7cf853 | `auth-rls.http`, `bind-rls.http`, `loops-rls.http`, `restore.pg` | UNKNOWN | L-263, L-333 |
| 7 | Ghép hai khách theo bằng chứng do người gọi tự khai | Máy chủ tin dữ liệu gửi lên, không đối chiếu sự việc trùng đã ghi | 95781b7 | ca "khai số điện thoại / email / MST mà không có sự việc trùng ⇒ CAKE_MERGE_PROOF_UNVERIFIED, không đổi gì" | UNKNOWN | không có |
| 8 | Ghi sổ đồng thời có thể lệch phiên bản và trạng thái khách | Thiếu thứ tự khoá chung | 1dad7ba | `apps/api/test/care-lock.pg.test.ts` | UNKNOWN | không có |
| 9 | Bản cài thật hiện mã QR giả lập | Bản web mặc định chạy bộ giả lập | c097e7a | **Thiếu test** | UNKNOWN | không có |
| 10 | Dựng ảnh web lỗi vì thiếu thư mục test và git | Test trong bước dựng giả định có cả repo | dcd99f3 | chính bước dựng ảnh | UNKNOWN | không có |

Bài học chung đề xuất (giả thuyết, chờ duyệt): siết một lớp bảo vệ dữ liệu thì tìm mọi chỗ đọc ngoài ngữ cảnh đơn vị, vì hỏng theo kiểu "0 dòng" không làm test hay nhật ký đỏ.

## Việc còn lại

| # | Phát hiện | Luật | Ở đâu | Mức | Giao cho | Trạng thái |
|---|---|---|---|---|---|---|
| 1 | Chưa có ca âm cho việc đổi khách của đơn bán | đơn bán: khách cố định từ lúc tạo | `apps/api/src/sales/draft.ts` | cảnh báo | chưa giao | mở |
| 2 | Chưa có ca "khôi phục không ghi đè phiên kênh đang dùng" | khôi phục không ghi đè | `apps/api/src/cli/backup.ts` | gợi ý | chưa giao | mở |
| 3 | Phiếu bằng chứng của bốn tệp test đã cũ | chuẩn bằng chứng | `docs/scoreboard/care-evidence.json` | cảnh báo | chưa giao | mở |
| 4 | Làm tròn tiền trả hàng khác Kế toán | `open-ketoan:sales.pos-line-money` | `packages/contracts/src/cake/sales-rules.ts` | cảnh báo | chủ quyết | mở |
| 5 | CHECKLIST của phase 020 chưa tick việc đã gộp | phase 020 | `docs/phases/PHASE-020-CARE-COMMERCE-DOC-LAP-LIEN-THONG/CHECKLIST.md` | gợi ý | chưa giao | mở |
