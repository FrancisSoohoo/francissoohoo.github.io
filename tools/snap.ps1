# The preview server once more, on a port of its own, which also saves canvas snapshots from the test scripts
# (snap() in tools/tests/lib.js) as JPEGs in tools/snaps/. Useful when the preview pane is hidden and screenshots
# come back stale. Open the page at http://localhost:5174/ for it. Only that page can send pictures: other
# websites and other computers are turned away.
# Usage: powershell -ExecutionPolicy Bypass -File tools/snap.ps1   (leave it running; Ctrl+C to stop)
param([int]$Port = 5174, [string]$OutDir = (Join-Path $PSScriptRoot 'snaps'))
New-Item -ItemType Directory -Force $OutDir | Out-Null
Write-Host "Saving snapshots to $OutDir"
& (Join-Path $PSScriptRoot 'serve.ps1') -Port $Port -SnapDir (Resolve-Path $OutDir).Path
