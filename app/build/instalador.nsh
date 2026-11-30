; Extras del instalador de Compañeros virtuales.
; Abre el firewall de Windows SOLO para esta app, para que las compus de la casa se encuentren
; (las conexiones igual necesitan el código de emparejamiento). Windows pide permiso una vez.
; En las actualizaciones automáticas (silenciosas) NO se vuelve a pedir: la regla ya existe y la ruta es la misma.

!macro customInstall
  ${ifNot} ${isUpdated}
    ExecShell "runas" "$SYSDIR\netsh.exe" 'advfirewall firewall add rule name="Companeros virtuales" dir=in action=allow program="$INSTDIR\${APP_EXECUTABLE_FILENAME}" profile=private,public enable=yes' SW_HIDE
  ${endIf}
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    ExecShell "runas" "$SYSDIR\netsh.exe" 'advfirewall firewall delete rule name="Companeros virtuales"' SW_HIDE
  ${endIf}
!macroend
