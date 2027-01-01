// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 10:25 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-312…317: chữ của việc làm chung hộp thư (giao, đang soạn, tin mẫu, điện thoại, bảng lệnh).
export const team = {
  assign: {
    nobody: 'Chưa ai giữ', keeper: (name: string) => `Giữ: ${name}`, unknown: (id: string) => `nhân viên #${id}`,
    title: 'Giao hội thoại', sub: 'Chỉ hiện người đang làm việc và thấy được tài khoản kênh này.', me: '(tôi)', release: 'Trả về hàng chung',
    empty: 'Chưa có ai thấy được tài khoản kênh này', emptyDesc: 'Giao tài khoản kênh cho nhân viên ở Cài đặt › Nhân viên.',
  },
  typing: (names: string) => `${names} đang soạn trả lời…`,
  template: {
    missing: (names: string) => `Chưa gửi được: còn thiếu ${names}. Thay chữ trong ngoặc nhọn rồi gửi.`,
    menu: 'Tin mẫu', hint: '↑↓ chọn · Enter chèn · Esc đóng', missingShort: 'thiếu dữ liệu',
  },
  back: 'Quay lại danh sách',
  backToChat: 'Quay lại hội thoại',
  palette: {
    title: 'Bảng lệnh', search: 'Tìm khách hoặc lệnh…', empty: 'Không có lệnh hay khách khớp', hint: 'Ctrl+K mở · ↑↓ chọn · Enter chạy · Esc đóng',
    compose: 'Soạn trả lời', assign: 'Giao hội thoại', quick: 'Tin nhắn nhanh', price: 'Gửi giá', order: 'Lên đơn', open360: 'Mở Contact 360', info: 'Thông tin hội thoại',
    all: 'Xem: Tất cả', mine: 'Xem: Của tôi', unread: 'Xem: Chưa đọc', unanswered: 'Xem: Chờ trả lời',
    customer: (name: string) => `Mở hội thoại: ${name}`,
  },
} as const;
