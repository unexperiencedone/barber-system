#!/bin/sh
# Run the Supabase CLI with the repo-root .env loaded (Google keys, SMS token placeholders).
set -e
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
if [ -f "$ROOT/.env" ]; then set -a; . "$ROOT/.env"; set +a; fi
: "${SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID:=}"
: "${SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET:=}"
: "${SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN:=local-dev-placeholder}"
export SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN
cd "$(dirname "$0")/.."
exec ./node_modules/.bin/supabase "$@"
