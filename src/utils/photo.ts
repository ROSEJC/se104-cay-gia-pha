/** Cạnh của ảnh chân dung khi lưu: đủ nét ở chỗ hiện to nhất, mà mỗi ảnh chỉ khoảng 10–30 KB. */
const PHOTO_SIZE = 320;

/**
 * Cắt ảnh thành hình vuông rồi thu nhỏ ngay trên trình duyệt. Ảnh dọc thì lấy phần lệch lên trên,
 * vì mặt người thường ở đó. Vẽ lại ảnh cũng bỏ luôn nơi chụp, ngày chụp có trong tệp gốc.
 */
export async function readPortrait(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  const context = canvas.getContext('2d')!;
  // JPEG không có nền trong suốt
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) * 0.2,
    side,
    side,
    0,
    0,
    PHOTO_SIZE,
    PHOTO_SIZE
  );
  image.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}
