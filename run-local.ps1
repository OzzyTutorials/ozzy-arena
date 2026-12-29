# Sync source from Google Drive (H:) to fast local NTFS and start Ozzy Tutorials Arena
$src = "h:\My Drive\Ozzy Tutorials\ozzy-arena"
$dst = "C:\Users\azmat.hussain\dev\ozzy-arena"

New-Item -ItemType Directory -Force -Path $dst | Out-Null
robocopy $src $dst /MIR /XD node_modules .next | Out-Null
Set-Location $dst

if (-not (Test-Path "$dst\node_modules\next\dist\bin\next")) {
  npm install --no-audit --no-fund
}

Write-Host "Starting Ozzy Tutorials Arena on http://localhost:3000 ..." -ForegroundColor Cyan
npm run dev
