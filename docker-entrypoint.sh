#!/bin/sh
set -e

echo "→ Starting application..."
export TS_NODE_TRANSPILE_ONLY=true
exec pnpm start
