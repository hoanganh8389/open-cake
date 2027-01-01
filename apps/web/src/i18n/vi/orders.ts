// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2026-11-25 07:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 — chữ của luồng đơn (mockup-gui-gia-ton, mockup-tao-don, mockup-don-trong-chat, mockup-don-360 đã duyệt). Các dòng pos.order.* chỉ còn để đọc lịch sử.
export const orders = {
  stock: {
    left: (n: number) => `Còn ${n}`,
    out: 'Hết hàng',
    hint: (branch: string, at: string) => `Tồn ở ${branch} theo Kế Toán, lúc ${at}`,
    addToOrder: 'Thêm vào đơn',
  },
  cart: (n: number) => (n ? `Đơn nháp · ${n} món` : 'Tạo đơn'),
  status: {
    draft: 'Nháp', pending: 'Chờ cửa hàng xác nhận', confirmed: 'Cửa hàng đã xác nhận', shipped: 'Đã giao vận chuyển', delivered: 'Đã giao xong',
    returned: 'Hàng hoàn', rejected: 'Cửa hàng từ chối', expired: 'Hết hạn chờ', cancelled: 'Đã huỷ',
  } as Record<string, string>,
  queued: 'chưa tới được cửa hàng — tự gửi lại',
  line: {
    'cake.sent': (code: string, n: number, total: string) => `Đã gửi cửa hàng ${code} · ${n} món · ${total}`,
    'cake.cancelled': (code: string) => `Đã huỷ yêu cầu ${code}`,
    'cake.legacy-closed': (code: string) => `Đã đóng yêu cầu ${code} — hỏi cửa hàng xem đã nhận chưa`,
    'pos.order_request.received': (code: string) => `Cửa hàng đã nhận ${code}`,
    'pos.order_request.rejected': (code: string, why: string) => `Cửa hàng từ chối ${code}${why ? ` — ${why}` : ''}`,
    'pos.order_request.expired': (code: string) => `Yêu cầu ${code} hết hạn chờ`,
    'pos.order.confirmed': (code: string, total: string) => `Cửa hàng đã xác nhận ${code} · giá cuối ${total}`,
    'pos.order.shipped': (code: string, carrier: string, waybill: string) => `Đã giao vận chuyển ${code} · ${carrier} · mã ${waybill}`,
    'pos.order.delivered': (code: string) => `Đã giao xong ${code}`,
    'pos.order.returned': (code: string) => `Hàng hoàn ${code}`,
    'pos.order.cancelled': (code: string) => `Cửa hàng huỷ ${code}`,
  },
  // [2027-01-01 02:33 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-401: yêu cầu của đường cửa hàng đã gỡ.
  legacy: {
    closed: 'đã đóng — đường cửa hàng cũ đã gỡ',
    askStore: (ref: string | null) => `chưa rõ cửa hàng đã nhận hay chưa — hỏi cửa hàng${ref ? ` (mã ${ref})` : ''} trước khi lập đơn mới`,
    followAtStore: 'theo dõi tiếp ở cửa hàng',
    title: 'Yêu cầu cũ cần kiểm với cửa hàng',
    note: 'Các yêu cầu này đang chờ cửa hàng lúc đường cửa hàng bị gỡ. Open CRM không tự tạo lại đơn: hỏi cửa hàng từng yêu cầu.',
    code: 'Mã', customer: 'Khách', total: 'Tạm tính', posRef: 'Mã ở cửa hàng', sentState: 'Tình trạng gửi', sent: 'cửa hàng đã nhận', queued: 'chưa tới được cửa hàng', open: 'Mở khách',
  },
  c360: {
    tabTimeline: 'Dòng thời gian', tabOrders: (n: number) => `Đơn (${n})`,
    none: 'Khách chưa có yêu cầu đặt hàng',
    summary: (n: number, total: string, cod: boolean) => `${n} món · ${total}${cod ? ' · thu hộ' : ''}`,
    cancel: 'Huỷ yêu cầu',
    footnote: 'Open CRM không lưu đơn bán, chỉ giữ yêu cầu và tham chiếu.',
  },
  // [2026-11-26 12:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-010 S010-2/3 — Contact 360 › Công nợ + Tạo khách công nợ (mockup ⑥ ⑦ đã duyệt)
  debt: {
    tab: 'Công nợ', title: 'Công nợ ở Kế Toán', linked: 'đã liên kết', code: (c: string, branch: string | null) => `mã đối tượng ${c}${branch ? ` · ${branch}` : ''}`,
    asOf: (when: string, ago: string) => `Số dư tại ${when} · đọc ${ago}`, ago: (m: number) => (m < 1 ? 'vừa xong' : m < 60 ? `cách đây ${m} phút` : `cách đây ${Math.floor(m / 60)} giờ`), reread: 'Đọc lại', colAccount: 'Tài khoản', colName: 'Tên', colBalance: 'Số dư', owes: 'Khách đang nợ',
    zero: 'Khách không có số dư công nợ.', footnote: 'Số liệu thuộc Kế Toán — Open CRM chỉ hiển thị, không ghi và không lưu số dư. Muốn xem chi tiết từng chứng từ, mở Kế Toán.',
    stale: 'Chưa đọc được', staleNote: 'Đang hiện số lần đọc gần nhất; bấm Đọc lại khi Kế Toán sẵn sàng.', neverRead: 'Chưa đọc được số dư lần nào.',
    noKetoan: 'Chưa nối Kế Toán', noKetoanNote: 'Đổi Nguồn danh mục sang "Lấy từ Open Kế Toán" để xem công nợ khách.',
    unlinkedTitle: 'Khách chưa có trong Kế Toán', unlinkedNote: 'Tạo đối tượng công nợ để xem số dư và để đơn hàng ghi nợ đúng khách.', create: 'Tạo khách công nợ',
    sheetTitle: 'Tạo khách công nợ', sheetSub: (name: string) => `Gửi sang Kế Toán · ${name}`, fCode: 'Mã đối tượng', fVerified: 'SĐT đã xác minh', fName: 'Tên', fPhone: 'Điện thoại', fBranch: 'Chi nhánh',
    codeNote: 'Không có SĐT đã xác minh ⇒ dùng CAKE-<mã khách>. Khách vãng lai ⇒ KHACH-LE.',
    explain: 'Kế Toán tạo hoặc cập nhật đối tượng theo mã trên (gửi lại không tạo trùng). Open CRM chỉ lưu liên kết mã ↔ khách; không gửi mã khách nội bộ ra ngoài. Tên, mã số thuế sửa tiếp ở Kế Toán.',
    cancel: 'Huỷ', submit: 'Tạo ở Kế Toán',
  },
} as const;
