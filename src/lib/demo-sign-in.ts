/** Why the demo buttons sent the visitor back to the sign-in page. */
export const DEMO_SIGN_IN_ERROR_PARAM = 'demo-error';

export type DemoSignInProblem = 'unavailable' | 'busy';

export function demoSignInProblem(value: string | null | undefined): DemoSignInProblem | null {
  return value === 'unavailable' || value === 'busy' ? value : null;
}
