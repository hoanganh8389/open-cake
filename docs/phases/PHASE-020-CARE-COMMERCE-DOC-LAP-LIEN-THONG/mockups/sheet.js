// [2027-01-01 02:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-301: mockup màn Chăm sóc khách chờ chủ duyệt; dữ liệu ví dụ, không gọi máy chủ.
const F = (nhan, inner) => '<label class="field">' + nhan + inner + '</label>';
const T = (v) => '<input type="text" value="' + (v || '') + '">';
const S = (opts) => '<select>' + opts.map((o) => '<option>' + o + '</option>').join('') + '</select>';
const R = (name, opts) => '<div>' + opts.map((o, i) => '<label><input type="radio" name="' + name + '"' + (i ? '' : ' checked') + '> ' + o + '</label><br>').join('') + '</div>';
// Sáu sheet: tiêu đề = động từ + đối tượng, lỗi nằm trong sheet, nút chính dính đáy.
const SHEETS = {
  order: ['Chốt đơn cho Chị Mẫu An', 'Chốt đơn', 'Chưa chốt được: thiếu địa chỉ giao. Điền địa chỉ rồi bấm lại.',
    F('Món (điền sẵn từ đơn gần nhất)', T('Áo ví dụ × 2; Túi ví dụ × 1')) + F('Tổng', T('450.000 đ')) + F('Người nhận', T('Chị Mẫu An')) + F('Số nhận hàng', T('0900 000 001')) +
    F('Địa chỉ (từ thông tin đã lưu)', T('12 đường Ví Dụ')) + F('Thu tiền', S(['Thu hộ khi giao (COD)', 'Thu trước'])) + '<span class="tiny">Tồn: Chưa biết tồn (chưa nối Kế toán).</span>'],
  payment: ['Thu tiền đơn DH-VD-004', 'Ghi thu 350.000 đ', 'Số thu lớn hơn số còn thiếu (350.000 đ). Sửa số tiền.',
    F('Số tiền (điền sẵn phần thiếu)', T('350.000')) + F('Hình thức', S(['Tiền mặt', 'Chuyển khoản', 'Hãng vận chuyển trả hộ'])) + F('Ngày', '<input type="date" value="2027-01-01">') +
    '<span class="tiny">Sau khi thu, câu báo khách được điền sẵn vào ô soạn. Bạn đọc rồi mới bấm Gửi.</span>'],
  return: ['Trả hàng đơn DH-VD-004', 'Nhận trả hàng', 'Trả hàng của đơn đã thu tiền cần trưởng ca. Nhờ trưởng ca bấm xác nhận.',
    F('Món trả', S(['Áo ví dụ', 'Túi ví dụ'])) + F('Số lượng', T('1')) + F('Lý do', T('Không vừa')) + F('Hoàn tiền', S(['Chưa hoàn', 'Tiền mặt', 'Chuyển khoản', 'Trừ vào đơn sau']))],
  task: ['Hẹn / xong việc với Chị Mẫu An', 'Lưu việc', 'Chọn kết quả “Không liên lạc được” thì phải ghi lý do.',
    '<b>Xong việc đang mở: Gọi lại 15:00</b>' + F('Kết quả', S(['Đã liên lạc', 'Đã đặt đơn', 'Đã giải quyết', 'Không liên lạc được', 'Khách từ chối', 'Không cần nữa'])) + F('Lý do (khi cần)', T('')) +
    '<label><input type="checkbox" checked> Hẹn việc kế tiếp</label>' + F('Việc', S(['Gọi lại', 'Theo báo giá', 'Theo đơn', 'Chăm sau mua', 'Khiếu nại', 'Nội bộ'])) + F('Làm gì (tối đa 200 ký tự)', T('Hỏi đã nhận hàng chưa')) +
    F('Hạn', '<input type="date" value="2027-01-03">') + F('Người làm', S(['Tôi', 'Đồng nghiệp Dung']))],
  handover: ['Bàn giao 3 hội thoại cho đồng nghiệp', 'Bàn giao', 'Đã giao 2/3. “Anh Thử Bình” lỗi: người nhận không thấy tài khoản kênh này. Hai dòng kia vẫn giao.',
    F('Người nhận', S(['Đồng nghiệp Dung', 'Đồng nghiệp Em'])) + '<label><input type="checkbox" checked> Chị Mẫu An · kèm việc “Gọi lại 15:00”</label><label><input type="checkbox" checked> Anh Thử Bình</label><label><input type="checkbox" checked> Chị Demo Chi</label>' +
    F('Lời nhắn', '<textarea rows="3">Chiều nay khách đợi báo giá.</textarea>')],
  merge: ['Ghép hai khách', 'Ghép (tách lại được)', 'Chưa ghép được: hệ thống không có ghi nhận trùng số giữa hai khách này. Chọn “Tôi xác nhận” và ghi vì sao.',
    '<div class="card"><b>Giữ lại:</b> Chị Mẫu An · Zalo · Shop ví dụ 1<br><b>Nhập vào:</b> Chị Mẫu An · Zalo · Shop ví dụ 2<div class="tiny">Trùng tên không phải là bằng chứng.</div></div>' +
    '<label><input type="radio" name="proof" checked> Tôi xác nhận đây là cùng một người</label>' + F('Vì sao bạn biết (bắt buộc)', T('Khách nói trong tin lúc 09:20')) +
    '<label class="tiny"><input type="radio" name="proof" disabled> Cùng số điện thoại — chỉ chọn được khi hệ thống đã ghi nhận trùng số</label><label class="tiny"><input type="radio" name="proof" disabled> Cùng email / mã số thuế — như trên</label>'],
};
function sheetHtml(key, state) {
  const s = SHEETS[key];
  if (!s) return '';
  const body = state === 'loading' ? skel(4) : state === 'denied' ? '<div class="state"><b>Bạn chưa có quyền làm việc này.</b><br>Hỏi quản lý cấp quyền.</div>' :
    (state === 'error' ? '<div class="err" role="alert">' + s[2] + ' <span class="tiny">Mã tra: VD-7F3A</span></div>' : '') + s[3];
  const khoa = state === 'loading' || state === 'denied' || state === 'offline';
  return '<div class="overlay"><div class="sheet" role="dialog" aria-label="' + s[0] + '"><h2>' + s[0] + '</h2><div class="body">' + body +
    (state === 'offline' ? '<div class="err">Mất kết nối, chữ bạn gõ còn nguyên. Có mạng rồi bấm lại.</div>' : '') +
    '</div><footer><button class="btn" data-close>Đóng</button><button class="btn primary"' + (khoa ? ' disabled' : '') + '>' + s[1] + '</button></footer></div></div>';
}
