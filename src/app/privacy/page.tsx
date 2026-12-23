import type { Metadata } from 'next';
import Link from 'next/link';
import { HOME_PATH } from '@/lib/paths';
import { Brand } from '@/components/shell/brand';
import { LanguageSwitch } from '@/components/i18n/language-switch';
import { getDictionary } from '@/server/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  return { title: `${dictionary.privacy.metaTitle} · ${dictionary.common.brand}` };
}

/** Public on purpose: people read it before they have an account. */
export default async function PrivacyPage() {
  const dictionary = await getDictionary();
  const text = dictionary.privacy;
  const brand = dictionary.common.brand;

  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5 md:px-8 md:py-6">
        <Brand name={brand} />
        <LanguageSwitch />
      </header>
      <main className="mx-auto max-w-3xl px-6 page-bottom md:px-8">
        <article className="rounded-lg border border-border bg-surface px-6 py-8 md:px-10 md:py-10">
          <h1 className="text-2xl font-semibold tracking-[-0.01em] text-text">{text.title}</h1>
          <p className="mt-2 text-sm text-text-3">{text.updated}</p>
          <p className="mt-6 leading-7 text-text-2">{text.intro}</p>

          <nav aria-label={text.contents} className="mt-8 rounded-md bg-surface-2 px-5 py-4">
            <h2 className="text-sm font-semibold text-text">{text.contents}</h2>
            <ol className="mt-2 list-decimal space-y-1 ps-5 text-sm">
              {text.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="text-accent-text hover:underline">
                    {section.title}
                  </a>
                </li>
              ))}
              <li>
                <a href="#contact" className="text-accent-text hover:underline">
                  {text.contactTitle}
                </a>
              </li>
            </ol>
          </nav>

          {text.sections.map((section) => (
            <section key={section.id} id={section.id} className="mt-10 scroll-mt-6">
              <h2 className="text-lg font-semibold text-text">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-3 leading-7 text-text-2">
                  {paragraph}
                </p>
              ))}
              {section.items && (
                <ul className="mt-3 list-disc space-y-2 ps-5 leading-7 text-text-2">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section id="contact" className="mt-10 scroll-mt-6">
            <h2 className="text-lg font-semibold text-text">{text.contactTitle}</h2>
            <p className="mt-3 leading-7 text-text-2">
              {text.contactBody}{' '}
              <a
                href={`mailto:${text.contactEmail}`}
                dir="ltr"
                className="latin-digits text-accent-text hover:underline"
              >
                {text.contactEmail}
              </a>
            </p>
          </section>
        </article>
        <p className="mt-6 text-center text-sm">
          <Link href={HOME_PATH} className="text-accent-text hover:underline">
            {text.back}
          </Link>
        </p>
      </main>
    </div>
  );
}
