# Bloom Workspace y Bloom Visor

Bloom Workspace es tu aplicación individual. Bloom Visor es una copia de consulta que se genera cuando eliges qué compartir. La edición y la publicación funcionan sin contratar infraestructura. GitHub Pages o SharePoint alojan únicamente el archivo que decidas publicar.

## 1. Abrir Bloom e incorporar los datos actuales

1. Descarga el ZIP de la aplicación y el archivo aparte **Bloom-Migracion-PRIVADA.json**. Descomprime el ZIP en una carpeta local de trabajo. Guarda el JSON en una ubicación privada, separada de cualquier repositorio o biblioteca compartida. El JSON contiene datos de trabajo sin cifrar para la primera importación.
2. En Windows, haz doble clic en **Abrir-Bloom-Windows.cmd**. Abre Bloom en el navegador en `http://127.0.0.1:8876` y deja abierta la ventana del lanzador mientras trabajas. Usa Python 3 si está disponible y PowerShell como alternativa. Desde macOS o Linux, ejecuta `python3 Abrir-Bloom.py` en la carpeta extraída. El puerto solo escucha en tu equipo y el lanzador solo entrega la aplicación. Si tu equipo ya permite IndexedDB al abrir archivos locales, también puedes abrir directamente **dist/Bloom-Workspace.html**. La política del navegador corporativo puede bloquear esa modalidad.
3. En **Copias y datos → Importar copia privada o migración**, selecciona **Bloom-Migracion-PRIVADA.json**. Verás **19 acciones, 232 tareas y 16 tipologías** de la instantánea original. Pulsa **Importar copia** y comprueba el estado **Guardado en este dispositivo**. Vuelve a **Planificación** para consultar las acciones y a **Mis tareas** para comprobar las tareas.
4. Abre siempre la misma dirección en el mismo navegador y perfil. IndexedDB se separa por origen, de modo que usar el archivo directo y usar el lanzador crea espacios distintos. Recurre a una exportación e importación privada para cambiar de navegador, equipo u origen.

Los identificadores, las fechas, las áreas, subáreas, series, territorios, presupuestos, fondos, descripciones, tareas, checklists e historial se conservan en la copia privada. El proyecto original y su base siguen disponibles por separado. La migración es una instantánea del momento de descarga y las dos aplicaciones evolucionan de forma independiente. Una nueva importación sustituye el estado actual y guarda el anterior como instantánea local. En el proyecto original puedes volver a preparar una copia con el script de lectura `migration/exportar.py` si tienes acceso a su contenedor PostgreSQL.

### Guardado y recuperación

- Las ediciones válidas de un registro existente se guardan automáticamente. Al crear un registro, confirma el alta con su botón **Crear** o **Guardar**. Espera al indicador de guardado antes de cerrar.
- **Copias y datos** conserva hasta 12 estados anteriores en IndexedDB, con instantáneas periódicas y antes de restaurar, importar y realizar varios cambios irreversibles.
- Para protegerte ante la pérdida del perfil o del equipo, descarga periódicamente una **copia cifrada** con una contraseña de al menos 14 caracteres. Guarda la contraseña por separado. Para recuperar una copia, abre el JSON, escribe la contraseña y revisa los totales antes de importar. Una copia sin cifrar es útil para traslados autorizados y debe manejarse como un archivo privado.
- IndexedDB utiliza la protección del perfil y del equipo. Usa un perfil propio y la protección de dispositivo que ya tenga tu organización. Las instantáneas internas se pierden si borras el almacenamiento del navegador. La copia cifrada descargada se conserva donde la guardes.

## 2. Generar y revisar el visor

1. Abre **Publicar visor**. Usa los filtros para localizar acciones y marca cada acción que quieras compartir. Puedes escribir un título alternativo si el nombre interno contiene información que deba quedarse en el Workspace.
2. Marca **Incluir áreas**, **Incluir territorios** o **Incluir tipologías y colores** si quieres que aparezcan esas dimensiones y sus filtros. Las fechas y el estado aparecen para cada acción seleccionada. Marca individualmente las mediciones de resultados que quieras añadir. Solo se ofrecen indicadores numéricos de marketing sin presupuesto, importe en euros ni referencias comerciales.
3. Pulsa **Previsualizar visor** y revisa el calendario, la planificación y los resultados. Confirma la revisión y pulsa **Generar versión de consulta**. La fecha y hora del visor corresponden a esta generación y se muestran en la hora de Madrid.
4. Descarga **index.html** para el visor web y **Bloom-Visor.xlsx** si vas a usar la variante de SharePoint y Excel para la Web. Ambos corresponden a la misma selección revisada. Bloom recupera la última selección confirmada en la siguiente publicación. Revísala, genera otra versión y reemplaza el archivo en la misma ubicación.

