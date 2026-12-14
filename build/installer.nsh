InstallDir "$LOCALAPPDATA\Programs\${APP_FILENAME}"
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend
!macro customUnWelcomePage
  !include nsDialogs.nsh
  Var DeleteAppDataCheckbox
  Var DeleteAppDataState
  Function un.ConfirmShow
    Push $0
    Push $1
    Push $2
    Push $3
    Push $4
    FindWindow $0 "#32770" "" $HWNDPARENT
    System::Call "user32::GetDpiForWindow(p $0) i .r1"
    IntOp $2 $1 * 100
    IntOp $2 $2 / 96
    IntOp $3 $1 * 400
    IntOp $3 $3 / 96
    IntOp $4 $1 * 25
    IntOp $4 $4 / 96
    System::Call 'user32::CreateWindowExW(i ${__NSD_CheckBox_EXSTYLE}, w "${__NSD_CheckBox_CLASS}", w "Delete the application data", i ${__NSD_CheckBox_STYLE}, i 0, i r2, i r3, i r4, p r0, p 0, p 0, p 0) p .s'
    Pop $DeleteAppDataCheckbox
    SendMessage $HWNDPARENT ${WM_GETFONT} 0 0 $1
    SendMessage $DeleteAppDataCheckbox ${WM_SETFONT} $1 1
    Pop $4
    Pop $3
    Pop $2
    Pop $1
    Pop $0
  FunctionEnd
  Function un.ConfirmLeave
    SendMessage $DeleteAppDataCheckbox ${BM_GETCHECK} 0 0 $DeleteAppDataState
  FunctionEnd
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW un.ConfirmShow
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE un.ConfirmLeave
  !insertmacro MUI_UNPAGE_CONFIRM
!macroend
!macro customFinishPage
  Function StartApp
    ${if} ${isUpdated}
      StrCpy $1 "--updated"
    ${else}
      StrCpy $1 ""
    ${endif}
    ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
  FunctionEnd
  Function CreateDesktopShortcutFromFinish
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ClearErrors
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
    System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  FunctionEnd
  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  !define MUI_FINISHPAGE_SHOWREADME ""
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Create desktop shortcut"
  !define MUI_FINISHPAGE_SHOWREADME_FUNCTION CreateDesktopShortcutFromFinish
  !insertmacro MUI_PAGE_FINISH
!macroend
!macro customUnInstall
  ${ifNot} ${isKeepShortcuts}
    WinShell::UninstShortcut "$oldDesktopLink"
    Delete "$oldDesktopLink"
  ${endIf}
  ${if} $DeleteAppDataState == 1
    RMDir /r "$APPDATA\${APP_FILENAME}"
    !ifdef APP_PRODUCT_FILENAME
      RMDir /r "$APPDATA\${APP_PRODUCT_FILENAME}"
    !endif
    !ifdef APP_PACKAGE_NAME
      RMDir /r "$APPDATA\${APP_PACKAGE_NAME}"
    !endif
  ${endif}
!macroend
