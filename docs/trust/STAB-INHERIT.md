# Kế thừa bất biến lõi — STAB-INHERIT (One Silk golden case, app B)

<!-- [2026-12-17 12:25 AM Johnny Chu - Chu Hoàng Anh] STAB-INHERIT — open-cake là app thứ hai chạy độc lập bất biến SI-02 của lõi, lõi ghim -->

open-cake chạy bất biến **SI-02** của lõi trên chính các action mà app đăng ký, qua lõi ghim trong `package.json`. SI-02 phát biểu: "action không được cấp quyền bị từ chối và không có hiệu ứng". Gốc Trust Silk là `hoanganh8389/open-silk:trust.authorization`.

open-cake không chép test của lõi hay của open-ketoan: oracle và fixture (đơn vị dev `hoa-mai`, CSDL riêng qua `freshDb`) là của open-cake. Một PASS ở open-ketoan không chứng minh open-cake, nên app này chạy lượt của riêng mình.

| Phần | Ở đâu |
|---|---|
| Test kế thừa | `apps/api/test/stab-inherit-si02.test.ts` |
| Cổng của app (lõi ghim + hồi quy giả) | `tools/stab-inherit.mjs` |
| Sợi trust của app | `docs/silk/trust.action-authorization.silk.md` |

## Oracle

- **deny**: thiếu quyền khai báo thì FORBIDDEN.
- **via**: đủ quyền nhưng gọi qua trợ lý tới action không mở cho MCP thì FORBIDDEN.
- **effect**: số dòng mọi bảng không đổi.
- **control**: action đọc có quyền thì không bị chặn. Trên đơn vị dev, open-cake không có cổng thêm nào (`APP_EXTRA_GATES` rỗng).

Phạm vi: 73 action có quyền (32 action đọc, 62 action không mở cho MCP), 21 quyền.

## Chạy

```bash
TEST_DATABASE_URL=postgres://…/cake_<tên>_test node tools/stab-inherit.mjs
TEST_DATABASE_URL=postgres://…/cake_<tên>_test node tools/stab-inherit.mjs --fake-regression
```

pnpm có thể nối lõi đã cài bằng hard link vào kho dùng chung của máy. Vì vậy `--fake-regression` không ghi đè tại chỗ mà ghi tệp mới rồi rename, nên kho chung không bị đổi. Đã kiểm: tệp trong kho giữ nguyên sha256 `49c56c18…` sau lượt hồi quy giả. Chỉ dùng trên máy và CSDL thử, không chạy trên sản xuất.

## Kết quả (2026-12-17, lõi `@bizcity/platform@0.9.4`, artifact sha256 `49c56c18abdf9e47…`, cùng artifact với open-ketoan)

Test đạt ở seed 20261216, 7 và 99. Cổng PASS, và hồi quy giả bị cổng bắt. Run id trên commit sạch ghi trong PR. Bằng chứng ở mức LOCAL_REPORTED, chưa ký.

## Mức dùng lại

| Mức | Trạng thái |
|---|---|
| CR1 | tìm thấy gốc `trust.authorization` ở open-silk |
| CR2 | sợi của app khai `derived_from` gốc |
| CR3 | lượt riêng của open-cake (trong PR), độc lập với lượt của open-ketoan |
| CR4 | **BLOCKED**: cần thư viện đã ký kèm đồng ý chia sẻ (Q-SILK-3) cho gốc trust và cho sợi này, cùng review của chủ |

Đây là pilot kỹ thuật của chủ và agent, không phải bằng chứng của contributor native.
