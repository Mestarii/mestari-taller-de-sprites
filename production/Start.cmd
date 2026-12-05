@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $apps=@(Get-AppxPackage '*OpenAI*' | Where-Object InstallLocation | Sort-Object Version -Descending); if (-not (Get-Command codex -ErrorAction SilentlyContinue)) { foreach ($app in $apps) { $bin=Join-Path $app.InstallLocation 'app\resources'; if (Test-Path -LiteralPath (Join-Path $bin 'codex.exe')) { $env:Path=$bin+';'+$env:Path; break } } }; $bins=@(foreach ($app in $apps) { Join-Path $app.InstallLocation 'dependencies\python\python.exe' }); $bins+=@(Get-Command py.exe,python.exe -All -ErrorAction SilentlyContinue | Where-Object { $_.Source -notlike '*\Microsoft\WindowsApps\python.exe' } | ForEach-Object Source); foreach ($bin in $bins) { if (Test-Path -LiteralPath $bin) { & $bin -c 'import PIL; import sys; sys.exit(sys.version_info[:2] < (3,10))' 2>$null; if ($LASTEXITCODE -eq 0) { & $bin -u produce.py; exit $LASTEXITCODE } } }; Write-Host 'Python 3.10+ with Pillow is required. Open this kit in Codex or install Python and Pillow.'; exit 1"
pause

