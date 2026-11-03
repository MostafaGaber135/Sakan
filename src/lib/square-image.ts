const AVATAR_SIZE = 512;
const OUTPUT_TYPE = 'image/png';

export function centeredSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

export async function cropToSquare(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const { x, y, side } = centeredSquare(bitmap.width, bitmap.height);
  const size = Math.min(side, AVATAR_SIZE);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.getContext('2d')?.drawImage(bitmap, x, y, side, side, 0, 0, size, size);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, OUTPUT_TYPE));
  if (!blob) {
    return file;
  }
  return new File([blob], 'avatar.png', { type: OUTPUT_TYPE });
}
