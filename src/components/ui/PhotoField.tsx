import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { GioiTinh, TrangThaiThanhVien } from '../../types/models';
import { readPortrait } from '../../utils/photo';
import { AncestralAvatar } from './ArchivalComponents';
import { Button, SecondaryButton } from './actions';

/** Ô ảnh chân dung: xem trước, chọn hoặc bỏ ảnh. Ảnh chỉ được lưu khi bấm Lưu của form. */
export const PhotoField: React.FC<{
  value: string;
  onChange: (photo: string) => void;
  hoTen: string;
  gioiTinh: GioiTinh;
  trangThai: TrangThaiThanhVien;
  error?: string;
}> = ({ value, onChange, hoTen, gioiTinh, trangThai, error }) => {
  const input = useRef<HTMLInputElement>(null);
  const [unreadable, setUnreadable] = useState(false);
  const problem = unreadable ? 'Không đọc được ảnh này. Vui lòng chọn ảnh JPG hoặc PNG.' : error;

  const pick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // để chọn lại đúng tệp cũ vẫn nhận
    if (!file) return;
    try {
      onChange(await readPortrait(file));
      setUnreadable(false);
    } catch {
      setUnreadable(true);
    }
  };

  return (
    <div role="group" aria-label="Ảnh chân dung">
      <span className="heritage-label">Ảnh chân dung</span>
      <div className="flex items-center gap-4">
        <AncestralAvatar
          hoTen={hoTen}
          gioiTinh={gioiTinh}
          trangThai={trangThai}
          anh={value}
          size="xl"
        />
        <div className="flex flex-wrap gap-2">
          <SecondaryButton
            icon={<ImagePlus className="h-4 w-4" />}
            onClick={() => input.current?.click()}
          >
            {value ? 'Đổi ảnh' : 'Chọn ảnh'}
          </SecondaryButton>
          {value && (
            <Button
              tone="dangerQuiet"
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => {
                onChange('');
                setUnreadable(false);
              }}
            >
              Bỏ ảnh
            </Button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => void pick(event)}
        />
      </div>
      {problem && (
        <p className="field-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
};
