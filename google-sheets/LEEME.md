# Registro de visitas en Google Sheets

Una planilla de Google que anota cada visita al sitio publicado (GitHub Pages): fecha,
un código de visitante al azar, si es su primera visita o cuántas lleva, dispositivo,
navegador, sistema, tamaño de pantalla, idioma, zona horaria (da una idea del país o la
ciudad) y de qué sitio viene (Google, Instagram…). Una hoja **Resumen** cuenta visitas,
visitantes distintos y de dónde vienen.

**Qué no se guarda:** ni IP, ni nombres, ni correos. El código de visitante es un número
al azar guardado en el navegador de cada persona: sirve para contar visitantes distintos,
no para saber quién es. No se cuentan las visitas desde `localhost`, desde la versión de un
solo archivo, ni de quien tiene activado "No rastrear" (Do Not Track / Global Privacy Control).

## Cómo activarlo (unos 5 minutos)

1. **Crea la planilla.** Entra a [sheets.new](https://sheets.new) y ponle un nombre, por
   ejemplo *MueblesJP · Visitas*.
2. **Pega el script.** Menú **Extensiones → Apps Script**. Borra lo que haya en `Código.gs`,
   pega todo el contenido de [`registro-visitas.gs`](registro-visitas.gs) y guarda (ícono del
   disquete).
3. **Crea las hojas.** Arriba, elige la función **`configurar`** y presiona **Ejecutar**.
   Google pide permiso para usar la planilla: elige tu cuenta y, si aparece "Google no
   verificó esta app", entra a **Configuración avanzada → Ir a … (no seguro)** (es tu propio
   script). Se crean las hojas **Visitas** y **Resumen**.
4. **Publícalo.** **Implementar → Nueva implementación**. En el engranaje elige **Aplicación
   web**:
   - *Ejecutar como:* **Yo**
   - *Quién tiene acceso:* **Cualquier persona**

   Presiona **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).
   Si la abres en el navegador tiene que decir *MueblesJP: registro de visitas activo.*
5. **Dásela al sitio.** En GitHub, en el repositorio: **Settings → Secrets and variables →
   Actions → pestaña Variables → New repository variable**.
   - *Name:* `VISITAS_URL`
   - *Value:* la URL que copiaste
6. **Vuelve a publicar.** **Actions → Publicar en GitHub Pages → Run workflow** (o cualquier
   cambio que llegue a `main`).

Abre el sitio publicado: en unos segundos aparece una fila nueva en **Visitas**.

## Para cambiar el script más adelante

Edita el código y entra a **Implementar → Administrar implementaciones → editar (lápiz) →
Versión: Nueva versión → Implementar**. Así la URL no cambia y no hay que tocar GitHub.

## Para apagarlo

Borra la variable `VISITAS_URL` en GitHub y vuelve a publicar, o archiva la implementación
en Apps Script.
