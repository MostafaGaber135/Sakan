#!/usr/bin/env sh
exec pnpm exec dotenv run -f .env.test --override -- env BETTER_AUTH_URL=http://localhost:3100 RESEND_API_KEY= EMAIL_LOG_BODIES=true CRON_SECRET=e2e-only ANTHROPIC_API_KEY=e2e-unused DEMO_ENABLED=true pnpm exec next start -p 3100
