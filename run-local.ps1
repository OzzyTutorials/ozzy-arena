# Run this checkout in place. Never mirror another directory over it.
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
  if (-not (Test-Path -LiteralPath 'node_modules/next/dist/bin/next')) {
    throw 'Missing local dependencies. Install the project dependencies before starting Arena.'
  }
  npm run dev -- --hostname 127.0.0.1
  if ($LASTEXITCODE -ne 0) { throw "Next.js exited with status $LASTEXITCODE" }
} finally {
  Pop-Location
}
