# Keep the public directory name explicit, independent of executable naming.
# Registry identity and existing installation locations remain unchanged.
!undef APP_FILENAME
!define APP_FILENAME "VoltaScribe"

# Preserve an existing registered location exactly. The stock directory-page
# sanitizer would otherwise append VoltaScribe to an older Simple RolePlay path.
!macro VSNormalizeInstallPath registeredPath
  ${If} $INSTDIR != ${registeredPath}
    ${GetFileName} "$INSTDIR" $R0
    ${If} $R0 != "${APP_FILENAME}"
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${EndIf}
  ${EndIf}
!macroend

!macro customPageAfterChangeDir
  !undef MUI_PAGE_CUSTOMFUNCTION_PRE
  !define MUI_PAGE_CUSTOMFUNCTION_PRE VSInstFilesPre
  Function VSInstFilesPre
    ReadRegStr $R1 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" InstallLocation
    !insertmacro VSNormalizeInstallPath $R1
    ${If} $INSTDIR != $R1
      # Keep the stock page callback referenced (NSIS treats dead-code warnings
      # as errors). The fresh/custom path now already has the correct suffix.
      Call instFilesPre
    ${EndIf}
  FunctionEnd
!macroend
