-- "Phúng viếng & thăm hỏi hiếu hỷ" gộp hai việc khác nhau: phúng viếng chỉ chi cho người đã mất,
-- thăm hỏi, hiếu hỷ chi cho người còn sống. Tách thành hai khoản, khoản mới giữ định mức đang đặt.
INSERT INTO "LOAITHUCHI" ("maLoaiThuChi", "tenLoaiThuChi", "phanLoai", "dinhMucChi")
SELECT
  (SELECT printf('LTC%02d', MAX(CAST(substr("maLoaiThuChi", 4) AS INTEGER)) + 1)
   FROM "LOAITHUCHI" WHERE "maLoaiThuChi" GLOB 'LTC[0-9]*'),
  'Thăm hỏi, hiếu hỷ', 'Chi', "dinhMucChi"
FROM "LOAITHUCHI"
WHERE "tenLoaiThuChi" = 'Phúng viếng & thăm hỏi hiếu hỷ'
  AND NOT EXISTS (SELECT 1 FROM "LOAITHUCHI" WHERE "tenLoaiThuChi" = 'Thăm hỏi, hiếu hỷ');

-- Phiếu cho người còn sống, hoặc lập trước ngày mất, là phiếu thăm hỏi. Số tiền, ngày và mã phiếu giữ nguyên.
UPDATE "PHIEUCHIQUY"
SET "maLoaiThuChi" = (SELECT "maLoaiThuChi" FROM "LOAITHUCHI" WHERE "tenLoaiThuChi" = 'Thăm hỏi, hiếu hỷ')
WHERE "maLoaiThuChi" = (SELECT "maLoaiThuChi" FROM "LOAITHUCHI" WHERE "tenLoaiThuChi" = 'Phúng viếng & thăm hỏi hiếu hỷ')
  AND NOT EXISTS (
    SELECT 1 FROM "KETTHUC"
    WHERE "KETTHUC"."maThanhVien" = "PHIEUCHIQUY"."maThanhVienNhan"
      AND substr("KETTHUC"."ngayGioMat", 1, 10) <= "PHIEUCHIQUY"."ngayChi"
  );

UPDATE "LOAITHUCHI" SET "tenLoaiThuChi" = 'Phúng viếng'
WHERE "tenLoaiThuChi" = 'Phúng viếng & thăm hỏi hiếu hỷ'
  AND NOT EXISTS (SELECT 1 FROM "LOAITHUCHI" WHERE "tenLoaiThuChi" = 'Phúng viếng');
