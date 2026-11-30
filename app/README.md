# Compañeros virtuales 1.0.10

Mascotas 3D low poly que viven sobre el escritorio de Windows: Capi constructor, Tibu, Salchicha,
Calabaza, El Pomposo, Guevito, Balli, Serpi, Murlocito y el Capi escaneado. Caminan sobre la barra de tareas,
duermen, juegan, bailan con la música, te recuerdan tomar agua y se visitan entre las compus de la casa.

## Para usarla (lo que hace ella)

1. Doble clic en `CompanerosVirtuales-Setup-1.0.10.exe` → Siguiente → Instalar.
2. Windows pide permiso una vez (es para que las compus de la casa se encuentren). Decir que **Sí**.
3. Se abre **Mis compañeros**. Ahí se escoge quién sale, se les pone ropa y se configura todo.
   Arranca sola al prender la compu. El panel se vuelve a abrir desde el iconito de Capi junto al reloj
   o con **Ctrl + Alt + P**.

## Qué trae

| Pestaña | Qué hay |
| --- | --- |
| Mis compañeros | Activar/desactivar, nombre, tamaño, personalidad, zona, volumen, ropa (moño, gorrito, lentes, bufanda y más), adoptar otra igual, llamar. |
| Recordatorios | Agua, estirarse, citas con hora, fechas especiales (cumpleaños → disfraz de fiesta). |
| Otras compus | Emparejar con código de 6 números, mandar cartitas, archivos (arrastrar y soltar) y mandar de visita a una mascota (regresa con regalo). |
| Juegos y notas | Escondidas (+3 🍪), carreras con apuesta (+5 🍪), notitas pegadas en pantalla, pomodoro. |
| Mi compu | Memoria, espacio en disco, temperaturas (procesador si Windows la comparte, tarjeta NVIDIA), días encendida. Liberar memoria, vaciar papelera y borrar temporales (siempre preguntando antes; una mascota barre 🧹). Avisos si el disco se llena, se calienta o falta memoria. **Modo gaming** (abajo). |
| Álbum | Fotos de las mascotas con marco y stickers. |
| Ajustes | Seis grupos: Lo básico, **Viven en tu PC** (3.4.0), Avisos y música, Silencio y descanso (no molestar, protector), Su día a día (saludos, rutinas, clima) y Acerca de. |

Extras automáticos: disfraces por temporada (Navidad, Día de Muertos, 15 de septiembre…), sudan cuando
el CPU va a tope, avisan cuando llega una descarga, paraguas/bufanda según el clima, comen del platito
si les pones galletas, duermen en su camita, persiguen la pelota, y en pantalla completa se esconden solas.

> **3.5.1**: se nota más que viven en tu PC: una ventana nueva despierta a alguien para que se suba, se presentan la primera vez, y en Ajustes → Viven en tu PC hay un cuadro "Lo que ven ahorita".

### 🖥️ Viven en tu PC (3.4.0)
Los compas se enteran de lo que pasa en la compu y lo usan. Todo es local (no sale nada a internet) y se prende o apaga en Ajustes > Viven en tu PC, con un interruptor general, uno por idea, "qué tan platicadores" (calladitos / normal / parlanchines) y un botón "Ver cómo se ve" para cada una:
1. **Sienten tu compu**: sudan y se abanican con el CPU a tope, se aprietan si la memoria pasa de 90 %, se ponen panzones (🍔) si el disco C: pasa de 92 % y uno se echa a descansar cuando todo está tranquilo.
2. **Batería e internet**: con batería baja tiemblan y uno sale a buscar el cargador 🔌; sin internet se asustan con una lamparita 🔦 y festejan cuando vuelve.
3. **Hora y uso**: saludan cuando se acaba de prender la compu; avisan que te pares a estirarte tras 30 a 120 min de uso seguido (5 min sin tocar nada cuentan como descanso); te reciben con "¡volviste!"; de madrugada avisan y se duermen contigo.
4. **Ventanas**: brincan al borde de arriba de tus ventanas (no maximizadas), pasean ahí, se van con ellas si las mueves y se caen si las cierras. El servicio nativo (`vigilante.exe` 1.2.0) manda solo números (`"tipo":"posiciones"`), sin títulos; con `VIGILANTE_DEPURAR=1` lista las ventanas que ve.
5. **Apps**: comentan lo que abres (navegador, Word, Excel, chats, juegos, terminal...) mirando solo el nombre del programa; en Zoom/Teams se quedan callados 45 min.
Código: `renderer/habitantes.js` (comportamientos), `src/habitat.js` (cuentas puras), `vigilante/src/ventanas_logica.rs`. Pruebas: `pruebas/habitat-test.js`, `pasos-habitat.js` (55) y `cargo test`.

