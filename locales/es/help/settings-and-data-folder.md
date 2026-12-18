Abre **Configuración** desde la barra lateral, el menú Archivo o con Ctrl+, (⌘, en un Mac).

## Para todos

- **Apariencia**: el idioma y el tema. Se aplican a toda la aplicación, incluida la pantalla de inicio de sesión. También puedes cambiarlos desde el menú Ver.
- **Contraseña**: cambia tu propia contraseña.
- **Carpeta de datos**: dónde están tus datos. **Abrir carpeta de datos** la muestra en tu explorador de archivos.

## Para administradores

La configuración de la aplicación se aplica a todas las cuentas:

- **Moneda**: la moneda de todos los importes. Solo puede cambiar mientras no haya gastos, porque los importes se guardan en su unidad más pequeña.
- **Título de los informes**: se imprime al principio de cada impresión y PDF.
- **Bloquear tras inactividad**: activado o desactivado, de 1 a 120 minutos.
- **Buscar actualizaciones al iniciar**: pregunta a GitHub si hay una versión más reciente. No envía datos sobre ti y se aplica la próxima vez que se abra Spendfold.

Elige **Guardar configuración** para aplicarla. Las copias de seguridad también están aquí; consulta [Copia de seguridad](help:backup).

## La carpeta de datos

La carpeta de datos es `Documentos/Spendfold`. Contiene:

- `spendfold.db`: tus datos cifrados y los adjuntos.
- `keyring.json`: las claves protegidas que los abren. Hacen falta los dos archivos; uno sin el otro no se puede abrir.
- `preferences.json`: idioma, tema y tamaño de la ventana.
- `logs`: registros técnicos que nunca contienen contraseñas, importes ni notas. El menú Ayuda los abre.

No edites, muevas ni cambies el nombre de estos archivos mientras Spendfold esté abierto. Para llevar tus datos a otro equipo, usa una [copia de seguridad](help:backup).

## Actualizaciones

En Windows y en Linux (AppImage), Spendfold descarga las versiones nuevas en segundo plano y las instala cuando aceptas. En macOS y con el paquete .deb de Linux, te avisa de que hay una versión nueva y enlaza a su página de descarga.
