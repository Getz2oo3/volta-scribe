# Compiles/runs only path-selection logic. No installation, registry writes or app launch.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$compiler = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'electron-builder/Cache') -Recurse -Filter makensis.exe | Where-Object { $_.Directory.Name -eq 'Bin' } | Select-Object -First 1 -ExpandProperty FullName
if (!$compiler) { throw 'Build the desktop installer first to download the NSIS compiler.' }
$probe = Join-Path $root '.local/installer-path-check'
New-Item -ItemType Directory -Force -Path $probe | Out-Null
$include = Join-Path $root 'desktop/installer.nsh'
$binary = Join-Path $probe 'paths.exe'
$cases = @(
  @('C:\Users\Test\AppData\Local\Programs\VoltaScribe', '', 'C:\Users\Test\AppData\Local\Programs\VoltaScribe'),
  @('C:\Program Files\VoltaScribe', '', 'C:\Program Files\VoltaScribe'),
  @('C:\Users\Test\AppData\Local\Programs\Simple RolePlay', 'C:\Users\Test\AppData\Local\Programs\Simple RolePlay', 'C:\Users\Test\AppData\Local\Programs\Simple RolePlay'),
  @('C:\Program Files\Simple RolePlay', 'C:\Program Files\Simple RolePlay', 'C:\Program Files\Simple RolePlay'),
  @('D:\Apps', '', 'D:\Apps\VoltaScribe'),
  @('D:\VoltaScribe downloads\Apps', '', 'D:\VoltaScribe downloads\Apps\VoltaScribe'),
  @('D:\Custom Installed Studio', 'D:\Custom Installed Studio', 'D:\Custom Installed Studio')
)
$script = @'
!include LogicLib.nsh
!include FileFunc.nsh
!define APP_FILENAME "Simple RolePlay"
'@ + "`n!include `"$include`"`nOutFile `"$binary`"`n" + @'
!if "${APP_FILENAME}" != "VoltaScribe"
  !error "Fresh installation folder must be VoltaScribe"
!endif
Name "VoltaScribe path check"
RequestExecutionLevel user
SilentInstall silent
Section
'@
$number = 0
foreach ($case in $cases) {
  $number++
  $script += "`nStrCpy `$INSTDIR `"$($case[0])`"`nStrCpy `$R1 `"$($case[1])`"`n!insertmacro VSNormalizeInstallPath `$R1`nStrCmp `$INSTDIR `"$($case[2])`" case$number`nSetErrorLevel $number`nQuit`ncase${number}:`n"
}
$script += "`nSetErrorLevel 0`nSectionEnd`n"
$source = Join-Path $probe 'paths.nsi'
Set-Content -LiteralPath $source -Value $script -Encoding utf8
& $compiler /V2 $source
if ($LASTEXITCODE -ne 0) { throw 'Path-check compilation failed.' }
$process = Start-Process -FilePath $binary -Wait -PassThru -WindowStyle Hidden
if ($process.ExitCode -ne 0) { throw "Installer path case $($process.ExitCode) failed." }
Write-Output "All $number compiled NSIS path checks passed. No installation or registry changes performed."
