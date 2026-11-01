// The single result shape returned by every Server Action that backs a form or button.
// Actions return it; client components read `error`, `fieldErrors`, `message` and `values` from it.
export type FieldErrors = Record<string, string[] | undefined>;

export type FormState<Values = never> = {
  error?: string;
  fieldErrors?: FieldErrors;
  success?: boolean;
  message?: string;
  values?: Values;
};
