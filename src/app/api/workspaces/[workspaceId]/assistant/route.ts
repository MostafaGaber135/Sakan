import { assistantRequestSchema } from '@/lib/assistant';
import { rateLimitCheck } from '@/lib/rate-limits';
import { assistantEnabled, getAnthropic } from '@/server/assistant/client';
import { assistantSystem } from '@/server/assistant/prompt';
import { eventStreamResponse } from '@/server/assistant/respond';
import { openAnthropicStream, runAssistant } from '@/server/assistant/run';
import { workspaceBudget } from '@/server/assistant/usage';
import { getRouteSession } from '@/server/auth/session';
import { demoLocaleOfWorkspace, isDemoUserId } from '@/lib/demo';
import { cannedAssistantAnswer } from '@/server/demo/assistant';
import { notFoundResponse, unauthorizedResponse } from '@/server/http';
import { getLocale } from '@/server/i18n';
import { checkRateLimits } from '@/server/rate-limit';
import { getMembership } from '@/server/services/workspace';

/** Questions that need lookups can take a while. */
export const maxDuration = 60;

type RouteContext = {
  params: Promise<{ workspaceId: string }>;
};

/** Sakai only reads what this member is allowed to see. */
export async function POST(request: Request, { params }: RouteContext) {
  // Asking is a read, so demo visitors may; they get canned answers and nothing reaches Claude.
  const session = await getRouteSession(request, { demo: 'allow' });
  if (session instanceof Response) {
    return session;
  }
  const isDemo = isDemoUserId(session?.user.id);
  if (!assistantEnabled() && !isDemo) {
    return notFoundResponse();
  }
  if (!session) {
    return unauthorizedResponse();
  }
  const { workspaceId } = await params;
  const membership = await getMembership(workspaceId, session.user.id);
  if (!membership) {
    return notFoundResponse();
  }

  const parsed = assistantRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new Response('Bad request', { status: 400 });
  }
  if (isDemo) {
    const question = parsed.data.turns[parsed.data.turns.length - 1].text;
    // Answers in the workspace's language, like everything else in it.
    const locale = demoLocaleOfWorkspace(workspaceId) ?? (await getLocale());
    return eventStreamResponse(cannedAssistantAnswer(question, locale));
  }
  const limited = await checkRateLimits([rateLimitCheck('assistantQuestion', session.user.id)]);
  if (limited) {
    return new Response(limited, { status: 429 });
  }

  const now = new Date();
  const system = assistantSystem({
    name: session.user.name,
    role: membership.role,
    workspaceName: membership.workspace.name,
    locale: await getLocale(),
    now,
  });
  return eventStreamResponse(
    runAssistant({
      openStream: openAnthropicStream(getAnthropic()),
      budget: workspaceBudget(workspaceId),
      viewer: { workspaceId, userId: session.user.id, role: membership.role, now },
      system,
      turns: parsed.data.turns,
    }),
  );
}
