import { notFound } from 'next/navigation';
import { EMAIL_PREVIEWS } from '@/lib/email-previews';
import { Card, CardHeader } from '@/components/ui/card';

export default function EmailPreviewsPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }
  return (
    <main className="mx-auto flex w-full max-w-160 flex-col gap-6 px-4 py-10">
      <Card>
        <CardHeader title="Email templates" aside="Development only" />
        <ul className="flex flex-col p-2">
          {Object.entries(EMAIL_PREVIEWS).map(([name, preview]) => (
            <li key={name}>
              <a
                href={`/dev/emails/${name}`}
                target="_blank"
                className="flex justify-between rounded-sm px-3 py-2.5 no-underline hover:bg-surface-2"
              >
                <span>{preview.label}</span>
                <span className="text-sm text-text-3">{preview.render().subject}</span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