La generación usa una lista fija de campos publicables. Las descripciones, notas, presupuestos, fondos de co-marketing, comentarios, documentos, tareas, contactos, claves y los registros que no marques quedan fuera del archivo. Revisa también los títulos y los nombres de áreas o tipologías que decidas compartir. El visor HTML permite abrir fichas, cambiar entre vistas del calendario, buscar y usar filtros de fechas, áreas, territorios, tipologías y estados. Las lecturas de resultados respetan los filtros activos. Puedes imprimir la vista de resultados desde el navegador.

## 3. GitHub Pages para información pública

1. En GitHub, crea un repositorio público dedicado al visor. Usa la rama que elijas como fuente y carga únicamente el **index.html** generado en la raíz.
2. Abre **Settings → Pages → Build and deployment**. Selecciona **Deploy from a branch**, elige la rama y **/ (root)** y guarda.
3. Copia el enlace que aparece en **Settings → Pages**. Abre la URL y comprueba la fecha de actualización y una acción elegida. Cualquiera que tenga acceso a un sitio público puede leer el visor y copiar su contenido.
4. Para actualizar, reemplaza **index.html** en la misma rama y ruta. Mantén el nombre del archivo y el repositorio. La URL permanece igual tras cada despliegue. Los archivos que subas a un repositorio público pueden quedar en el historial incluso cuando actualices el visor.

Sube exclusivamente el HTML del visor. El ZIP del Workspace, el JSON de migración y las copias privadas son archivos de trabajo. [Configurar la fuente de publicación de GitHub Pages](https://docs.github.com/es/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 4. SharePoint para las personas autorizadas

La opción más simple con Microsoft 365 es publicar **Bloom-Visor.xlsx** en una biblioteca corporativa y abrirlo en Excel para la Web. Incluye cuadrículas por mes, planificación e indicadores con filtros de columna y una pestaña de resumen con la fecha de publicación. La cuadrícula de Excel no tiene el mismo comportamiento que el calendario HTML.

1. Abre una biblioteca de un sitio donde puedas administrar el acceso. Comprueba los permisos existentes de la biblioteca o carpeta para evitar que una audiencia más amplia conserve acceso por herencia.
2. Sube **Bloom-Visor.xlsx**. En **Compartir → Configuración del vínculo**, elige **Personas específicas** y **Puede ver**. Añade solo a los destinatarios autorizados. Si la organización ofrece **Bloquear descarga** y lo necesitas, actívalo.
3. Abre **Administrar acceso** y verifica el vínculo y los permisos vigentes. Pide a una persona autorizada que compruebe el acceso y comprueba con una cuenta sin permiso que el enlace no abre el archivo.
4. En publicaciones posteriores, sube otro **Bloom-Visor.xlsx** a la misma biblioteca y carpeta y selecciona **Reemplazar**. Conserva el archivo en esa ubicación en vez de eliminarlo y crear otro. Reutiliza el vínculo anterior y comprueba fecha y permisos tras el primer reemplazo.

SharePoint Online puede descargar un HTML subido o impedir la ejecución de su JavaScript. Puedes guardar el visor HTML en una biblioteca restringida y abrir una copia local si la política de la organización permite descargar y ejecutar archivos HTML. Para incrustar el visor HTML completo en una página corporativa con inicio de sesión de Microsoft, TI tendría que confirmar una vía aprobada como SharePoint Framework y desplegar una integración específica. Este paquete incluye la variante Excel y el HTML autocontenido, con las limitaciones de cada formato. Valida en vuestro sitio las opciones de permisos, Excel para la Web, filtros en modo lectura y reemplazo de archivos. [Compartir archivos de SharePoint](https://support.microsoft.com/en-us/office/share-sharepoint-files-or-folders-1fe37332-0f9a-4719-970e-d2578da4941c) · [SharePoint Framework](https://learn.microsoft.com/es-es/sharepoint/dev/spfx/sharepoint-framework-overview)

Los permisos de consulta los aplica SharePoint. El visor carece de controles de edición, usuarios propios y conexiones al Workspace. Si alguien puede descargar una versión, tendrá esa copia incluso después de que se retire el vínculo compartido.

## 5. Alcance de la adaptación individual

El Workspace incluye acciones, calendario, áreas y territorios, edición enriquecida, series mensuales, tareas, checklists, estrategias, objetivos, ideas, registro de resultados, informes HTML e importación Excel o CSV con mapeo, vista previa y reversión del lote. En **Configuración → Datos avanzados** puedes revisar y editar los registros migrados que carezcan de un formulario dedicado.

La edición multiusuario, los avisos programados con la aplicación cerrada y las integraciones con servicios corporativos dependían del sistema anterior. La interfaz individual usa un editor simplificado para presentaciones y mediciones. Algunas operaciones avanzadas del original, como la edición coordinada de series, las reglas de reprogramación de tareas y las vistas de KPIs configurables, se conservan como datos avanzados o en el proyecto original. El entorno de consulta nunca se conecta a esos datos privados.
