import { describe, expect, it } from 'vitest';
import { emailLogoUrl } from '@/lib/email-layout';
import { withInlineLogo } from '@/server/email';

describe('withInlineLogo', () => {
  it('points the logo at an inline image and attaches it', () => {
    const payload = withInlineLogo({
      from: 'Sakan <a@b.c>',
      to: 'x@y.z',
      subject: 'Confirm',
      text: 'Code 123456',
      html: `<img src="${emailLogoUrl()}" alt="Sakan">`,
    });

    expect(payload).toMatchObject({
      html: '<img src="cid:sakan-logo" alt="Sakan">',
      attachments: [expect.objectContaining({ contentId: 'sakan-logo', contentType: 'image/png' })],
    });
  });

  it('leaves an email without the logo untouched', () => {
    const payload = withInlineLogo({ from: 'f', to: 't', subject: 's', text: 'plain' });

    expect(payload).toEqual({ from: 'f', to: 't', subject: 's', text: 'plain' });
  });
});
