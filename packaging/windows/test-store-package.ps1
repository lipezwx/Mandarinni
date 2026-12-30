# Installs the Microsoft Store package, starts it and removes it. Needs an administrator shell.
# The Store signs the real thing; here a throwaway certificate signs a copy.
param([string]$Identity, [string]$Publisher)
$ErrorActionPreference = "Stop"
$copy = "dist\test.appx"
Copy-Item dist\mandarinni-store-x64.appx $copy -Force
$signtool = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\signtool.exe" |
  Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
$cert = New-SelfSignedCertificate -Type Custom -Subject $Publisher -KeyUsage DigitalSignature -CertStoreLocation Cert:\CurrentUser\My `
  -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
Export-Certificate -Cert $cert -FilePath dist\test.cer | Out-Null
Import-Certificate -FilePath dist\test.cer -CertStoreLocation Cert:\LocalMachine\TrustedPeople | Out-Null
& $signtool sign /fd SHA256 /sha1 $cert.Thumbprint $copy
if ($LASTEXITCODE -ne 0) { throw "signtool failed" }
Add-AppxPackage $copy
$pkg = Get-AppxPackage -Name $Identity
try {
  Start-Process "shell:AppsFolder\$($pkg.PackageFamilyName)!Mandarinni"
  Start-Sleep -Seconds 12
  $app = Get-Process Mandarinni -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$($pkg.InstallLocation)\*" }
  if (-not $app) { throw "the installed package did not start, or closed by itself" }
  "Installed as $($pkg.PackageFullName), started and stayed up"
  $app | Stop-Process -Force -ErrorAction SilentlyContinue
} finally {
  Start-Sleep -Seconds 2
  Remove-AppxPackage $pkg.PackageFullName
  Remove-Item $copy, dist\test.cer -ErrorAction SilentlyContinue
}
