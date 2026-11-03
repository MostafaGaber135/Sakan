'use client';

import { useCallback, useRef, useState, type FormEvent, type SyntheticEvent } from 'react';
import { z } from 'zod';

type FieldErrors = Record<string, string[] | undefined>;

function fieldNameOf(event: SyntheticEvent<HTMLFormElement>) {
  const target = event.target as Partial<HTMLInputElement>;
  return typeof target.name === 'string' && target.name ? target.name : null;
}

export function useFormValidation(schema: z.ZodType) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const touched = useRef(new Set<string>());

  const errorsOf = useCallback(
    (form: HTMLFormElement): FieldErrors => {
      const parsed = schema.safeParse(Object.fromEntries(new FormData(form)));
      return parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;
    },
    [schema],
  );

  const showTouched = useCallback(
    (form: HTMLFormElement) => {
      const all = errorsOf(form);
      setErrors(Object.fromEntries([...touched.current].map((name) => [name, all[name]])));
    },
    [errorsOf],
  );

  const validate = useCallback(
    (form: HTMLFormElement) => {
      const all = errorsOf(form);
      Object.keys(all).forEach((name) => touched.current.add(name));
      setErrors(all);
      return Object.keys(all).length === 0;
    },
    [errorsOf],
  );

  const reset = useCallback(() => {
    touched.current.clear();
    setErrors({});
  }, []);

  const formProps = {
    noValidate: true,
    onBlur(event: FormEvent<HTMLFormElement>) {
      const name = fieldNameOf(event);
      if (name) {
        touched.current.add(name);
        showTouched(event.currentTarget);
      }
    },
    onChange(event: FormEvent<HTMLFormElement>) {
      const name = fieldNameOf(event);
      if (name && touched.current.has(name)) {
        showTouched(event.currentTarget);
      }
    },
    onSubmit(event: FormEvent<HTMLFormElement>) {
      if (!validate(event.currentTarget)) {
        event.preventDefault();
      }
    },
  };

  function errorFor(name: string, serverErrors?: FieldErrors) {
    return errors[name]?.[0] ?? serverErrors?.[name]?.[0];
  }

  return { formProps, validate, reset, errorFor };
}
