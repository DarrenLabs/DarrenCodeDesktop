param(
  [Parameter(Mandatory=$true)][string]$SourceDir,
  [string]$Version = "0.0.1",
  [string]$OutputDir = "dist"
)
$ErrorActionPreference = "Stop"
$SourceDir = (Resolve-Path $SourceDir).Path
if (-not (Test-Path (Join-Path $SourceDir "DarrenCode.exe"))) { throw "DarrenCode.exe not found in $SourceDir" }
New-Item -ItemType Directory -Force $OutputDir | Out-Null
$OutputDir = (Resolve-Path $OutputDir).Path

$iscc = @(
  "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
  "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) {
  Write-Host "Inno Setup not found, installing via Chocolatey"
  choco install innosetup -y --no-progress
  $iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
}
if (-not (Test-Path $iscc)) { throw "ISCC.exe not found after install attempt" }
Write-Host "ISCC: $iscc"
# Deep node_modules paths exceed MAX_PATH from the CI workspace; compile through a short junction
$short = "C:\dc-app"
if (Test-Path $short) { cmd /c rmdir $short | Out-Null }
cmd /c mklink /J $short $SourceDir | Out-Null
if (Test-Path (Join-Path $short "DarrenCode.exe")) { $SourceDir = $short; Write-Host "Source via junction: $short" }
& $iscc "/DMyAppVersion=$Version" "/DSourceDir=$SourceDir" "/DOutputDir=$OutputDir" "installer\darrencode.iss"
if ($LASTEXITCODE -ne 0) { throw "ISCC failed with exit code $LASTEXITCODE" }
$exe = Join-Path $OutputDir "DarrenCode-$Version-windows-x64-setup.exe"
if (-not (Test-Path $exe)) { throw "Installer not produced: $exe" }
Write-Host "Installer: $exe ($((Get-Item $exe).Length) bytes)"
