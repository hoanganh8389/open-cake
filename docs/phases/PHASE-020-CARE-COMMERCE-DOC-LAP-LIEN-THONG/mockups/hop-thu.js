// [2027-01-01 02:54 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-301: mockup màn Chăm sóc khách chờ chủ duyệt; dữ liệu ví dụ, không gọi máy chủ.
const esc = (s) => String(s);
const skel = (n) => Array(n).fill('<div class="skel" aria-label="Đang tải"></div>').join('');
// Sáu trạng thái của một khối. 'ok' | 'offline' | 'channel' giữ nội dung cũ.
function block(state, ready, o) {
  if (state === 'loading') return skel(o.n || 3);
  if (state === 'empty') return '<div class="state">' + o.empty + '<p><button class="btn">' + o.action + '</button></p></div>';
  if (state === 'error') return '<div class="state bad"><b>Không tải được ' + o.name + '.</b><br>Kiểm tra mạng rồi thử lại. Nháp đang gõ vẫn còn.<p><button class="btn">Thử lại</button></p><span class="tiny">Mã tra: VD-7F3A</span></div>';
  if (state === 'denied') return '<div class="state"><b>Bạn chưa có quyền xem ' + o.name + '.</b><br>Cần quyền <code>' + o.perm + '</code>. Hỏi chủ cửa hàng hoặc quản lý.</div>';
  return ready;
}
function don(d, dau) {
  return '<div class="card"><div class="row"><b>' + d.so + '</b><span class="tag">' + d.moc + '</span><span class="tag ' + dau[1] + '">' + dau[0] + '</span></div>' +
    '<div class="sub">Áo ví dụ ×2 · Túi ví dụ ×1 · Tổng 450.000 đ · Đã thu ' + d.thu + '</div><div class="row">' +
    (d.nut ? '<button class="btn primary"' + (d.sheet ? ' data-sheet="' + d.sheet + '"' : '') + '>' + d.nut + '</button>' : '') +
    '<button class="btn" title="' + d.menu + '">⋯</button><span class="tiny">' + d.menu + '</span></div></div>';
}
function danhSach(st, tab) {
  const rows = KHACH.map((k, i) => '<div class="item' + (i ? '' : ' on') + '" data-tier="conv"><div class="row"><input type="checkbox" aria-label="Chọn"><b class="grow">' + k.ten + '</b>' +
    (k.cho ? '<span class="tag warn">chờ ' + k.cho + '</span>' : '') + '</div><div class="sub">' + k.kenh + '</div><div>' + k.cuoi + '</div><div class="row tiny">Giữ: ' + k.giu +
    k.the.map((t) => '<span class="tag">' + t + '</span>').join('') + (k.han ? '<span class="tag bad">' + k.han + '</span>' : '') + '</div></div>').join('');
  const vi = { mine: 'Bạn chưa giữ hội thoại nào.', waiting: 'Không còn tin nào chờ trả lời.', due: 'Không có việc nào tới hạn hôm nay.', all: 'Chưa có hội thoại. Nối một kênh để nhận tin.' };
  return '<div class="pad"><input type="text" placeholder="Tìm tên, số điện thoại (Ctrl+K)"><div class="row tiny">Lọc: Tài khoản ▾ · Loại ▾ · Nhãn ▾ · Người giữ ▾</div></div><div class="tabs">' +
    [['mine', 'Của tôi'], ['waiting', 'Chưa trả lời'], ['due', 'Đến hạn'], ['all', 'Tất cả']].map((t) => '<span data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</span>').join('') +
    '</div>' + block(st, rows + '<div class="pad row tiny">Chọn nhiều: Giao · Gắn nhãn · Đánh dấu đã đọc</div>', { n: 5, name: 'danh sách', perm: 'cake:inbox-xem', empty: vi[tab], action: tab === 'all' ? 'Nối kênh' : 'Xem tất cả' });
}
function khungChat(st, mode) {
  const msgs = '<div class="bub">Em ơi chị lấy thêm 1 cái nữa</div><div class="bub">Ship cho chị về số 12 đường Ví Dụ, số 0900 000 001 nhé</div>' +
    '<div class="card suggest"><b>Lưu thông tin từ tin này?</b><div class="field">Số điện thoại<input type="text" value="0900 000 001"></div>' +
    '<div class="row"><label><input type="radio" name="vai" checked> Số của khách</label><label><input type="radio" name="vai"> Số người nhận hàng</label></div>' +
    '<div class="field">Địa chỉ<input type="text" value="12 đường Ví Dụ"></div><div class="row"><button class="btn primary">Lưu</button><button class="btn">Bỏ qua</button></div></div>' +
    don(DON[3], DAU_KT[2]) + '<div class="bub out">Dạ em nhận rồi ạ. <span class="tiny">Đã gửi</span></div><div class="bub note">Ghi chú nội bộ: khách hay nhận hàng sau 17 giờ.</div>';
  const khoa = st === 'offline' || st === 'channel' || st === 'denied';
  const note = mode === 'note';
  return '<div class="pad row"><button class="btn back" data-tier="list">‹ Danh sách</button><div class="grow"><b>Chị Mẫu An</b><div class="sub">Zalo · Shop ví dụ 1 · gửi từ tài khoản này</div></div>' +
    '<button class="btn" data-tier="360">Hồ sơ</button></div><div class="row pad"><span class="tag bad">Việc kế tiếp: Gọi lại 15:00 (Tôi)</span><button class="btn" data-sheet="task">Hẹn / xong việc</button>' +
    '<button class="btn" data-sheet="order">Lên đơn</button><button class="btn" data-sheet="handover">Bàn giao</button></div>' +
    '<div class="msgs">' + block(st, msgs, { name: 'tin nhắn', perm: 'cake:inbox-xem', empty: 'Chọn một hội thoại ở bên trái.', action: 'Xem chưa trả lời' }) + '</div>' +
    '<div class="composer' + (note ? ' note' : '') + '"><div class="seg"><button data-mode="reply" class="' + (note ? '' : 'on') + '">Trả lời khách</button><button data-mode="note" class="' + (note ? 'on' : '') + '">Ghi chú nội bộ</button></div>' +
    '<textarea rows="2" placeholder="' + (note ? 'Chỉ người trong nhóm thấy. Không chép số thẻ hay mật khẩu của khách.' : 'Nhắn cho khách… ( / tin mẫu )') + '">' + (st === 'offline' || st === 'channel' ? 'Dạ em gửi chị ảnh mẫu ạ' : '') + '</textarea>' +
    '<div class="row"><span class="grow tiny">' + (st === 'channel' ? 'Tài khoản này đang ngắt. Ghi chú, việc và đơn vẫn làm được.' : st === 'offline' ? 'Đang giữ nháp trên máy. Không xếp hàng gửi ngầm.' : st === 'denied' ? 'Cần quyền cake:tin-gui để trả lời.' : 'Sau tin bạn xem, chưa ai khác trả lời.') +
    '</span><button class="btn primary"' + (khoa && !(note && st === 'channel') ? ' disabled' : '') + '>' + (note ? 'Lưu ghi chú' : 'Gửi') + '</button></div></div>';
}
function hoSo(st) {
  const kt = '<details open><summary>Công nợ theo Kế toán</summary>Chưa nối Kế toán — không có số để hiện.</details><details><summary>Tồn kho</summary>Chưa biết tồn</details>';
  const body = '<details open><summary>Danh tính và kênh</summary>Zalo · Shop ví dụ 1<br>Zalo · Shop ví dụ 2 <span class="tiny">(hội thoại riêng)</span><br>0900 000 001 <span class="tag">khách nói, chưa xác minh</span><p><button class="btn" data-sheet="merge">Ghép hai khách</button></p></details>' +
    '<details open><summary>Người giữ và việc kế tiếp</summary>Tôi · Gọi lại 15:00</details><details open><summary>Thông tin đã lưu</summary>Địa chỉ: 12 đường Ví Dụ<div class="tiny">từ tin lúc 09:12 · Tôi lưu · Nhảy về tin</div></details>' +
    '<details open><summary>Đơn CRM</summary>Còn thiếu theo đơn CRM: <b>350.000 đ</b><div class="tiny">DH-VD-004 · Đã giao, chưa thu đủ</div></details>' +
    '<details><summary>Đơn tại cửa hàng (Open Kiot)</summary><span class="tiny">Open Kiot · đọc lúc 10:42</span><br>HĐ-VD-19 · 220.000 đ</details>' + kt +
    '<details><summary>Ghi chú</summary>1 ghi chú</details><details><summary>Tệp</summary>2 ảnh</details>';
  return '<div class="pad row"><button class="btn back" data-tier="conv">‹ Hội thoại</button><b>Hồ sơ khách</b></div>' +
    block(st, body, { n: 4, name: 'hồ sơ', perm: 'cake:contacts-xem', empty: 'Chưa lưu gì về khách này.', action: 'Thêm thông tin' });
}
