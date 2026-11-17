import 'server-only';
import Anthropic from '@anthropic-ai/sdk';

export function assistantEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | undefined;

export function getAnthropic() {
  client ??= new Anthropic();
  return client;
}
