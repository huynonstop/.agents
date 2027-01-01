#!/bin/bash
# Kept so old references keep working; the symlinks now come from ~/.agents/registry/*.json.
exec node "$HOME/.agents/apps/agent-registry/agents.mjs" sync "$@"
