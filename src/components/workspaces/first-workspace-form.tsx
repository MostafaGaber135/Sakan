'use client';

import { useActionState } from 'react';
import { Building2 } from 'lucide-react';
import { firstWorkspaceSchema } from '@/lib/validators/workspace';
import { createFirstWorkspaceAction, type WorkspaceFormState } from '@/server/actions/workspace';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFormValidation } from '@/components/ui/use-form-validation';

const INITIAL_STATE: WorkspaceFormState = {};

export function FirstWorkspaceForm() {
  const [state, formAction, pending] = useActionState(createFirstWorkspaceAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(firstWorkspaceSchema);
  const text = useDictionary().workspaces.onboarding;

  return (
    <form action={formAction} {...formProps} className="flex flex-col gap-6">
      <Field label={text.nameLabel} error={errorFor('name', state.fieldErrors)}>
        <Input
          name="name"
          autoComplete="organization"
          placeholder={text.namePlaceholder}
          defaultValue={state.values?.name}
          minLength={2}
          maxLength={100}
          required
          autoFocus
        />
      </Field>
      {/* Disabled while it saves; the server also turns a second submit into the same workspace. */}
      <Button type="submit" variant="primary" size="lg" block icon={Building2} loading={pending}>
        {text.create}
      </Button>
    </form>
  );
}
