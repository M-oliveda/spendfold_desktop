Una copia de seguridad es un único archivo con todos tus registros, adjuntos y cuentas, todavía cifrados. Spendfold no hace copias por su cuenta, así que exporta una con regularidad y guarda copias en otro sitio que no sea este equipo, como un disco externo.

Solo los administradores pueden exportar e importar copias de seguridad, desde **Configuración → Copia de seguridad**.

## Exportar

1. Elige **Exportar copia de seguridad…**.
2. Elige dónde guardar el archivo. Se llama, por ejemplo, `Spendfold-backup-2026-12-31.spendfold`.
3. Espera a que Spendfold diga que la copia se guardó. Con muchos datos y adjuntos puede tardar un poco.

La copia solo se abre con una contraseña o la clave de recuperación que eran válidas cuando se hizo. Una copia de seguridad debe ocupar menos de 4 GiB.

## Importar

Importar **sustituye todos los datos actuales** por los de la copia: registros, adjuntos y cuentas.

1. Elige **Importar copia de seguridad…** y selecciona el archivo `.spendfold`.
2. Spendfold lo comprueba y muestra cuándo se hizo, con qué versión y su tamaño.
3. Escribe el nombre de usuario y la contraseña de un **administrador activo de la copia**, tal como eran cuando se hizo.
4. Elige **Reemplazar los datos por la copia**.

Spendfold comprueba toda la copia antes de tocar tus datos. Si algo falla, vuelve a poner tus datos anteriores y nada cambia. Tras una importación, Spendfold se bloquea; inicia sesión con una cuenta de la copia.

Los archivos sustituidos se quedan en la carpeta de datos con nombres terminados en `.previous` hasta la siguiente importación. No elimines ni cambies el nombre de los archivos de esa carpeta salvo que sepas lo que haces.

## Cuando se rechaza una importación

El mensaje muestra un código: [SPF-5001](help:error-codes/SPF-5001) (no es una copia de seguridad), [SPF-5002](help:error-codes/SPF-5002) (dañada), [SPF-5003](help:error-codes/SPF-5003) (hecha con una versión más reciente) o [SPF-5008](help:error-codes/SPF-5008) (no es un administrador de la copia). Consulta [Códigos de error](help:error-codes) para saber qué hacer.
