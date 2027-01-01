// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// @bizcity-layer web
// [2027-01-01 11:10 AM Johnny Chu - Chu Hoàng Anh] PHASE-020 — S020-204: tệp trong bong bóng tin — ảnh / video / âm thanh xem tại chỗ, tệp khác tải về; đang tải / tải hỏng nói rõ.
//   Đường dẫn có hạn xin theo từng tệp (cake.file.link, theo phạm vi hội thoại); hết hạn thì ảnh lỗi ⇒ xin lại.
import type { ReactNode } from 'react';
import { fileLinkGet, fileRetry, type Message } from '@open-cake/contracts';
import { useAction, useQueryAction } from '@open-cake/action-client';
import { Ic } from '@open-cake/ui-kit';
import { ActionErrorNote } from '../app/QueryView.js';
import { bytes } from '../app/format.js';
import { useCan } from '../app/permissions.js';
import { t } from '../i18n/index.js';

type Att = Message['attachments'][number];
const L = t.inbox.files;

const Card = ({ a, note, children }: { a: Att; note: string; children?: ReactNode }) => (
  <div className="file"><span className="pdf">{(a.name?.split('.').pop() ?? a.type).slice(0, 4).toUpperCase()}</span>
    <div style={{ flex: 1 }}><b>{a.name ?? L.kind[a.type]}</b><div className="muted" style={{ fontSize: 15 }}>{note}</div></div>{children}</div>
);

function Stored({ a, id }: { a: Att; id: string }) {
  const q = useQueryAction(fileLinkGet, { fileId: id });
  if (!q.data) return <Card a={a} note={q.error ? q.error.message : L.loading} />;
  const f = q.data;
  const again = () => void q.refetch();
  if (f.contentType.startsWith('image/')) return <a href={f.url} target="_blank" rel="noreferrer"><img src={f.url} alt={a.name ?? L.kind.image} onError={again} style={{ display: 'block', maxWidth: '100%', maxHeight: 280, borderRadius: 8 }} /></a>;
  if (f.contentType.startsWith('video/')) return <video src={f.url} controls preload="metadata" onError={again} style={{ display: 'block', maxWidth: '100%', maxHeight: 280 }} />;
  if (f.contentType.startsWith('audio/')) return <audio src={f.url} controls preload="metadata" onError={again} />;
  return (
    <Card a={a} note={`${bytes(f.size)} ${t.inbox.chat.tapToDownload}`}>
      <a href={f.url} download={f.name} title={L.download(f.name)} aria-label={L.download(f.name)} onPointerDown={again}><Ic.download style={{ width: 22, height: 22 }} /></a>
    </Card>
  );
}

export function MessageFiles({ m }: { m: Message }) {
  const retry = useAction(fileRetry);
  const can = useCan('cake:inbox-lap');
  return (
    <>
      {m.attachments.map((a, i) => {
        if (a.ref.startsWith('file:')) return <Stored key={a.ref + i} a={a} id={a.ref.slice(5)} />;
        if (a.state === 'failed') return <Card key={i} a={a} note={L.failed}>{can && <button type="button" className="link" disabled={retry.isPending} onClick={() => retry.mutate({ messageId: m.messageId, index: i })}>{L.retry}</button>}</Card>;
        return <Card key={i} a={a} note={a.state === 'pending' ? L.loading : bytes(a.size)} />;
      })}
      <ActionErrorNote error={retry.error} />
    </>
  );
}
