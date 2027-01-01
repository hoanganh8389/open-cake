// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2026-11-24 03:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-002 — S002-2: mã lỗi chung theo bizcity_errors@1 (chỉ phần không thuộc kế toán)
//   + lý do riêng của cake (details.reason tiền tố CAKE_). Mã kế toán (POSTING_FAILED, PERIOD_LOCKED…) không có ở đây.
import { z } from 'zod';

/** Mã lỗi ổn định — phía gọi xử lý theo mã, không theo câu chữ. Kèm mã HTTP. */
export const ERROR_CATALOG = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  MODULE_DISABLED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  IDEMPOTENCY_CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  CAPABILITY_MISSING: 501,
  NOT_READY: 503,
  GATEWAY_UNAVAILABLE: 503,
  SITE_UPGRADING: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_CATALOG;
export const ErrorCodeSchema = z.enum(Object.keys(ERROR_CATALOG) as [ErrorCode, ...ErrorCode[]]);

/**
 * Lý do riêng của open-cake (details.reason). Mỗi lý do: mã chung đi kèm + câu tiếng Việt + gợi ý.
 * Thêm lý do = thêm một dòng ở đây (một chỗ, R-REUSE-5); finding CAKE-* dùng chung bảng này.
 */
export const CAKE_REASONS = {
  CAKE_WINDOW_CLOSED: { code: 'CONFLICT', message: 'Đã quá 24 giờ kể từ tin cuối của khách trên Fanpage.', hint: 'Chờ khách nhắn lại, hoặc gửi bằng thẻ tin nhắn được phép.' },
  CAKE_SEND_CAP_REACHED: { code: 'RATE_LIMITED', message: 'Tài khoản kênh đã chạm trần gửi trong giờ.', hint: 'Chờ sang giờ kế tiếp hoặc nâng trần ở Cài đặt › Trần gửi.' },
  CAKE_SEND_CAP_MISSING: { code: 'CONFLICT', message: 'Chưa đặt trần gửi cho tài khoản kênh này.', hint: 'Đặt trần ở Cài đặt › Trần gửi trước khi gửi.' },
  CAKE_CHANNEL_NOT_CONNECTED: { code: 'CONFLICT', message: 'Tài khoản kênh chưa kết nối.', hint: 'Mở Kênh và kết nối lại tài khoản.' },
  // [2027-01-01 10:21 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312 / S020-314 / S020-315.
  CAKE_ASSIGNEE_INACTIVE: { code: 'CONFLICT', message: 'Người này đã ngưng làm việc, không nhận được hội thoại.', hint: 'Chọn người đang hoạt động.' },
  CAKE_ASSIGNEE_NO_ACCESS: { code: 'CONFLICT', message: 'Người này không thấy được tài khoản kênh của hội thoại.', hint: 'Giao tài khoản kênh cho họ ở Cài đặt › Nhân viên, hoặc chọn người khác.' },
  CAKE_REPLY_COLLISION: { code: 'CONFLICT', message: 'Đã có người khác trả lời khách này trong lúc bạn soạn.', hint: 'Đọc tin vừa hiện, sửa lại nếu cần rồi bấm Gửi. Chữ đang soạn vẫn còn.' },
  CAKE_TEMPLATE_MISSING: { code: 'VALIDATION_ERROR', message: 'Tin mẫu còn chỗ chưa điền.', hint: 'Thay chữ trong ngoặc nhọn rồi gửi.' },
  CAKE_IDENTITY_CONFLICT: { code: 'CONFLICT', message: 'Danh tính này đang thuộc một khách khác.', hint: 'Dùng Ghép nếu chắc là cùng một người.' },
  CAKE_MERGE_NO_PROOF: { code: 'VALIDATION_ERROR', message: 'Ghép hai khách cần bằng chứng (số điện thoại, email, mã số thuế hoặc người xác nhận).', hint: 'Không ghép chỉ vì trùng tên.' },
  // [2027-01-01 02:45 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-005: khai số / email / MST mà hệ thống không thấy trùng.
  CAKE_PHONE_INVALID: { code: 'VALIDATION_ERROR', message: 'Số điện thoại không đúng dạng.', hint: 'Nhập số Việt Nam dạng 0xxxxxxxxx; số nước ngoài ghi vào ghi chú.' }, // [2027-01-01 10:22 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-006
  CAKE_MERGE_PROOF_UNVERIFIED: { code: 'VALIDATION_ERROR', message: 'Hệ thống không thấy hai khách này trùng theo bằng chứng đã chọn.', hint: 'Chọn “Tôi xác nhận” nếu chắc là cùng một người.' },
  CAKE_MERGE_SELF: { code: 'VALIDATION_ERROR', message: 'Không ghép một khách với chính nó.', hint: 'Chọn khách khác.' },
  // [2027-01-01 02:38 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-001: ai được ghi lên trục contact_id.
  CAKE_SOURCE_INVALID: { code: 'VALIDATION_ERROR', message: 'Nguồn ghi sai khuôn.', hint: 'Dùng user:<mã>, apikey:<mã>, auto:<quy trình>@<phiên bản>…' },
  CAKE_SOURCE_NOT_ALLOWED: { code: 'FORBIDDEN', message: 'Nguồn này không được làm việc đó.', hint: 'Nhờ người có quyền thao tác trên màn hình.' },
  CAKE_UNMERGE_EXPIRED: { code: 'CONFLICT', message: 'Đã quá hạn tách lại.', hint: 'Liên hệ quản trị nếu cần sửa.' },
  CAKE_TOUCH_VERSION_STALE: { code: 'CONFLICT', message: 'Sự việc này đã có phiên bản mới hơn.', hint: 'Không cần gửi lại.' },
  CAKE_SIGNATURE_INVALID: { code: 'UNAUTHORIZED', message: 'Chữ ký máy kết nối không hợp lệ hoặc lệch giờ.', hint: 'Kiểm đồng hồ máy chủ và khoá ký.' },
  CAKE_META_KEY_UNKNOWN: { code: 'VALIDATION_ERROR', message: 'Khoá dữ liệu phụ chưa đăng ký.', hint: 'Thêm khoá vào registry trước khi ghi.' },
  CAKE_CATALOG_READONLY: { code: 'CONFLICT', message: 'Danh mục đang lấy từ Kế Toán: cột này chỉ sửa ở Kế Toán.', hint: 'Sửa ở Open Kế Toán, hoặc chuyển nguồn danh mục về "local" ở Cài đặt.' },
  CAKE_SKU_TAKEN: { code: 'CONFLICT', message: 'Mã hàng đã có (kể cả hàng đã xoá).', hint: 'Chọn mã khác (H-2).' },
  CAKE_ITEM_NAME_TAKEN: { code: 'CONFLICT', message: 'Tên hàng đã có.', hint: 'Tên hàng phải duy nhất, không phân biệt hoa thường (H-7).' },
  // [2026-11-24 07:55 PM Johnny Chu - Chu Hoàng Anh] PHASE-016 — action có hợp đồng nhưng máy chủ chưa làm (giao diện đang dùng bộ giả lập cho màn này).
  CAKE_NOT_ON_SERVER: { code: 'CAPABILITY_MISSING', message: 'Máy chủ chưa có chức năng này.', hint: 'Màn này đang chạy bằng bộ giả lập; chức năng sẽ có ở phase kế tiếp.' },
  // [2026-11-25 06:45 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 — luồng đơn xuyên app (bizcity_order_flow@1).
  CAKE_ORDER_LOCKED: { code: 'CONFLICT', message: 'Yêu cầu đặt hàng không còn là nháp nên không sửa / huỷ được.', hint: 'Lập yêu cầu mới nếu cần đổi.' },
  // [2027-01-01 02:31 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-427: đơn đã có không đổi được khách.
  CAKE_ORDER_CONTACT_FIXED: { code: 'CONFLICT', message: 'Đơn này thuộc khách khác, không đổi được khách của đơn đã có.', hint: 'Mở đúng hội thoại của khách đó, hoặc lập đơn mới.' },
  CAKE_ITEM_NO_PRICE: { code: 'VALIDATION_ERROR', message: 'Mặt hàng chưa có giá bán của công ty.', hint: 'Đặt giá ở Hàng hoá (hoặc ở Kế Toán) rồi thêm lại.' },
  CAKE_KETOAN_REQUIRED: { code: 'CONFLICT', message: 'Tạo khách công nợ cần nối Kế Toán trước.', hint: 'Đổi Nguồn danh mục sang "Lấy từ Open Kế Toán".' },
  CAKE_PARTNER_FAILED: { code: 'CONFLICT', message: 'Kế Toán chưa nhận được khách công nợ.', hint: 'Kiểm tra kết nối Kế Toán (địa chỉ, khoá có quyền ghi danh mục) rồi bấm Tạo lại — gửi lại không tạo trùng.' },
  // [2027-01-01 10:28 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-413…418: đơn bán của CRM.
  CAKE_ORDER_STALE: { code: 'CONFLICT', message: 'Đơn vừa được người khác sửa.', hint: 'Mở lại đơn để xem bản mới rồi làm tiếp.' },
  CAKE_ORDER_TRANSITION: { code: 'CONFLICT', message: 'Đơn đang ở bước này thì không làm được việc đó.', hint: 'Xem lại trạng thái đơn.' },
  CAKE_ORDER_INCOMPLETE: { code: 'VALIDATION_ERROR', message: 'Chưa chốt được: đơn còn thiếu thông tin giao hàng.', hint: 'Điền người nhận, số điện thoại, địa chỉ giao rồi bấm lại.' },
  CAKE_ORDER_DRAFT_EXISTS: { code: 'CONFLICT', message: 'Hội thoại này đang có một đơn nháp.', hint: 'Mở đơn nháp đó để sửa, hoặc huỷ nó trước.' },
  CAKE_ORDER_OVERPAID: { code: 'VALIDATION_ERROR', message: 'Số thu lớn hơn số còn thiếu.', hint: 'Sửa số tiền.' },
  CAKE_ORDER_HAS_MONEY: { code: 'CONFLICT', message: 'Đơn đã thu tiền: cần chọn hoàn tiền hay giữ làm số dư của khách.', hint: 'Chọn cách hoàn tiền rồi bấm lại.' },
  CAKE_RETURN_TOO_MANY: { code: 'VALIDATION_ERROR', message: 'Số trả lớn hơn số còn trả được.', hint: 'Sửa số lượng trả.' },
  CAKE_REFUND_TOO_MUCH: { code: 'VALIDATION_ERROR', message: 'Tiền hoàn lớn hơn số khách đã trả.', hint: 'Sửa số tiền hoàn.' },
  CAKE_QUOTE_STATE: { code: 'CONFLICT', message: 'Báo giá này không còn làm được việc đó (đã thành đơn hoặc hết hạn).', hint: 'Lập báo giá mới.' },
  CAKE_REASON_REQUIRED: { code: 'VALIDATION_ERROR', message: 'Cần ghi lý do.', hint: 'Điền lý do rồi bấm lại.' },
  CAKE_RECORD_TYPE_UNKNOWN: { code: 'VALIDATION_ERROR', message: 'Loại bản ghi chưa đăng ký.', hint: 'Thêm record_type vào registry trước khi ghi.' },
} as const satisfies Record<string, { code: ErrorCode; message: string; hint: string }>;

export type CakeReason = keyof typeof CAKE_REASONS;
