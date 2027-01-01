// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:50 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-203: tin khách gửi đến còn có video, âm thanh, GIF. Chỉ đường NHẬN dùng hàm này — người dùng tải lên vẫn theo sniff.ts.
import { FileRejected, LIMITS, sniffFile, type Sniffed } from './sniff.js';

const at = (b: Buffer, s: string, i = 0) => b.subarray(i, i + s.length).toString('latin1') === s;
const media = (contentType: string, ext: string): Sniffed => ({ kind: 'file', contentType, ext });

function detect(b: Buffer): Sniffed | null {
  if (at(b, 'ftyp', 4)) return at(b, 'M4A', 8) ? media('audio/mp4', 'm4a') : media('video/mp4', 'mp4');
  if (at(b, 'OggS')) return media('audio/ogg', 'ogg');
  if (at(b, '#!AMR')) return media('audio/amr', 'amr');
  if (at(b, 'ID3') || (b[0] === 0xff && [0xfb, 0xf3, 0xf2].includes(b[1]!))) return media('audio/mpeg', 'mp3');
  if (b[0] === 0xff && (b[1] === 0xf1 || b[1] === 0xf9)) return media('audio/aac', 'aac');
  if (at(b, 'GIF87a') || at(b, 'GIF89a')) return { kind: 'image', contentType: 'image/gif', ext: 'gif' };
  return null;
}

export function sniffInbound(data: Buffer, name: string): Sniffed {
  const t = detect(data);
  if (!t) return sniffFile(data, name);
  if (data.length > LIMITS[t.kind]) throw new FileRejected('FILE_TOO_LARGE', `Tệp ${(data.length / 1048576).toFixed(1)} MB — vượt giới hạn ${LIMITS[t.kind] / 1048576} MB.`);
  return t;
}
