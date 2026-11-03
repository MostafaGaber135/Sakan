export async function readUploadedBytes(formData: FormData, field: string) {
  const file = formData.get(field);
  if (!(file instanceof File)) {
    return null;
  }
  return new Uint8Array(await file.arrayBuffer());
}