### 🏠 Mi casita (3.0)
- Casa con cuatro cuartos que se abren con galletas: dormitorio (gratis), sala, cocina y sala de videojuegos. Se ve un cuarto a la vez y se pasa de uno a otro por la puerta (3.10: una sola por cuarto; un clic abre el menú "Desplazarte a…" y se arrastra para acomodarla en la pared del fondo o en la lateral) o por el plano. Los cuadros, repisas y demás cosas de pared también se pueden colgar en la pared lateral.
- Más de 39 muebles. Los muebles ya no pertenecen a un cuarto: se compran, se guardan en un baúl y se ponen donde quieras. Se giran de 45 en 45, se agrandan o achican, se apilan (taza en la mesa) y los de pared se cuelgan a la altura que quieras. Hay imán suave a paredes y vecinos (Alt lo apaga).
- Papel tapiz y pisos para cada cuarto. Las lámparas solo encienden 3 luces reales por cuarto para cuidar la tarjeta gráfica.
- Los compas que viven en casa andan de cuarto en cuarto y duermen en camas, nidos y sillones de noche.
- **Galletas ×2 (3.3.0):** todo lo que se gana vale el doble (regalo diario 10–16, misiones, pomodoro, minijuegos, puzles, chamba, horno, huerto, spa, visitas, victorias) y los topes en galletas también; los precios no cambiaron.
- Economía: regalo diario con racha, 3 misiones al día, pomodoro (con bonus), minijuegos (5 completos al día), victorias de LoL, diario de pareja, compas de chamba y horno de la cocina. Los muebles se pueden vender al 50 %. El panel "Galletas" muestra de dónde vino cada galleta de hoy.
- Datos en `vida.casa`. Los muebles del cuartito de antes se mudan solos al dormitorio, más 60 galletas de regalo por la mudanza.

### 🧠 Convivencia (2.2)
Una "IA de videojuego" sencillita (reglas, nada de IA avanzada) para que se vean más vivos:
- Si dos se topan al caminar, una pide perdón, o dice "¡quítate!" (y la otra le cede el paso brincándole por encima o se enoja y se da la vuelta), o simplemente se da la vuelta.
- A veces, en vez de chocar, brincan por encima de la otra para cruzar (si está dormida, lo hacen calladitas para no despertarla).
- Si alguien se cae justo encima de otra, la de abajo a veces grita "¡cuidado!" y se quita.
- Si dejas el cursor quieto sobre una mascota (querías hacer clic en lo que hay atrás), se hace a un lado. No se apartan si las acaricias o les haces clic, y no caminan encima de tu cursor.
- Si el cursor lleva rato quieto, una se asoma con curiosidad (sin taparlo).
Se apaga en *Ajustes → General* (dos interruptores). Código: `renderer/ia.js`; prueba: `pruebas/pasos-ia.js`.

### 🎮 Modo gaming
Cuando detecta un juego (pantalla completa, carpeta de Steam/Epic/Riot/Xbox, tarjeta de video a tope, o un juego
que marcaste a mano) hace esto y lo **deshace solito** al salir del juego:
- Las mascotas se apagan por completo (0 % de CPU/GPU) y regresan al terminar preguntando "¿ganaste?".
- Plan de energía "Alto rendimiento" (regresa al que tenías).
- Le da más prioridad al juego y menos a apps de sincronización (Drive, Dropbox…).
- Pausa OneDrive y lo vuelve a abrir al salir.
- Si la compu se apaga a la mitad, al volver a prender restaura todo.
Cada cosa se puede apagar en *Mi compu → Modo gaming*, y ahí está el botón **Quitar modo gaming ya**.

## Para David

- **Probar sin instalar:** `iniciar.bat` (necesita Node.js 20+).
- **Armar el instalador:** `crear-instalador.bat` → queda en `dist\`. Para firmarlo, pon `CSC_LINK`
  y `CSC_KEY_PASSWORD` (ver el .bat). Sin firma funciona igual, pero SmartScreen muestra
  "Windows protegió su PC" → *Más información* → *Ejecutar de todas formas*.
- **Actualizaciones automáticas:** la app revisa los *Releases* del repo público `companeros-virtuales`
  (al minuto de prender y cada 4 h), descarga en segundo plano y se instala sola, sin ventanas, cuando la
  compu lleva 10 min sin usarse y no hay juego/pantalla completa (o al apagar la compu). Luego se reabre sola.
  **Para publicar una versión nueva:** sube `version` en `package.json`, arma el instalador y en GitHub →
  *Releases* → *Draft a new release* con la etiqueta `v1.2.3` (igual a la versión) adjunta estos 3 archivos
  de `dist\`: `CompanerosVirtuales-Setup-1.2.3.exe`, `CompanerosVirtuales-Setup-1.2.3.exe.blockmap` y
  `latest.yml`. Publícalo (no como *pre-release*). O con token: `set GH_TOKEN=...` y `npm run publicar`.
  Si algún día firmas el instalador, vuelve a poner `"publisherName": "..."` en `signtoolOptions`
  (con el nombre exacto del certificado) para que solo acepte actualizaciones firmadas por ti.
- **Datos:** `%APPDATA%\Compañeros virtuales\` (ajustes.json, vida.json, logs\app.log). Fotos en
  `Imágenes\Compañeros virtuales`, archivos recibidos en `Descargas\Compañeros`.
- **Red:** solo red local. Busca con mDNS y se conecta por el puerto 47821; todo va cifrado y solo
  entre compus emparejadas con el código.
- **Pruebas:** `pruebas/` tiene la prueba de red en Node (`node pruebas/red-test.js`) y los pasos
  con capturas que usé en Linux.
