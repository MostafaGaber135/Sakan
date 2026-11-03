// Reads an uploaded file out of submitted form data as raw bytes for validation and storage.
// Returns null when the field holds no file, so each action decides what a missing upload means.
export async function readUploadedBytes(formData: FormData, field: string) {
  const file = formData.get(field);
  if (!(file instanceof File)) {
    return null;
  }
  return new Uint8Array(await file.arrayBuffer());
}
