$ErrorActionPreference = "Stop"
$repo = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")
Set-Location -LiteralPath $repo

$env:PYTHON_BACKEND_URL = "http://127.0.0.1:8000"
& "C:\Program Files\nodejs\node.exe" "node_modules/next/dist/bin/next" "dev" "-p" "3000"

