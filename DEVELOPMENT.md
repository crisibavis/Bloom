# Adaptación individual de Bloom

El código y la base de la aplicación original se mantienen por separado. Se reutilizan las reglas de fechas, estados, tipologías y normalización de texto, las fuentes y el recurso visual. La adaptación usa IndexedDB y un HTML autocontenido. El lanzador loopback ofrece un origen estable en equipos cuyo navegador bloquea los archivos locales.

## Datos y publicación

La migración consulta las tablas de trabajo en una sola sentencia de lectura y mantiene identificadores originales y relaciones. Excluye contraseñas, sesiones, claves de servidor e infraestructura de autenticación. La selección de publicación se proyecta en un modelo separado con identificadores de consulta y lista cerrada de campos e indicadores. Vista previa, HTML y Excel parten de la misma proyección. Los archivos generados no se suben de forma automática.

La persistencia comprueba la revisión en una transacción de IndexedDB. Una pestaña que parte de una revisión antigua avisa y conserva la posibilidad de descargar su borrador. Las instantáneas y el estado se guardan en la misma transacción. Las copias cifradas usan PBKDF2 con SHA-256, sal aleatoria, 600 000 iteraciones y AES-GCM de 256 bits con un IV aleatorio.

## Verificación

Se verificó en Chromium la carga de la instantánea de 19 acciones y 232 tareas, el guardado tras recargar, la selección y revisión antes de generar, la exclusión de datos privados en los archivos, la apertura de copias cifradas y la navegación del visor en 1440 y 390 píxeles. La política del Chromium administrado bloqueó las URLs de archivo; las pruebas se realizaron en loopback. GitHub Pages y el tenant corporativo no se modificaron.

El lanzador se comprobó en 127.0.0.1, incluida la denegación de rutas privadas. Se verificaron la importación real de Excel y CSV en móvil y la lectura del libro de SharePoint con sus cuatro hojas y filtros. Se comparó la copia privada con todas las tablas de trabajo de la base original. El lanzador Windows para PowerShell requiere comprobación en un equipo Windows.
