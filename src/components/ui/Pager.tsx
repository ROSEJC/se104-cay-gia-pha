import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SecondaryButton } from './actions';

interface PagerProps {
  page: number;
  pageCount: number;
  disabled?: boolean;
  onChange: (page: number) => void;
}

/** Hai nút Trước, Sau và số trang, dùng chung cho mọi bảng. */
export const PagerButtons: React.FC<PagerProps> = ({ page, pageCount, disabled, onChange }) => (
  <nav aria-label="Chuyển trang" className="flex items-center gap-2">
    <SecondaryButton
      compact
      disabled={page <= 1 || disabled}
      onClick={() => onChange(page - 1)}
      icon={<ChevronLeft className="h-4 w-4" />}
    >
      Trước
    </SecondaryButton>
    <span aria-live="polite" className="text-sm text-normal">
      Trang {page} / {pageCount}
    </span>
    <SecondaryButton
      compact
      disabled={page >= pageCount || disabled}
      onClick={() => onChange(page + 1)}
    >
      Sau
      <ChevronRight className="h-4 w-4" />
    </SecondaryButton>
  </nav>
);

/** Thanh chuyển trang dưới bảng; chỉ có một trang thì không hiện. */
export const Pager: React.FC<PagerProps> = (props) =>
  props.pageCount > 1 ? (
    <div className="no-print flex justify-end border-t border-line px-4 py-3">
      <PagerButtons {...props} />
    </div>
  ) : null;
