export function errorReference(error: unknown) {
  if (error instanceof Error && 'digest' in error && typeof error.digest === 'string') {
    return `Reference: ${error.digest}`;
  }
  return null;
}
