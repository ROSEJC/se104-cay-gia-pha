-- YC1: ảnh chân dung (data URL JPEG đã thu nhỏ, rỗng khi chưa có ảnh).
ALTER TABLE "THANHVIEN" ADD COLUMN "anhChanDung" TEXT NOT NULL DEFAULT '';
-- YC10: số lần hồ sơ được sửa, để phát hiện hai người cùng sửa một hồ sơ.
ALTER TABLE "THANHVIEN" ADD COLUMN "phienBan" INTEGER NOT NULL DEFAULT 1;
