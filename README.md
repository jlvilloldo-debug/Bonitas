# Bonita 🌸

App para organizar el día, la semana y los sueños, con seguimiento de comida, agua y movimiento.
Cada logro hace florecer un jardín y aparece una frase para festejarlo.

- **Áreas:** Facultad, Empleo, Salud, Ocio y Comida.
- **Hoy:** check-in de energía que reordena el día, tareas con hora y peso, pendientes que pasan solos al día siguiente sin culpa.
- **Semana:** vista de 7 días, metas de la semana y resumen de logros por área.
- **Comida:** anotar comidas, menú propuesto, agua (8 vasos), actividad física y balance aproximado de calorías comidas y gastadas. Los números se pueden ocultar.
- **Sueños:** metas de 1 a 3 meses partidas en pasos; cada paso hace crecer un árbol.
- **Jardín:** todos los logros de los últimos 60 días.

Funciona en GitHub Pages (la página) y Supabase (cuentas y datos en la nube). Sin Supabase configurado, funciona igual guardando todo en el celular.

---

## Estructura (todo en la raíz del repo)

```
index.html, app.css, app.js       → la app
config.js                         → URL y clave pública de Supabase (opcional)
guard.js                          → evita que otra web meta a Bonita en un marco
supabase-2.45.4.js                → librería oficial de Supabase (versión fija)
face-api-1.7.14.js + *_model.*    → lector de ánimo de la foto (funciona dentro del celu)
icon.svg, manifest.webmanifest    → ícono e instalación
schema.sql                        → base de datos de Supabase
package.json, package-lock.json, capacitor.config.json,
preparar_android.py, UsoPlugin.java → app de Android (la arma GitHub)
.github/workflows/android.yml     → receta para que GitHub compile el APK
```

## App de Android (tiempo en el celu)

1. Cada vez que subís un cambio, GitHub arma el APK solo (pestaña **Actions → App Android de Bonita**, unos 5 a 10 minutos).
2. Cuando termina en verde, entrá a esa ejecución y descargá **Bonita-android** (un zip con `app-debug.apk`).
3. Pasá el APK al celu e instalalo. Android va a pedir permitir "Instalar apps de origen desconocido": activalo solo para esto y **desactivalo al terminar**.
4. En Bonita tocá **Mi tiempo en el celu → Dar permiso** y activá "Acceso al uso" para Bonita.

Notas: es una versión de prueba (firma de depuración). Para instalar una versión nueva puede hacer falta desinstalar la anterior; con cuenta de Supabase los datos vuelven solos. Para Play Store hace falta una firma propia (se arma en la etapa de publicación).

## Tanda 1: cuerpo, bienestar, libros y privacidad

- **Hoy:** check-in de 30 segundos (ánimo, estrés, energía, sueño), cruces del día ("dormiste poco y estás premenstrual: agenda liviana"), aviso suave de agotamiento, 3 prioridades en línea de tiempo y modo día difícil con respiración guiada.
- **Cuerpo:** ciclo menstrual (fases, predicción, calendario, síntomas), historial de sueño y ánimo, y comida (las calorías vienen apagadas y se activan en Ajustes).
- **Libros:** sugerencias según ánimo, tiempo libre y tipo; reto semanal de lectura; biblioteca personal.
- **Semana:** resumen visual (tareas, flores, sueño, ánimo, lectura).
- **Áreas:** Estudio, Trabajo, Hogar, Familia, Salud, Ocio y Para mí (los datos viejos se migran solos).
- **Privacidad:** el ciclo y los registros de sueño y ánimo **nunca se suben a la nube**; bloqueo con PIN (se guarda solo un hash con sal) y descarga de todos los datos. El PIN bloquea la app; los datos del celu todavía no están cifrados (próxima tanda).

## Mi compañero (mascota)

La usuaria suma a su mascota (perro, gato o conejo): Bonita la dibuja con los colores de su foto, la muestra en Hoy con un mensaje diario y festeja con ella cada logro. Tiene modo "Ya no está" (recuerdo) con un tono cuidado, sin avisos ni presiones, arcoíris y mensaje en la fecha que elija. Se puede ocultar o borrar en un toque.
Las fotos y videos de recuerdos quedan solo en el dispositivo (no se suben a la nube) y nunca se muestran a otra cuenta que entre en el mismo celular.

## Foto del ánimo

La foto se analiza dentro del dispositivo con un modelo de expresiones faciales. No se sube a ningún servidor ni se guarda. La lectura es aproximada.

---

## Paso 1 · Supabase

