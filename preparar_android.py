#!/usr/bin/env python3
"""Prepara la app de Android de Bonita. Lo corre GitHub Actions (no hace falta correrlo a mano).

  python3 preparar_android.py web      -> copia los archivos de la página a la carpeta www/
  python3 preparar_android.py android  -> agrega el plugin de uso, permisos, seguridad e ícono
"""
import pathlib, re, shutil, sys

RAIZ = pathlib.Path(__file__).resolve().parent
EXT_WEB = {'.html', '.css', '.js', '.svg', '.webmanifest', '.bin'}
NO_COPIAR = {'preparar_android.py'}


def web():
    destino = RAIZ / 'www'
    if destino.exists():
        shutil.rmtree(destino)
    destino.mkdir()
    copiados = []
    for f in sorted(RAIZ.iterdir()):
        if not f.is_file() or f.name in NO_COPIAR or f.name.startswith('.'):
            continue
        if f.suffix in EXT_WEB or f.name.endswith('-weights_manifest.json'):
            shutil.copy2(f, destino / f.name)
            copiados.append(f.name)
    for requerido in ('index.html', 'app.js', 'app.css', 'config.js'):
        if requerido not in copiados:
            sys.exit(f'Falta {requerido} en el repositorio')
    print('Web copiada:', ', '.join(copiados))


ICONO_FRENTE = '''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
{petalos}
    <path android:fillColor="#F5B320" android:pathData="{centro}"/>
</vector>
'''
ICONO_ADAPTATIVO = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_bonita_frente"/>
</adaptive-icon>
'''
COLOR_FONDO = '''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#FFF7F4</color>
</resources>
'''


def circulo(cx, cy, r):
    return f'M{cx - r:.2f},{cy:.2f} a{r:.2f},{r:.2f} 0 1,0 {2 * r:.2f},0 a{r:.2f},{r:.2f} 0 1,0 {-2 * r:.2f},0 Z'


def android():
    import math
    app = RAIZ / 'android' / 'app' / 'src' / 'main'
    if not app.exists():
        sys.exit('No existe el proyecto android/ (correr antes: npx cap add android)')

    # 1) Plugin junto a MainActivity, con el mismo paquete
    actividades = list((app / 'java').rglob('MainActivity.java'))
    if len(actividades) != 1:
        sys.exit(f'Se esperaba un MainActivity.java y hay {len(actividades)}')
    actividad = actividades[0]
    paquete = re.search(r'^package\s+([\w.]+);', actividad.read_text(encoding='utf-8'), re.M).group(1)
    plugin = (RAIZ / 'UsoPlugin.java').read_text(encoding='utf-8')
    plugin = re.sub(r'^package\s+[\w.]+;', f'package {paquete};', plugin, count=1, flags=re.M)
    (actividad.parent / 'UsoPlugin.java').write_text(plugin, encoding='utf-8')
    actividad.write_text(f'''package {paquete};

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {{
    @Override
    public void onCreate(Bundle savedInstanceState) {{
        registerPlugin(UsoPlugin.class);
        super.onCreate(savedInstanceState);
    }}
}}
''', encoding='utf-8')

    # 2) Manifiesto: permiso de uso, apps visibles para mostrar nombres y sin copias de seguridad automáticas
    man = app / 'AndroidManifest.xml'
    m = man.read_text(encoding='utf-8')
    if 'xmlns:tools' not in m:
        m = m.replace('<manifest xmlns:android="http://schemas.android.com/apk/res/android"',
                      '<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"', 1)
    m = m.replace('android:allowBackup="true"', 'android:allowBackup="false"')
    if 'PACKAGE_USAGE_STATS' not in m:
        m = m.replace('<uses-permission android:name="android.permission.INTERNET" />',
                      '<uses-permission android:name="android.permission.INTERNET" />\n'
                      '    <uses-permission android:name="android.permission.PACKAGE_USAGE_STATS" tools:ignore="ProtectedPermissions" />\n'
                      '    <queries>\n'
                      '        <intent><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent>\n'
                      '        <intent><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.HOME" /></intent>\n'
                      '    </queries>', 1)
    for requerido in ('PACKAGE_USAGE_STATS', 'allowBackup="false"', '<queries>'):
        if requerido not in m:
            sys.exit(f'No se pudo ajustar el manifiesto ({requerido})')
    man.write_text(m, encoding='utf-8')

    # 3) Ícono de Bonita (flor) como dibujo vectorial
    colores = ['#D63A24', '#6A52E0', '#13775F', '#1A70BF', '#D63A24']
    petalos = []
    for i in range(5):
        a = -math.pi / 2 + i * 2 * math.pi / 5
        petalos.append(f'    <path android:fillColor="{colores[i]}" android:pathData="{circulo(54 + 12 * math.cos(a), 54 + 12 * math.sin(a), 10.5)}"/>')
    (app / 'res' / 'drawable').mkdir(parents=True, exist_ok=True)
    (app / 'res' / 'drawable' / 'ic_bonita_frente.xml').write_text(
        ICONO_FRENTE.format(petalos='\n'.join(petalos), centro=circulo(54, 54, 8)), encoding='utf-8')
    anydpi = app / 'res' / 'mipmap-anydpi-v26'
    anydpi.mkdir(parents=True, exist_ok=True)
    for nombre in ('ic_launcher.xml', 'ic_launcher_round.xml'):
        (anydpi / nombre).write_text(ICONO_ADAPTATIVO, encoding='utf-8')
    (app / 'res' / 'values' / 'ic_launcher_background.xml').write_text(COLOR_FONDO, encoding='utf-8')

    gradlew = RAIZ / 'android' / 'gradlew'
    gradlew.chmod(0o755)
    print('Android listo: plugin', paquete + '.UsoPlugin', '· permiso de uso · sin backup · ícono')


if __name__ == '__main__':
    modo = sys.argv[1] if len(sys.argv) > 1 else ''
    if modo == 'web':
        web()
    elif modo == 'android':
        android()
    else:
        sys.exit('Uso: python3 preparar_android.py web|android')
