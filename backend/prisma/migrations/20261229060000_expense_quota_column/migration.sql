-- Định mức gắn với từng khoản chi nên là cột của LOAITHUCHI, không phải tham số chung. NULL là không có định mức.
ALTER TABLE "LOAITHUCHI" ADD COLUMN "dinhMucChi" INTEGER;

-- Mang theo định mức phúng viếng đang đặt; chưa có dòng tham số thì dùng mức mặc định trước đây.
UPDATE "LOAITHUCHI"
SET "dinhMucChi" = COALESCE((SELECT "giaTri" FROM "THAMSO" WHERE "tenThamSo" = 'DinhMucPhungVieng'), 2000000)
WHERE "phanLoai" = 'Chi'
  AND ("tenLoaiThuChi" LIKE '%phúng viếng%' OR "tenLoaiThuChi" LIKE '%PHÚNG VIẾNG%')
  AND "tenLoaiThuChi" NOT LIKE '%khen thưởng%';

DELETE FROM "THAMSO" WHERE "tenThamSo" = 'DinhMucPhungVieng';
