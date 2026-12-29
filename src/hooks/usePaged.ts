import { useEffect, useRef, useState } from 'react';
import { useEntryState } from './useEntryState';

/** Số dòng mỗi trang của mọi bảng danh sách */
export const PAGE_SIZE = 10;

/**
 * Chia danh sách đã tải đủ thành từng trang. `resetKey` là bộ lọc đang chọn: đổi thì về trang 1.
 * `reveal(mã)` lật tới trang có dòng vừa lưu, kể cả khi dòng đó còn đang tải về.
 */
export function usePaged<T>(
  name: string,
  rows: T[],
  idOf: (row: T) => string,
  resetKey = ''
) {
  const [wanted, setWanted] = useEntryState(`${name}-trang`, 1);
  const [revealId, setRevealId] = useState<string | null>(null);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(wanted, pageCount);
  const start = (page - 1) * PAGE_SIZE;

  const lastKey = useRef(resetKey);
  useEffect(() => {
    if (lastKey.current === resetKey) return;
    lastKey.current = resetKey;
    setWanted(1);
  }, [resetKey, setWanted]);

  // Đặt sau phần về trang 1: lưu xong mà bộ lọc cũng đổi thì trang của dòng vừa lưu được giữ
  useEffect(() => {
    if (revealId === null) return;
    const index = rows.findIndex((row) => idOf(row) === revealId);
    if (index < 0) return;
    setWanted(Math.floor(index / PAGE_SIZE) + 1);
    setRevealId(null);
  }, [revealId, rows, idOf, setWanted]);

  return {
    rows: rows.slice(start, start + PAGE_SIZE),
    /** Số dòng của các trang trước, để đánh STT liên tục */
    start,
    reveal: setRevealId,
    pager: {
      page,
      pageCount,
      onChange: (next: number) => {
        setRevealId(null);
        setWanted(next);
      },
    },
  };
}
