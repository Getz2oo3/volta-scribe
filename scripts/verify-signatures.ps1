param(
    [string]$OutputDirectory = 'release/signed',
    [string]$ExpectedPublisher = 'Brian Peterson'
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$package = Get-Content -LiteralPath (Join-Path $projectRoot 'package.json') -Raw | ConvertFrom-Json
if (-not [IO.Path]::IsPathRooted($OutputDirectory)) {
    $OutputDirectory = Join-Path $projectRoot $OutputDirectory
}
$targets = @(
    (Join-Path $OutputDirectory 'win-unpacked/VoltaScribe.exe'),
    (Join-Path $OutputDirectory "VoltaScribe-Beta-Setup-$($package.version).exe")
)
foreach ($target in $targets) {
    if (-not (Test-Path -LiteralPath $target -PathType Leaf)) {
        throw "Missing release artifact: $target"
    }
    $signature = Get-AuthenticodeSignature -LiteralPath $target
    if ($signature.Status -ne 'Valid') {
        throw "Signature verification failed for ${target}: $($signature.Status) - $($signature.StatusMessage)"
    }
    $publisher = $signature.SignerCertificate.GetNameInfo([System.Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
    if ($publisher -cne $ExpectedPublisher) {
        throw "Unexpected publisher for ${target}: $publisher"
    }
    if ($null -eq $signature.TimeStamperCertificate) {
        throw "Missing trusted timestamp: $target"
    }
    [PSCustomObject]@{
        File = $target
        Signature = $signature.Status
        Publisher = $publisher
        Timestamped = $true
        SHA256 = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
    } | Format-List
}
