// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer contracts
// [2027-01-01 10:35 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309: nhận ra số, email, địa chỉ, ngày sinh, cỡ trong MỘT tin của khách.
//   Chỉ là gợi ý: người bán đọc, sửa rồi mới lưu. Thà sót còn hơn nhận nhầm tiền, mã đơn, số tài khoản thành số điện thoại.
import { normalizeEmail, normalizePhone, type FactKind } from './facts.js';

export interface FoundFact { kind: Extract<FactKind, 'phone' | 'email' | 'address' | 'birthday' | 'size'>; value: string }
export interface Found { facts: FoundFact[]; /** Tin nói rõ là gửi cho người khác. */ recipient: boolean }

const PHONE = /(?<![\d\p{L}+])(?:\+?84|0)(?:[ .\-]?\d){8,10}(?![.\-]?\d| \d{3})/gu;
const NOT_PHONE_BEFORE = /(?:stk|số tk|tài khoản|tk|mã đơn|mã vận đơn|mã|đơn hàng|đơn|#)\s*(?:là)?\s*[:#]?\s*$/iu;
const NOT_PHONE_AFTER = /^\s*(?:đ|k|vnd|vnđ|đồng)(?!\p{L})/iu;
const EMAIL = /[^\s@<>,;:()]+@[^\s@<>,;:()]+\.[a-z]{2,}/iu;
const BIRTHDAY = /(?:sinh ngày|ngày sinh|sinh nhật)(?:\s+(?:của|em|chị|anh|mình|là))*\s*[:\-]?\s*(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/iu;
const SIZE = /(?<!\p{L})(?:mặc|đi)\s+(?:size|sz|cỡ)\s*(xxxl|xxl|xl|xs|s|m|l|[2-4]\d)(?![\p{L}\d])/iu;
const RECIPIENT = /(?<!\p{L})(?:người nhận|(?:ship|gửi|giao|tặng)(?: hàng)?(?: cho)? (?:mẹ|bố|ba|má|vợ|chồng|bạn|con|sếp|người yêu|anh trai|chị gái|em gái|em trai))(?!\p{L})/iu;

/** Lời dẫn đứng trước địa chỉ ("ship cho chị về", "địa chỉ nhà em là", "đ/c:"). */
const LEAD = /^.*?(?<!\p{L})(?:địa chỉ(?: của)?(?: (?:em|chị|anh|mình|nhà))*(?: là)?|(?:ship|gửi|giao)(?: hàng)?(?: (?:cho|giúp|giùm))?(?: (?:em|chị|anh|mình|c|e|a|mẹ|bố|bạn))?(?: (?:về|đến|tới|ra|qua|ở))(?: địa chỉ)?|đ\/c|đc:|dc:)(?!\p{L})\s*[:\-]?\s*/iu;
const TAIL = /(?:[\s,.]+(?:nhé|nha|nhen|ạ|ah|shop|ơi|giúp (?:em|chị|mình)|với))+[\s,.]*$/iu;
const MARKER = /(?<!\p{L})(?:ngõ|ngách|hẻm|đường|phố|phường|xã|quận|huyện|thôn|ấp|xóm|chung cư|tòa|toà|kđt|khu đô thị|thị trấn|thị xã|tỉnh|tp|thành phố|tổ(?=\s*\d)|[pq]\.?\s?\d{1,2}(?!\d))(?!\p{L})/giu;
const NUMBERED = /(?<!\p{L})(?:ngõ|ngách|hẻm|số nhà|[Nn]gõ|[Nn]gách|[Hh]ẻm|[Ss]ố nhà)\s+\d|\d+[a-zA-Z]?(?:\/\d+)*\s+(?:[Đđ]ường|[Pp]hố)\s+(?:\p{Lu}|\d)|(?<!\p{L})[Ss]ố\s+\d+[a-zA-Z]?\s+(?:[Đđ]ường|[Pp]hố|[Nn]gõ)(?!\p{L})/u;

const phonesIn = (text: string) => [...text.matchAll(PHONE)].flatMap((m) => {
  const n = normalizePhone(m[0]);
  const at = m.index;
  return n && !NOT_PHONE_BEFORE.test(text.slice(0, at)) && !NOT_PHONE_AFTER.test(text.slice(at + m[0].length)) ? [{ raw: m[0], n }] : [];
});

function addressIn(text: string): string | null {
  const plain = text.replace(/(?<!\p{L})(P|Q|TP|TX|TT)\.\s*(?=[\p{L}\d])/giu, '$1 ');
  for (const line of plain.split(/[\n;!?]+|\.(?=\s|$)/u)) {
    let s = line.trim();
    const led = LEAD.test(s);
    s = s.replace(LEAD, '').replace(PHONE, ' ').replace(EMAIL, ' ')
      .replace(/(?<!\p{L})(?:sđt|sdt|số điện thoại|điện thoại|đt)(?!\p{L})\s*[:\-]?/giu, ' ')
      .replace(TAIL, '').replace(/\s+/g, ' ').replace(/^[\s,:\-–—]+|[\s,:\-–—]+$/g, ''); // [2027-01-01 11:15 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-309: bỏ cả gạch dài thừa cuối địa chỉ
    if (s.length < 6 || s.length > 200 || /(?:ở đâu|không|ko|chưa|nào)$/iu.test(s)) continue;
    const markers = [...s.matchAll(MARKER)];
    const proper = markers.some((m) => /^\s*(?:\p{Lu}|\d)/u.test(s.slice(m.index + m[0].length)));
    const ok = NUMBERED.test(s) || (markers.length >= 2 && (/\d/.test(s) || proper))
      || (led && (markers.length >= 1 || /\d.*,\s*\p{L}/u.test(s)));
    if (ok) return s;
  }
  return null;
}

export function findFacts(text: string): Found {
  const t = text.normalize('NFC');
  const facts: FoundFact[] = [];
  const phone = phonesIn(t)[0];
  if (phone) facts.push({ kind: 'phone', value: phone.n });
  const email = normalizeEmail(EMAIL.exec(t)?.[0].replace(/\.+$/, '') ?? '');
  if (email) facts.push({ kind: 'email', value: email });
  const address = addressIn(t);
  if (address) facts.push({ kind: 'address', value: address });
  const b = BIRTHDAY.exec(t);
  if (b) {
    const iso = `${b[3]}-${b[2]!.padStart(2, '0')}-${b[1]!.padStart(2, '0')}`;
    const d = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) && Number(b[3]) >= 1900 && d.getTime() < Date.now()) {
      facts.push({ kind: 'birthday', value: iso });
    }
  }
  const size = SIZE.exec(t);
  if (size) facts.push({ kind: 'size', value: size[1]!.toUpperCase() });
  return { facts, recipient: RECIPIENT.test(t) };
}
