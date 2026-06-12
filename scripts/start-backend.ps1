$ErrorActionPreference = "Stop"
$repo = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")
Set-Location -LiteralPath $repo

$python = (Get-Command python.exe).Source
& $python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000

