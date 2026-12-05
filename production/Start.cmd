@echo off
setlocal
title Mestari Sprite Studio - Produccion
cd /d "%~dp0" || exit /b 1
echo Mestari Sprite Studio - Iniciando el generador...
echo [%date% %time%] Inicio de Start.cmd>>"produccion.log"
if not exist "produce.py" goto incomplete
if not exist "request.json" goto incomplete
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; try { function Note($s){Write-Host $s; Add-Content -LiteralPath 'produccion.log' -Value $s -Encoding utf8}; $apps=@(); try{$apps=@(Get-AppxPackage '*OpenAI*' -ErrorAction Stop | Sort-Object Version -Descending)}catch{}; if(-not (Get-Command codex -ErrorAction SilentlyContinue)){foreach($app in $apps){$bin=Join-Path $app.InstallLocation 'app\resources'; if(Test-Path -LiteralPath (Join-Path $bin 'codex.exe')){$env:Path=$bin+';'+$env:Path;break}}}; $bins=@(foreach($app in $apps){Join-Path $app.InstallLocation 'dependencies\python\python.exe'}); $git=Get-Command git.exe -ErrorAction SilentlyContinue; if($git){$dir=(Get-Item -LiteralPath $git.Source).Directory; while($dir){if($dir.Name -eq 'dependencies'){$bins+=Join-Path $dir.FullName 'python\python.exe';break};$dir=$dir.Parent}}; $bins+=@(Get-Command py.exe,python.exe -All -ErrorAction SilentlyContinue | Where-Object {$_.Source -notlike '*\Microsoft\WindowsApps\python.exe'} | ForEach-Object Source); foreach($bin in ($bins | Select-Object -Unique)){if(Test-Path -LiteralPath $bin){& $bin -c 'import importlib.util,sys; sys.exit(0 if sys.version_info[:2] >= (3,10) and importlib.util.find_spec(''PIL'') else 1)'; if($LASTEXITCODE -eq 0){Note 'Abriendo la produccion. El avance se muestra aqui y en produccion.log.'; & $bin -u produce.py; exit $LASTEXITCODE}}}; throw 'Se necesita Python 3.10 o posterior con Pillow.' } catch {Note ('Error de inicio: '+$_.Exception.Message);exit 1}"
set "rc=%errorlevel%"
goto finish
:incomplete
echo Extrae todo el kit en una carpeta y abre Start.cmd desde esa carpeta.
echo Kit incompleto: faltan produce.py o request.json.>>"produccion.log"
set "rc=1"
:finish
echo.
echo Registro: "%~dp0produccion.log"
if not defined MESTARI_NO_PAUSE pause
exit /b %rc%