1. Entrá a supabase.com y creá un **proyecto nuevo** llamado `bonita`. Usá un proyecto separado de cualquier otro sistema (por ejemplo, de InspectApp), así los datos nunca conviven.
2. Andá a **SQL Editor → New query**, pegá todo el contenido de `supabase/schema.sql` y tocá **Run**. Tiene que decir "Success".
3. Andá a **Authentication → Sign In / Providers → Email** y dejá:
   - Email: activado.
   - **Confirm email: activado** (cada usuaria confirma su mail).
   - Contraseña mínima: **8** caracteres (si tu plan lo permite, activá también la protección de contraseñas filtradas).
4. Andá a **Authentication → URL Configuration**:
   - **Site URL:** `https://TU-USUARIO.github.io/Bonita/`
   - **Redirect URLs:** agregá la misma dirección.
5. Andá a **Project Settings → API** y copiá:
   - **Project URL** (algo como `https://abcdefgh.supabase.co`).
   - La clave **anon public** (o **publishable**).
   - ⚠️ **Nunca** copies la `service_role` ni una `sb_secret_...`.

## Paso 2 · GitHub

1. Usá tu repositorio `Bonita` (o creá uno nuevo).
   - **Importante:** GitHub Pages publica repositorios **privados** solo con un plan pago (GitHub Pro o superior). Con la cuenta gratis, el repositorio tiene que ser **público**. Es seguro hacerlo público: el código no tiene secretos (la clave de `config.js` es la pública y la protección está en las reglas de Supabase).
2. Subí todo el contenido de esta carpeta (README, `docs/` y `supabase/`).
3. Editá `docs/js/config.js` y pegá la URL y la clave pública:
   ```js
   window.BONITA_CONFIG = Object.freeze({
     supabaseUrl: 'https://abcdefgh.supabase.co',
     supabaseAnonKey: 'eyJ...'
   });
   ```
4. Andá a **Settings → Pages** → Source: **Deploy from a branch** → Branch: `main` y carpeta **`/docs`** → Save.
5. En uno o dos minutos queda en `https://TU-USUARIO.github.io/Bonita/`.

## Paso 3 · Probar

1. Abrí la dirección en el celu, tocá **Crear cuenta**, confirmá el mail y entrá.
2. Cargá una tarea y tachala: tiene que aparecer la flor y la frase.
3. Entrá con la misma cuenta desde la compu: tienen que estar los mismos datos.
4. Para instalarla: en el celu, menú del navegador → **Agregar a la pantalla de inicio**.

---

## Seguridad (qué está cubierto)

| Riesgo | Cómo se cubre |
|---|---|
| Ver datos de otra usuaria | Row Level Security forzada: cada una solo lee y cambia su fila. Anon sin permisos. |
| Inyectar código (XSS) | La app nunca usa `innerHTML` ni `eval`: todo texto se muestra como texto. La CSP solo permite scripts propios. |
| Scripts de terceros alterados | La librería de Supabase está copiada en el repo con versión fija; no se carga de ningún CDN. |
| Mandar datos a otros servidores | La CSP solo permite conexiones a Supabase. No hay analítica ni publicidad. |
| Clave secreta publicada por error | La app rechaza cualquier clave que no sea la pública. |
| Link con tokens de otra cuenta | Inicio de sesión con PKCE: solo se aceptan links pedidos desde el mismo navegador. |
| Datos de otra persona en el celu | Si hay datos sin cuenta al iniciar sesión, la app pregunta antes de subirlos. |
| Varias pestañas abiertas | Cerrar sesión en una pestaña limpia también las demás. |
| Datos manipulados desde el celular | Todo dato (local o de la nube) se valida antes de usarse: tipos, rangos, largos y fechas. La base limita tamaño y fecha. |
| Otra persona en el mismo celular | Al cerrar sesión se borran los datos del dispositivo; si entra otra cuenta, no se mezclan. |
| Meter la app en un marco (clickjacking) | `guard.js` la oculta si está dentro de otra página. |
| Derecho a borrar | "Borrar mi cuenta" elimina la cuenta y todos sus datos. |

**Ajuste opcional más estricto:** en `docs/index.html`, dentro de la CSP, cambiá `https://*.supabase.co` por la URL exacta de tu proyecto.

**Datos sensibles:** el perfil (edad, altura, peso) y lo que se come son datos de salud. Solo se usan para estimar la energía del día y quedan protegidos por las reglas de arriba. Si en el futuro se vende la app, conviene sumar una política de privacidad.

**Calorías:** son valores aproximados de referencia (tabla propia de porciones caseras y equivalentes MET para la actividad). La app no fija metas para bajar de peso, no muestra alertas rojas por comer y no estima calorías para menores de 18.

---

## Actualizar la app

Cada cambio se hace en los archivos de `docs/` y se sube a GitHub; Pages publica solo. Nunca cambies `supabase/schema.sql` sin volver a correrlo en el SQL Editor.
