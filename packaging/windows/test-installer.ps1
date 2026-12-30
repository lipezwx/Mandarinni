# Runs the installer the way winget does: silent, then checks the app starts, then a silent uninstall.
$ErrorActionPreference = "Stop"
$uninstall = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall"
$productCode = "c9b2cf09-1c90-5082-840a-646349405008"   # electron-builder derives it from the appId; winget needs it

function Wait-For($process, $what) {
  if (-not $process.WaitForExit(120000)) { $process.Kill(); throw "$what is still waiting for something" }
  if ($process.ExitCode -ne 0) { throw "$what exited with $($process.ExitCode)" }
}

$setup = Get-Item dist\mandarinni-setup-*.exe
Wait-For (Start-Process $setup -ArgumentList "/S" -PassThru) "Setup"
$entry = Get-ItemProperty "$uninstall\$productCode"
"Installed: $($entry.DisplayName) $($entry.DisplayVersion), publisher $($entry.Publisher)"
$exe = ($entry.DisplayIcon -split ",")[0]
if (-not (Test-Path $exe)) { throw "$exe is missing" }

$app = Start-Process $exe -PassThru
Start-Sleep -Seconds 12
if ($app.HasExited) { throw "the app closed by itself with code $($app.ExitCode)" }
"The app started and stayed up"
Get-Process Mandarinni -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

$dir = Split-Path $exe
Wait-For (Start-Process "$dir\Uninstall Mandarinni.exe" -ArgumentList "/S" -PassThru) "Uninstall"
foreach ($i in 1..30) { if (-not (Test-Path "$uninstall\$productCode")) { break }; Start-Sleep -Seconds 1 }
if (Test-Path "$uninstall\$productCode") { throw "the uninstall entry is still there" }
if (Test-Path $exe) { throw "the app is still there" }
"Uninstalled cleanly"
