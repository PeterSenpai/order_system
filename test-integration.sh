#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Its own project name, so the containers of ./start.sh are left alone.
compose() {
  docker compose -p order_system_test -f docker-compose.test.yml "$@"
}

# Remove the test database when the tests are done, passed or not.
trap 'compose down --volumes >/dev/null 2>&1' EXIT

compose up --detach --wait

# One file at a time: the test files share the database.
node --test --test-concurrency=1 "tests/integration/**/*.test.js"
