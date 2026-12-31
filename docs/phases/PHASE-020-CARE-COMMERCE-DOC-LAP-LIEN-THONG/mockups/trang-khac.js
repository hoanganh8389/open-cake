// [2027-01-01 02:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-301: mockup màn Chăm sóc khách chờ chủ duyệt; dữ liệu ví dụ, không gọi máy chủ.
function trangDon(st) {
  const body = DON.map((d, i) => don(d, DAU_KT[[0, 1, 2, 3, 4, 5][i]])).join('<br>') + '<br>' + don(DON[5], DAU_KT[6]) +
    '<p class="sub">Ba trục riêng: mốc giao, đã thu, dấu Kế toán. “Đã ghi sổ” chỉ hiện khi Kế toán nói vậy.</p>';
  return '<h2>Đơn ở mọi mốc</h2>' + block(st, body, { n: 4, name: 'đơn hàng', perm: 'cake:don-xem', empty: 'Khách này chưa có đơn.', action: 'Lên đơn' });
}
function cuoiNgay(st) {
  const nums = [['Chưa thu tiền', '2 đơn · 700.000 đ', 'trong đó thu hộ hãng chưa trả: 350.000 đ'], ['Chưa giao', '3 đơn', ''], ['Bị Kế toán giữ', '1 đơn', ''], ['Nháp còn treo', '1 đơn', ''], ['Hàng trả hôm nay', '1', '']];
  const body = '<div class="nums">' + nums.map((n) => '<button class="card"><span class="sub">' + n[0] + '</span><b>' + n[1] + '</b><span class="tiny">' + n[2] + '</span></button>').join('') + '</div>' +
    '<table><tr><th>Đơn</th><th>Khách</th><th>Người bán</th><th>Còn</th><th></th></tr>' +
    [['DH-VD-004', 'Chị Mẫu An', 'Tôi', '350.000 đ', 'Thu tiền'], ['DH-VD-007', 'Chị Demo Chi', 'Đồng nghiệp Dung', '350.000 đ', 'Thu tiền']].map((r) =>
      '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td><td><button class="btn" data-sheet="payment">' + r[4] + '</button> <button class="btn" data-sheet="task">Hẹn việc</button></td></tr>').join('') + '</table>' +
    '<div class="card"><b>Tiền đã thu theo phiếu thu CRM</b><br>Tiền mặt 450.000 đ · Chuyển khoản 1.200.000 đ</div>';
  return '<h2>Cuối ngày 01/01/2027</h2><div class="row sub">Người bán: <select><option>Của tôi</option><option>Cả ca (trưởng ca)</option></select></div>' +
    '<p class="card">Ngày 01/01 ở Kế toán: <b>chưa đọc được</b>. Đóng ngày làm ở Kế toán.</p>' +
    block(st, body, { n: 4, name: 'cuối ngày', perm: 'cake:don-xem', empty: 'Hôm nay không còn đơn dở dang.', action: 'Xem đơn trong ngày' });
}
function keToan(st) {
  const b = (t, mo, nut) => '<div class="card"><b>' + t + '</b><p class="sub">' + mo + '</p><div class="row">' + nut.map((n, i) => '<button class="btn' + (i ? '' : ' primary') + '">' + n + '</button>').join('') + '</div></div><br>';
  const body = b('Chưa nối', 'Đơn, thu tiền, trả hàng vẫn dùng đủ. Nối để Kế toán nhận và ghi sổ.', ['Kết nối']) +
    b('Đang thử', '✓ Tới được máy chủ · ✓ Khoá đúng · … Đủ quyền · … Đúng đơn vị', ['Huỷ']) +
    b('Đã nối', 'Đơn vị ví dụ · Chi nhánh ví dụ · Gửi lần cuối 10:42 · Chờ gửi 2 · Bị giữ 1 · Khoá ••••••3F9A', ['Thử lại', 'Tạm dừng', 'Xem đơn bị giữ']) +
    b('Lỗi', 'Hỏng ở bước “Đủ quyền”. Hỏi người quản trị Kế toán. Đơn vẫn lập được và nằm ở “Chờ gửi”.', ['Sửa', 'Thử lại']) +
    b('Không có quyền', 'Chỉ chủ cửa hàng hoặc quản trị cấu hình được kết nối này.', []);
  return '<h2>Kết nối Kế toán</h2>' + block(st, body, { n: 3, name: 'kết nối', perm: 'cake:cai-dat', empty: 'Chưa nối Kế toán. Đơn và thu tiền vẫn dùng đủ.', action: 'Kết nối' });
}
