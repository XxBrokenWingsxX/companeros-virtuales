Versión 3.0.1 (vigilante nuevo, por dentro):
- La app vigila Windows (pantalla completa, qué app está al frente, qué suena y las ventanas de mensajes) con un programita nativo de 322 KB en lugar de PowerShell. Gasta unas 6 veces menos memoria (16 MB contra 94 MB) y bastante menos procesador, y se cae mucho menos.
- Si por algo el programita nuevo no arranca, la app usa sola el vigilante de antes.
- Si la otra compu de la casa está apagada, ya no la llama cada 15 segundos: espera cada vez más (hasta 10 minutos) y vuelve a intentar en cuanto reaparece en la red. La bitácora ya no se llena de avisos repetidos.
