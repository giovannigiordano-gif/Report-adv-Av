#!/usr/bin/env bash
# Deploy di produzione su Vercel. Richiede VERCEL_TOKEN (https://vercel.com/account/tokens).
set -euo pipefail
: "${VERCEL_TOKEN:?Imposta VERCEL_TOKEN}"
npx --yes vercel@latest pull --yes --environment=production --token "$VERCEL_TOKEN" || true
npx --yes vercel@latest deploy --prod --yes --token "$VERCEL_TOKEN"
