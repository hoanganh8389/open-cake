// [2027-01-01 02:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-301: mockup màn Chăm sóc khách chờ chủ duyệt; dữ liệu ví dụ, không gọi máy chủ.
const KHACH = [
  { ten: 'Chị Mẫu An', kenh: 'Zalo · Shop ví dụ 1', cuoi: 'Ship cho chị về số 12 đường Ví Dụ nhé', cho: '12 phút', giu: 'Tôi', the: ['Khách quen'], han: 'Gọi lại 15:00' },
  { ten: 'Anh Thử Bình', kenh: 'Facebook · Trang ví dụ', cuoi: 'Còn màu xanh không em?', cho: '41 phút', giu: 'Chưa ai', the: ['Hỏi giá'], han: '' },
  { ten: 'Chị Demo Chi', kenh: 'Zalo · Shop ví dụ 2', cuoi: 'Ok em, mai chị chuyển', cho: '', giu: 'Đồng nghiệp Dung', the: [], han: 'Thu tiền hôm nay' },
];
// Đơn đi hết vòng đời: nút chính do máy chủ trả (allowed[]), màn không tự suy.
const DON = [
  { so: 'DH-VD-001', moc: 'Nháp', nut: 'Chốt đơn', menu: 'Sửa · Bỏ nháp', thu: '0 / 450.000 đ', sheet: 'order' },
  { so: 'DH-VD-002', moc: 'Đã chốt, chưa giao', nut: 'Giao hàng', menu: 'Thu tiền · Sửa · Huỷ', thu: '100.000 / 450.000 đ' },
  { so: 'DH-VD-003', moc: 'Đang giao', nut: 'Đã giao', menu: 'Giao hỏng (cần lý do) · Thu tiền', thu: '100.000 / 450.000 đ' },
  { so: 'DH-VD-004', moc: 'Đã giao, chưa thu đủ', nut: 'Thu tiền', menu: 'Trả hàng · Hẹn việc nhắc', thu: '100.000 / 450.000 đ', sheet: 'payment' },
  { so: 'DH-VD-005', moc: 'Đã giao, đã thu đủ', nut: '', menu: 'Trả hàng · Hẹn chăm sau mua', thu: '450.000 / 450.000 đ' },
  { so: 'DH-VD-006', moc: 'Huỷ / đã trả hết', nut: '', menu: 'Lập đơn mới từ đơn này', thu: '0 đ' },
];
// Dấu Kế toán là trục riêng, không gộp với giao và thu tiền.
const DAU_KT = [['Chưa nối Kế toán', ''], ['Chờ gửi', ''], ['Chờ đối chiếu', 'warn'], ['Bị giữ — lý do của Kế toán: thiếu mã hàng (ví dụ)', 'bad'],
  ['Chưa rõ, đang tra lại', 'warn'], ['Đã ghi sổ', 'ok'], ['Đã huỷ ở Kế toán', '']];
