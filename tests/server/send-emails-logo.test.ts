import { afterAll, describe, expect, it, vi } from 'vitest';
import { emailLogoUrl } from '@/lib/email-layout';

type SentPayload = { to: string; html?: string; attachments?: { contentId: string }[] };
const sent: SentPayload[] = [];

vi.mock('resend', () => ({
  Resend: class {
    emails = {
      send: async (payload: SentPayload) => {
        sent.push(payload);
        return { error: null };
      },
    };
    batch = {
      send: async () => {
        throw new Error('batch sends cannot carry the logo');
      },
    };
  },
}));
vi.mock('next/server', () => ({ after: () => undefined }));
vi.stubEnv('RESEND_API_KEY', 're_test_only');

const { sendEmails } = await import('@/server/email');

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('sendEmails', () => {
  it('sends each email on its own with the logo inside', async () => {
    const html = `<img src="${emailLogoUrl()}" alt="Sakan"> Water cut on Tuesday`;

    const tally = await sendEmails([
      { to: 'laila@test.com', subject: 'Water cut', text: 'Water cut', html },
      { to: 'omar@test.com', subject: 'Water cut', text: 'Water cut', html },
    ]);

    expect(tally).toEqual({ sent: 2, failed: 0 });
    expect(sent.map((payload) => payload.to)).toEqual(['laila@test.com', 'omar@test.com']);
    for (const payload of sent) {
      expect(payload.html).toContain('cid:sakan-logo');
      expect(payload.attachments).toEqual([expect.objectContaining({ contentId: 'sakan-logo' })]);
    }
  });
});
