import { Fragment, type ReactNode } from 'react';

/**
 * Parts of one line, such as "Fifth Settlement, New Cairo · 3 buildings · 18 units". Each part is
 * isolated, so an Arabic address inside English text (or the reverse) keeps its own word order
 * and never reorders the parts around it. Empty parts are left out.
 */
export function IsolatedParts({
  parts,
  separator = ' · ',
}: {
  parts: readonly (ReactNode | null | undefined | false)[];
  separator?: string;
}) {
  const shown = parts.filter(
    (part) => part !== null && part !== undefined && part !== false && part !== '',
  );
  return (
    <>
      {shown.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && separator}
          <bdi>{part}</bdi>
        </Fragment>
      ))}
    </>
  );
}
