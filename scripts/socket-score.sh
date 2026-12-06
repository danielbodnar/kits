#!/bin/sh
# Score npm packages with Socket before installing them, and print one line per package.
#
# Each call costs 100 units of the org's Socket API quota, so a package that already has a
# successful saved score is not scored again. A failed call (quota, network) is saved too
# and retried on the next run.
#
# Inputs:  one or more name@exact-version arguments (scoped names work: @scope/pkg@1.2.3)
# Output:  .tmp/socket-scores/<name>_<version>.json (raw CLI output, `/` and `@` in the
#          name replaced by `_`); a line per package on stdout:
#          name@version  supplyChain maintenance quality vulnerability license  [LOW]
#          LOW marks any of the five scores under 90. Self scores, not transitive.
# Needs:   socket (authenticated), jq, sed
# Run:     sh scripts/socket-score.sh hono@4.13.23 ai@7.1.0
set -eu
cd "$(dirname "$0")/.."
mkdir -p .tmp/socket-scores

for spec in "$@"; do
	name=${spec%@*}
	ver=${spec##*@}
	file=.tmp/socket-scores/$(printf '%s_%s' "$name" "$ver" | tr '/@' '__').json
	if ! [ -s "$file" ] || ! sed -n '/^{/,$p' "$file" | jq -e '.ok' >/dev/null 2>&1; then
		socket package score npm "$name@$ver" --json >"$file" 2>&1 || true
	fi
	sed -n '/^{/,$p' "$file" | jq -r --arg spec "$spec" '
		if .ok then
			.data.self.score as $s
			| [$s.supplyChain, $s.maintenance, $s.quality, $s.vulnerability, $s.license] as $v
			| "\($spec)\t\($v | map(tostring) | join(" "))\t\(if ($v | min) < 90 then "LOW" else "" end)\t\([.data.self.alerts[]? | select(.severity != "low") | "\(.severity):\(.name)"] | join(","))"
		else "\($spec)\tERROR \(.cause // .message)" end'
done
