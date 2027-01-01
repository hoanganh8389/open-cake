// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer api
// [2027-01-01 10:50 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-203: tải một tệp từ URL do kênh đưa. URL là dữ liệu không tin được:
//   chỉ https; địa chỉ nội bộ bị chặn (kể cả sau phân giải tên và sau chuyển hướng); giới hạn cỡ và giờ. Ngoại lệ duy nhất: đúng nguồn (origin) của máy kết nối của đơn vị.
import { lookup as dnsLookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';

const blocked = new BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) blocked.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 127], ['64:ff9b::', 96], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) blocked.addSubnet(a, n, 'ipv6');

/** Địa chỉ không được phép tải (nội bộ / đặc biệt). IPv4 bọc trong IPv6 được xét theo IPv4. */
export const isInternalAddress = (ip: string): boolean => (isIP(ip) === 6 ? blocked.check(ip, 'ipv6') : blocked.check(ip, 'ipv4'));

export class FetchRejected extends Error {
  /** permanent = thử lại cũng vô ích. */
  constructor(message: string, readonly permanent: boolean) { super(message); }
}

export type FetchOpts = { maxBytes: number; timeoutMs: number; trusted?: { origin: string; bearer: string } | null };

function once(url: URL, o: FetchOpts, signal: AbortSignal): Promise<{ data: Buffer } | { location: string }> {
  const trusted = !!o.trusted && url.origin === o.trusted.origin;
  if (!trusted) {
    if (url.protocol !== 'https:') throw new FetchRejected('Chỉ tải qua https.', true);
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (isIP(host) && isInternalAddress(host)) throw new FetchRejected('Địa chỉ nội bộ bị chặn.', true);
  }
  // Kiểm ĐÚNG địa chỉ sẽ nối tới (không phân giải hai lần).
  const lookup = ((host: string, opts: { all?: boolean }, cb: (...a: unknown[]) => void) => dnsLookup(host, { all: true }, (e, list) => {
    if (e) return cb(e);
    if (!list.length || (!trusted && list.some((x) => isInternalAddress(x.address)))) return cb(new FetchRejected('Địa chỉ nội bộ bị chặn.', true));
    return opts.all ? cb(null, list) : cb(null, list[0]!.address, list[0]!.family);
  })) as never;
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).get(url, { lookup, signal, headers: trusted ? { authorization: `Bearer ${o.trusted!.bearer}` } : {} }, (res) => {
      const code = res.statusCode ?? 0;
      const fail = (e: Error) => { res.destroy(); reject(e); };
      if (code >= 300 && code < 400 && res.headers.location) { res.resume(); return resolve({ location: res.headers.location }); }
      if (code !== 200) return fail(new FetchRejected(`Nguồn trả ${code}.`, code >= 400 && code < 500 && code !== 408 && code !== 429));
      const tooBig = () => new FetchRejected(`Tệp vượt ${Math.round(o.maxBytes / 1048576)} MB.`, true);
      if (Number(res.headers['content-length'] ?? 0) > o.maxBytes) return fail(tooBig());
      const parts: Buffer[] = [];
      let n = 0;
      res.on('data', (c: Buffer) => { n += c.length; if (n > o.maxBytes) return fail(tooBig()); parts.push(c); });
      res.on('end', () => resolve({ data: Buffer.concat(parts) }));
      res.on('error', reject);
    });
    req.on('error', reject);
  });
}

/** Nội dung tệp; theo tối đa 3 chuyển hướng, kiểm lại từng chặng. Khoá máy kết nối chỉ gửi cho đúng nguồn của nó. */
export async function fetchRemoteFile(href: string, o: FetchOpts): Promise<Buffer> {
  const signal = AbortSignal.timeout(o.timeoutMs);
  let url: URL;
  try { url = new URL(href); } catch { throw new FetchRejected('URL tệp không hợp lệ.', true); }
  for (let hop = 0; hop < 4; hop++) {
    const r = await once(url, o, signal);
    if ('data' in r) return r.data;
    url = new URL(r.location, url);
  }
  throw new FetchRejected('Chuyển hướng quá nhiều lần.', true);
}
