// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-310/326: chữ của đơn bán (phiếu đơn, dòng đơn trong hội thoại, thu tiền, trả hàng, báo giá).
export const sales = {
  status: { draft: 'Nháp', confirmed: 'Đã chốt', shipping: 'Đang giao', delivered: 'Đã giao', returned: 'Đã trả hàng', cancelled: 'Đã huỷ' } as Record<string, string>,
  money: { unpaid: 'Chưa thu', partial: 'Thu một phần', paid: 'Đã thu đủ', over: 'Shop giữ dư' } as Record<string, string>,
  notLinked: 'Chưa nối Kế toán',
  card: {
    items: (names: string, total: string, paid: string) => `${names} · Tổng ${total} · Đã thu ${paid}`,
    codHeld: (n: string) => `Hãng đang giữ hộ ${n}`,
    claimed: (n: string) => `Khách báo đã chuyển ${n} — chưa thấy tiền`,
    more: 'Thêm',
    act: {
      save: 'Sửa', confirm: 'Chốt đơn', reopen: 'Sửa', 'hand-over': 'Giao hàng', pickup: 'Khách đã nhận', deliver: 'Đã giao xong', 'fail-delivery': 'Giao hỏng',
      cancel: 'Huỷ đơn', receipt: 'Thu tiền', return: 'Trả hàng', reorder: 'Lập đơn mới từ đơn này',
    } as Record<string, string>,
    discard: 'Bỏ nháp',
  },
  sheet: {
    title: (name: string) => `Chốt đơn cho ${name}`,
    confirm: 'Chốt đơn', save: 'Lưu nháp', close: 'Đóng', quote: 'Soạn báo giá',
    lastOrder: (code: string) => `Món lấy sẵn từ đơn ${code} (giá theo bảng giá hiện nay)`,
    items: 'Món', qty: 'Số lượng', price: 'Giá', total: 'Tổng', shipFee: 'Phí giao',
    recipient: 'Người nhận', phone: 'Số nhận hàng', address: 'Địa chỉ', note: 'Ghi chú',
    payment: 'Thu tiền', cod: 'Thu hộ khi giao (COD)', prepaid: 'Thu trước',
    fulfilment: 'Giao hàng', carrier: 'Gửi hãng vận chuyển', pickup: 'Khách lấy tại shop',
    stock: 'Tồn', stockUnknown: 'Chưa biết tồn (chưa nối Kế toán).',
    empty: 'Chưa có món: mở Gửi giá trong ô soạn và bấm + để thêm.', remove: 'Bớt', add: 'Thêm',
    quoteText: (lines: string, total: string, until: string) => `Em gửi báo giá: ${lines}. Tổng ${total}, giá giữ đến ${until}.`,
  },
  pay: {
    title: (code: string) => `Thu tiền đơn ${code}`,
    amount: 'Số tiền', method: 'Hình thức', cash: 'Tiền mặt', bank: 'Chuyển khoản', carrier: 'Hãng vận chuyển trả hộ', date: 'Ngày',
    submit: (n: string) => `Ghi thu ${n}`, claim: 'Khách mới báo, chưa thấy tiền', due: (n: string) => `Còn thiếu ${n}`,
    note: 'Sau khi thu, câu báo khách được điền sẵn vào ô soạn. Bạn đọc rồi mới bấm Gửi.',
    message: (code: string, amount: string, due: string) => `Shop đã nhận ${amount} của đơn ${code}. Còn lại ${due}.`,
    receipts: 'Đã thu', void: 'Bỏ phiếu ghi nhầm', voidReason: 'ghi nhầm',
  },
  ret: {
    title: (code: string) => `Trả hàng đơn ${code}`,
    item: 'Món trả', qty: 'Số lượng', left: (n: number) => `tối đa ${n}`, reason: 'Lý do', refund: 'Hoàn tiền', refundAmount: 'Số tiền hoàn',
    none: 'Chưa hoàn', cash: 'Tiền mặt', bank: 'Chuyển khoản', credit: 'Trừ vào đơn sau', submit: 'Nhận trả hàng',
  },
  reason: {
    cancel: (code: string) => `Huỷ đơn ${code}`, fail: (code: string) => `Giao hỏng đơn ${code}`,
    label: 'Lý do', paid: (n: string) => `Khách đã trả ${n}. Tiền này đi đâu?`, submitCancel: 'Huỷ đơn', submitFail: 'Ghi giao hỏng', close: 'Đóng',
  },
  ship: { title: (code: string) => `Giao đơn ${code}`, carrier: 'Hãng vận chuyển', code: 'Mã vận đơn', submit: 'Đã giao cho hãng' },
  c360: {
    summary: (count: number, ordered: string, paid: string) => `${count} đơn · đã mua ${ordered} · đã trả ${paid}`,
    due: (n: string) => `Còn thiếu theo đơn CRM: ${n}`, credit: (n: string) => `Shop còn giữ của khách: ${n}`,
    orders: 'Đơn bán', quotes: 'Báo giá', none: 'Khách chưa có đơn nào', legacy: 'Yêu cầu đặt hàng cũ', fromRequest: 'Lập đơn bán từ yêu cầu này',
    quoteStatus: { draft: 'Nháp', sent: 'Đã gửi', accepted: 'Đã thành đơn', expired: 'Hết hạn' } as Record<string, string>,
    markSent: 'Đã gửi khách', accept: 'Khách đồng ý', until: (d: string) => `giữ giá đến ${d}`,
  },
} as const;
