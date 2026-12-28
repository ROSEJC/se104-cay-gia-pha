import { z } from 'zod';
import { personName } from '../utils/text.js';

const nullableIdSchema = z
  .string()
  .trim()
  .max(50, 'Mã định danh không được vượt quá 50 ký tự.')
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

/** Trình duyệt đã thu ảnh về khoảng 10–30 KB; giới hạn này chặn ảnh gốc gửi thẳng lên. */
const MAX_PHOTO_LENGTH = 150_000;

/** Ảnh JPEG dạng data URL (base64 của JPEG luôn bắt đầu bằng /9j/), hoặc rỗng để bỏ ảnh. */
const photoSchema = z
  .string()
  .max(MAX_PHOTO_LENGTH, 'Ảnh chân dung quá lớn. Vui lòng chọn ảnh khác.')
  .regex(
    /^(data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2})?$/,
    'Ảnh chân dung không đúng định dạng.'
  )
  .optional();

export const createMemberSchema = z.object({
  hoTen: personName,
  gioiTinh: z.enum(['Nam', 'Nữ'], {
    errorMap: () => ({ message: 'Giới tính chỉ chấp nhận "Nam" hoặc "Nữ".' }),
  }),
  ngayGioSinh: z
    .string({ required_error: 'Vui lòng nhập Ngày giờ sinh.' })
    .trim()
    .min(1, 'Ngày giờ sinh không được để trống.'),
  ngayPhatSinh: z
    .string({ required_error: 'Vui lòng nhập Ngày phát sinh quan hệ.' })
    .trim()
    .min(1, 'Ngày phát sinh quan hệ không được để trống.'),
  maQueQuan: z
    .string({ required_error: 'Vui lòng chọn Quê quán.' })
    .trim()
    .min(1, 'Quê quán không được để trống.'),
  maNgheNghiep: z
    .string({ required_error: 'Vui lòng chọn Nghề nghiệp.' })
    .trim()
    .min(1, 'Nghề nghiệp không được để trống.'),
  diaChi: z
    .string()
    .trim()
    .max(500, 'Địa chỉ không được vượt quá 500 ký tự.')
    .optional()
    .default(''),
  maThanhVienCu: nullableIdSchema,
  maLoaiQuanHe: nullableIdSchema,
  maChaMeConLai: nullableIdSchema,
  maCha: nullableIdSchema,
  maMe: nullableIdSchema,
  anhChanDung: photoSchema,
});

export const updateMemberSchema = z
  .object({
    hoTen: personName.optional(),
    gioiTinh: z
      .enum(['Nam', 'Nữ'], {
        errorMap: () => ({ message: 'Giới tính chỉ chấp nhận "Nam" hoặc "Nữ".' }),
      })
      .optional(),
    ngayGioSinh: z.string().trim().min(1, 'Ngày giờ sinh không được để trống.').optional(),
    ngayPhatSinh: z
      .string()
      .trim()
      .min(1, 'Ngày phát sinh quan hệ không được để trống.')
      .optional(),
    maQueQuan: z.string().trim().min(1, 'Quê quán không được để trống.').optional(),
    maNgheNghiep: z.string().trim().min(1, 'Nghề nghiệp không được để trống.').optional(),
    diaChi: z.string().trim().max(500, 'Địa chỉ không được vượt quá 500 ký tự.').optional(),
    maThanhVienCu: nullableIdSchema,
    maLoaiQuanHe: nullableIdSchema,
    maChaMeConLai: nullableIdSchema,
    maCha: nullableIdSchema,
    maMe: nullableIdSchema,
    anhChanDung: photoSchema,
    phienBan: z.number().int().positive().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Vui lòng cung cấp ít nhất một trường thông tin cần cập nhật.',
  });

export type CreateMemberBody = z.infer<typeof createMemberSchema>;
export type UpdateMemberBody = z.infer<typeof updateMemberSchema>;
