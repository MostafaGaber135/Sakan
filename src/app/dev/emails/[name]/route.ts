import { EMAIL_PREVIEWS } from '@/lib/email-previews';

export async function GET(_request: Request, { params }: RouteContext<'/dev/emails/[name]'>) {
  const { name } = await params;
  const preview = EMAIL_PREVIEWS[name];
  if (process.env.NODE_ENV === 'production' || !preview) {
    return new Response('Not found', { status: 404 });
  }
  return new Response(preview.render().html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
