# Windows release signing

VoltaScribe uses Azure Artifact Signing Public Trust for public Windows releases. The certificate publisher is **Brian Peterson**, the verified individual developer. HyperDoughnut Labs remains the development brand inside About. This does not change installer identity, application-data locations or the version number.

## Azure resources

- Account: `voltascribesigning`
- Region: East US; endpoint `https://eus.codesigning.azure.net`
- Certificate profile: `voltascribe-release` (Public Trust, Program Type None)
- The signing user needs Artifact Signing Certificate Profile Signer on the profile or its containing signing account. Identity validation additionally needs Artifact Signing Identity Verifier.

These identifiers are not credentials. Never commit access tokens, private keys, client secrets, Azure CLI profiles or verification documents.

## Local prerequisites and authentication

Install PowerShell 7 (`pwsh` on PATH), Microsoft Azure CLI, the .NET 8 SDK, and the PowerShell `TrustedSigning` module (electron-builder 26 still uses that module name). The current build integration supports Azure CLI authentication through DefaultAzureCredential. Sign in as the user assigned the signing role:

```powershell
az login --tenant <your-directory-id>
az account set --subscription <your-subscription-id>
```

Restart the terminal after installing Azure CLI so `az` is on PATH. Authentication remains in the local Azure CLI profile, outside the repository and packaged application. No service-principal password is required for this workstation workflow. If authentication expires, sign in again. Remove unintended AZURE_* service-principal credentials from the build environment if another identity is taking precedence.

## Build and verify

From the main checkout:

```powershell
npm.cmd run desktop:dist:signed
```

The signed configuration extends the normal build, requires code signing, uses SHA-256 and Microsoft's RFC 3161 timestamp service, and writes to `release/signed/`. It signs the application and NSIS packaging through electron-builder, including the generated uninstaller. Signing failures fail the build; do not distribute partially built output.

The command finishes by checking the application's and installer's Authenticode status, exact publisher and presence of a timestamp, and prints SHA-256 hashes. Run the checks again independently with:

```powershell
npm.cmd run desktop:verify-signatures
```

Expected outputs for 0.5.3:

- `release/signed/VoltaScribe-Beta-Setup-0.5.3.exe`
- `release/signed/win-unpacked/VoltaScribe.exe`

`desktop:dist` and `desktop:pack` remain development packaging commands and do not select this Azure signing configuration. Do not confuse their outputs with the signed release directory. Signing does not publish, install, or upload the installer to GitHub. A valid signature does not guarantee immediate Microsoft SmartScreen reputation. Automatic updates remain unconfigured.

## References

- https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-signing-integrations
- https://www.electron.build/v26/docs/features/code-signing/code-signing-win/

## Validation status

Verified on November 5, 2026 against the active Public Trust profile in East US. TypeScript/frontend/desktop builds passed. Electron-builder signed the app, elevation helper, generated uninstaller and installer. The release verifier confirms **Valid**, publisher **Brian Peterson**, and a timestamp on the app and installer. Negative checks reject an unsigned app and a mismatched publisher.

- Installer SHA-256: `AD0B3A9913DEB6FF21739CB5B2806896498E1396EE4F00801AC968A44A57E66B`
- App SHA-256: `4BF012EDFC631A5E096CA3E02AA7F909417C5FE1AF3E5F67627207D46A855838`
- Source base: `4f517885b759fdfca02534d982468938bdf8ff9d` with signing-workflow changes; build metadata is marked modified. No application behavior changed in this signing pass.
- Local prerequisites installed: Azure CLI 2.92.0, TrustedSigning 0.5.8, .NET SDK 8.0.427. The SDK resolved the module's Sign CLI dependency restore failure. Verification uses PowerShell 7 to avoid loading incompatible modules through legacy Windows PowerShell.

The signed installer has not been installed or published in this pass. Existing unsigned artifacts remain separate. The exact hashes above identify this build; later timestamped rebuilds will have different hashes.
