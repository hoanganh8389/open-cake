// [2027-01-01 02:55 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-301: mockup màn Chăm sóc khách chờ chủ duyệt; dữ liệu ví dụ, không gọi máy chủ.
const OPTS = {
  screen: [['inbox', 'Hộp thư + hồ sơ 360'], ['orders', 'Đơn ở mọi mốc'], ['dayend', 'Cuối ngày'], ['ketoan', 'Kết nối Kế toán']],
  state: [['ok', 'Bình thường'], ['loading', 'Đang tải'], ['empty', 'Trống'], ['error', 'Lỗi'], ['denied', 'Không có quyền'], ['offline', 'Mất mạng'], ['channel', 'Kênh ngắt']],
  sheet: [['', 'Không mở'], ['order', 'Lên đơn'], ['payment', 'Thu tiền'], ['return', 'Trả hàng'], ['task', 'Hẹn / xong việc'], ['handover', 'Bàn giao'], ['merge', 'Ghép khách']],
  device: [['desktop', 'Máy tính'], ['phone', 'Điện thoại']],
  tier: [['list', 'Danh sách'], ['conv', 'Hội thoại'], ['360', 'Hồ sơ']],
};
const DEF = { screen: 'inbox', state: 'ok', sheet: '', device: innerWidth <= 640 ? 'phone' : 'desktop', tier: 'list', tab: 'mine', mode: 'reply' };
const read = () => Object.assign({}, DEF, Object.fromEntries(new URLSearchParams(location.hash.slice(1))));
const go = (patch) => { location.hash = new URLSearchParams(Object.assign(read(), patch)).toString(); };

function render() {
  const q = read();
  document.querySelectorAll('select[data-k]').forEach((s) => { s.value = q[s.dataset.k]; });
  document.body.classList.toggle('is-phone', q.device === 'phone');
  const stage = document.getElementById('stage');
  stage.className = q.device === 'phone' ? 'is-phone' : '';
  stage.dataset.tier = q.tier;
  const inbox = q.screen === 'inbox';
  const nav = '<nav class="nav"><a class="' + (inbox ? 'on' : '') + '" href="#screen=inbox">Hộp thư</a><a>Khách hàng</a><a>Việc <span class="tag bad">1</span></a>' +
    '<a class="' + (q.screen === 'orders' || q.screen === 'dayend' ? 'on' : '') + '" href="#screen=dayend">Sản phẩm & đơn</a><a>Báo cáo</a><a class="end ' + (q.screen === 'ketoan' ? 'on' : '') + '" href="#screen=ketoan">Cài đặt</a></nav>';
  const banner = q.state === 'offline' ? '<div class="banner">Mất kết nối, đang giữ nháp trên máy. Danh sách cũ cập nhật lúc 10:42.</div>' :
    q.state === 'channel' ? '<div class="banner">Tài khoản “Zalo · Shop ví dụ 1” đang ngắt. Ghi chú, việc và đơn vẫn dùng được.</div>' : '<div></div>';
  const page = { orders: trangDon, dayend: cuoiNgay, ketoan: keToan }[q.screen];
  const main = inbox ? '<section class="col c-list">' + danhSach(q.state, q.tab) + '</section><section class="col c-chat">' + khungChat(q.state, q.mode) + '</section><section class="col c-360">' + hoSo(q.state) + '</section>' :
    '<section class="page">' + page(q.state) + '</section>';
  stage.innerHTML = '<div class="app' + (inbox ? '' : ' wide') + '">' + banner + nav + main + sheetHtml(q.sheet, q.state) + '</div>';
}

document.querySelectorAll('select[data-k]').forEach((s) => {
  s.innerHTML = OPTS[s.dataset.k].map((o) => '<option value="' + o[0] + '">' + o[1] + '</option>').join('');
  s.addEventListener('change', () => go({ [s.dataset.k]: s.value }));
});
document.getElementById('stage').addEventListener('click', (e) => {
  const el = e.target.closest('[data-sheet],[data-close],[data-tab],[data-tier],[data-mode]');
  if (!el || el.id === 'stage') return;
  if (el.hasAttribute('data-close')) return go({ sheet: '' });
  for (const k of ['sheet', 'tab', 'mode', 'tier']) if (el.dataset[k] !== undefined) return go({ [k]: el.dataset[k] });
});
// Esc đóng sheet; đã gõ chữ thì hỏi trước.
let dirty = false;
document.getElementById('stage').addEventListener('input', (e) => { if (e.target.closest('.sheet')) dirty = true; });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && read().sheet && (!dirty || confirm('Bỏ những gì vừa gõ?'))) { dirty = false; go({ sheet: '' }); }
});
addEventListener('hashchange', () => { if (!read().sheet) dirty = false; render(); });
render();
