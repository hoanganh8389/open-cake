// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:10 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-204: đính kèm ở ô soạn — tải lên trước (cake.file.upload), hiện thẻ chờ gửi, gỡ được.
//   Danh sách chờ gửi giữ theo (hội thoại, khách) như chữ đang gõ (S020-427).
import { useRef } from 'react';
import { fileUpload } from '@open-cake/contracts';
import { useAction } from '@open-cake/action-client';
import { Btn, Ic } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../app/QueryView.js';
import { bytes } from '../app/format.js';
import { field, type Kept, type Keep } from './kept.js';
import { t } from '../i18n/index.js';

export type Pending = { type: 'image' | 'file'; ref: string; name: string; size: number };
const L = t.inbox.files;

export function useComposerFiles(kept: Kept, keep: Keep) {
  const [files, setFiles] = field<Pending[]>(kept, keep, 'files', []);
  const up = useAction(fileUpload);
  const add = async (list: FileList | null) => {
    for (const f of Array.from(list ?? []).slice(0, 10 - files.length)) {
      try {
        const r = await up.mutateAsync({ area: 'chat', name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
        setFiles((cur) => [...cur, { type: r.kind, ref: `file:${r.fileId}`, name: r.name, size: r.size }]);
      } catch { return; } // lỗi hiện ở ComposerTray
    }
  };
  return { files, add, remove: (ref: string) => setFiles((cur) => cur.filter((x) => x.ref !== ref)), clear: () => setFiles(() => []), up };
}
type Files = ReturnType<typeof useComposerFiles>;

export function AttachButton({ f, disabled, title }: { f: Files; disabled?: boolean; title?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Btn ghost icon disabled={disabled || f.up.isPending} title={title ?? L.attach} aria-label={L.attach} onClick={() => input.current?.click()}><Ic.clip /></Btn>
      <input ref={input} type="file" multiple hidden onChange={(e) => { const el = e.target; void f.add(el.files).then(() => { el.value = ''; }); }} />
    </>
  );
}

export function ComposerTray({ f }: { f: Files }) {
  if (!f.files.length && !f.up.isPending && !f.up.error) return null;
  return (
    <div className="row wrap gap8" style={{ padding: '4px 16px' }}>
      {f.files.map((x) => (
        <span key={x.ref} className="badge row gap8">{x.name} · {bytes(x.size)}
          <button type="button" aria-label={L.remove(x.name)} title={L.remove(x.name)} onClick={() => f.remove(x.ref)}><Ic.x style={{ width: 14, height: 14 }} /></button></span>
      ))}
      {f.up.isPending && <span className="xs subtle">{L.uploading}</span>}
      <ActionErrorNote error={f.up.error} />
    </div>
  );
}
