import { AlertTriangle, Info } from 'lucide-react';
import type { Dictionary } from '@/lib/i18n';
import type { GoogleSignInProblem } from '@/lib/google-sign-in';
import { Alert } from '@/components/ui/alert';

type Props = { problem: GoogleSignInProblem; text: Dictionary['auth']['google'] };

export function GoogleSignInProblemAlert({ problem, text }: Props) {
  if (problem === 'cancelled') {
    return <Alert tone="info" icon={Info} title={text.cancelledTitle} body={text.cancelledBody} />;
  }
  if (problem === 'unverified') {
    return (
      <Alert
        tone="danger"
        icon={AlertTriangle}
        title={text.unverifiedTitle}
        body={text.unverifiedBody}
      />
    );
  }
  return (
    <Alert tone="danger" icon={AlertTriangle} title={text.failedTitle} body={text.failedBody} />
  );
}
