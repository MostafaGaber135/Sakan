'use client';

import {
  startTransition,
  useCallback,
  useRef,
  useState,
  type FormEvent,
  type SyntheticEvent,
} from 'react';
import { z } from 'zod';

type FieldErrors = Record<string, string[] | undefined>;

/** The field an event came from: its name, or `data-field` when a hidden input holds the value. */
function fieldNameOf(event: SyntheticEvent<HTMLFormElement>) {
  const target = event.target as Partial<HTMLInputElement>;
  if (typeof target.name === 'string' && target.name) {
    return target.name;
  }
  return target.dataset?.field || null;
}

/**
 * Pass `submit` (the action from useActionState) to send the form without React's automatic
 * reset, so a refused submission keeps what was typed. The form must then clear itself on success.
 */
export function useFormValidation(schema: z.ZodType, submit?: (formData: FormData) => void) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const touched = useRef(new Set<string>());
  // The last server answer is about what was sent; once a field is edited, or the form is
  // closed, its old server error no longer applies until the next submission.
  const [editedSinceSubmit, setEditedSinceSubmit] = useState<ReadonlySet<string>>(new Set());
  const [serverErrorsHidden, setServerErrorsHidden] = useState(false);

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
    setServerErrorsHidden(true);
  }, []);

  const markEdited = (name: string) => {
    if (!editedSinceSubmit.has(name)) {
      setEditedSinceSubmit(new Set(editedSinceSubmit).add(name));
    }
  };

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
      if (name) {
        markEdited(name);
      }
      if (name && touched.current.has(name)) {
        showTouched(event.currentTarget);
      }
    },
    // Capture runs even when a form brings its own onSubmit, so the next answer always shows.
    onSubmitCapture() {
      setEditedSinceSubmit(new Set());
      setServerErrorsHidden(false);
    },
    onSubmit(event: FormEvent<HTMLFormElement>) {
      const form = event.currentTarget;
      if (!validate(form)) {
        event.preventDefault();
        return;
      }
      if (submit) {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const formData = new FormData(form, submitter);
        startTransition(() => submit(formData));
      }
    },
  };

  function errorFor(name: string, serverErrors?: FieldErrors) {
    const serverError =
      serverErrorsHidden || editedSinceSubmit.has(name) ? undefined : serverErrors?.[name]?.[0];
    return errors[name]?.[0] ?? serverError;
  }

  /** A server message about the whole form, hidden once the form is closed or edited. */
  function formError(serverError?: string) {
    return serverErrorsHidden || editedSinceSubmit.size > 0 ? undefined : serverError;
  }

  return { formProps, validate, reset, errorFor, formError };
}
