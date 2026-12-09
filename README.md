# Bloom individual

Aplicación local de marketing con **Bloom Workspace** para editar y **Bloom Visor** para compartir una selección en modo consulta.

- [Guía de uso, migración y publicación](GUIA-DE-PUBLICACION.md)
- Abre `Abrir-Bloom-Windows.cmd` o ejecuta `python3 Abrir-Bloom.py`. Ambos acceden al mismo origen local si usas el mismo navegador y equipo.
- El HTML listo para usar está en `dist/Bloom-Workspace.html`. La aplicación y el visor generado incluyen su interfaz y recursos para funcionar sin red.

## Recompilar

Con Node.js actual, ejecuta `npm ci` y después `npm run build` en esta carpeta. Esto genera solo la aplicación distribuible. La instalación de dependencias solo es necesaria si quieres modificar el código o regenerar el HTML.

El archivo de migración real se entrega por separado. Los scripts de la carpeta `migration/` se ejecutan únicamente cuando quieras obtener una nueva instantánea de PostgreSQL. Ni los accesos del servidor original ni la base original son dependencias del Workspace individual.
