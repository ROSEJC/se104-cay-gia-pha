import React from 'react';
import { ModalDialog } from './ui/Dialog';
import { DangerButton, SecondaryButton } from './ui/actions';

export interface ConflictRow {
  label: string;
  latest: React.ReactNode;
  mine: React.ReactNode;
}

/** Hồ sơ đã được sửa ở nơi khác trong lúc mình đang nhập: cho so sánh rồi tự chọn bản nào. */
export const MemberConflictDialog: React.FC<{
  name: string;
  rows: ConflictRow[];
  onTakeLatest: () => void;
  onKeepMine: () => void;
  onClose: () => void;
}> = ({ name, rows, onTakeLatest, onKeepMine, onClose }) => (
  <ModalDialog
    open
    onClose={onClose}
    title="Hồ sơ vừa được sửa ở nơi khác"
    subtitle={`${name}. Bạn chưa lưu được, hãy chọn giữ bản nào.`}
    maxWidthClass="max-w-xl"
  >
    <div className="space-y-5">
      <table className="w-full table-fixed text-left text-sm">
        <thead>
          <tr className="text-muted">
            <th className="pb-2 pr-3 font-semibold">Bản đang lưu</th>
            <th className="pb-2 font-semibold">Bản của bạn</th>
          </tr>
        </thead>
        {rows.map((row) => (
          <tbody key={row.label} className="border-t border-line [overflow-wrap:anywhere]">
            <tr>
              <th colSpan={2} scope="rowgroup" className="pt-2.5 font-normal text-muted">
                {row.label}
              </th>
            </tr>
            <tr className="align-top text-strong">
              <td className="pb-2.5 pr-3 pt-0.5">{row.latest}</td>
              <td className="pb-2.5 pt-0.5 font-semibold">{row.mine}</td>
            </tr>
          </tbody>
        ))}
      </table>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <SecondaryButton data-autofocus="" onClick={onTakeLatest}>
          Dùng bản đang lưu
        </SecondaryButton>
        <DangerButton onClick={onKeepMine}>Ghi đè bằng bản của tôi</DangerButton>
      </div>
    </div>
  </ModalDialog>
);
