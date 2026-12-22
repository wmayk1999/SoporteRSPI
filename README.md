# Soporte técnico RSPI

Formulario público para pedir soporte y panel con inicio de sesión para verlo y responderlo.

- `index.html`, `estilos.css`, `app.js`: las pantallas.
- `datos.js`: listas del formulario y respuestas sugeridas. Edítelo para cambiar textos.
- `config.js`: dirección del script e ID de cliente de Google. Ambos son públicos.
- `apps-script/Codigo.gs`: copia del código que se pega en Google Apps Script.

No suba a este repositorio la hoja de datos, correos autorizados ni el ID de la hoja: van en las propiedades del script.

## Publicar

1. **ID de cliente.** En Google Cloud, abra Google Auth Platform, complete los datos de la aplicación (público externo) y cree un cliente de tipo *Aplicación web*. En *Orígenes autorizados de JavaScript* ponga `https://wmayk1999.github.io`. Copie el ID en `config.js`.
2. **Copia de seguridad.** En el proyecto de Apps Script que hoy está publicado, copie todo su código a un archivo aparte. También haga una copia de la hoja.
3. **Propiedades.** En Configuración del proyecto > Propiedades del script, agregue `SPREADSHEET_ID`, `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS` (cuentas que pueden entrar, separadas por comas) y `EMAIL_SOPORTE`.
4. **Código.** Reemplace el código por `apps-script/Codigo.gs`, ejecute `revisarConfiguracion` y acepte los permisos.
5. **Implementación.** En Implementar > Administrar implementaciones, edite la que está en uso y elija *Versión nueva*. Así conserva su dirección. Debe ejecutarse como usted y permitir acceso a cualquier usuario. Desde aquí el panel anterior deja de mostrar tickets; el formulario anterior sigue funcionando.
6. **Página.** Suba los archivos al repositorio `SoporteRSPI` y espere a que GitHub Pages se actualice.
7. **Prueba.** Envíe una solicitud de prueba, inicie sesión y respóndala. Pruebe también con una cuenta no autorizada: debe ser rechazada.
8. **Limpieza.** Archive las otras implementaciones del script y desactive GitHub Pages en `RespTikets`.
