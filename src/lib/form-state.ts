type FieldErrors = Record<string, string[] | undefined>;

export type FormState<Values = never> = {
  error?: string;
  fieldErrors?: FieldErrors;
  success?: boolean;
  message?: string;
  values?: Values;
};
