"""Capturas automáticas de SoundLab para revisar beta sin navegador gráfico.

Sirve el repositorio en local, abre cada página con Chromium (Playwright), ejecuta
el JavaScript, guarda capturas de escritorio (1280 x 800) y móvil (390 x 844),
el texto visible y los errores de consola. Genera capturas-out/README.md con todo
enlazado, para leerlo directamente en GitHub (rama «capturas»).

Uso local:  python tools/capturas.py [carpeta_salida]
"""
import asyncio, http.server, socketserver, threading, os, sys, json, functools, datetime
from playwright.async_api import async_playwright

ROOT = os.environ.get('SOUNDLAB_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'capturas-out'))
PORT = 8765

# Páginas y estados que se capturan. «js» se ejecuta antes de la captura; «wait» en ms.
CASOS = [
 {'id': 'portada', 'url': 'index.html', 'titulo': 'Portada'},
 {'id': 'electro-ud2-indice', 'url': 'electroacustica/ud1/#ud2', 'titulo': 'Electroacústica · índice de UD2'},
 {'id': 'ud2-retardos-inicio', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · al entrar', 'scroll': '#lab-dl .dl-panel'},
 {'id': 'ud2-retardos-camara-lenta', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · cámara lenta en pausa, analizador con cursores',
  'scroll': '#lab-dl .dl-panel',
  'js': "document.querySelector('#dlSpd button[data-s=lenta]').click();document.getElementById('dlGolpe').click()",
  'wait': 1400,
  'js2': "document.getElementById('dlPause').click();const m=dlModel();DL.ca=m.ch[1].arr;DL.cb=m.ch[0].arr;DL.caS=DL.cbS=true;DL.anaHot='cb';dlAna(dlNow())"},
 {'id': 'ud2-retardos-micros', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · tambor con dos micros',
  'scroll': '#lab-dl .dl-panel', 'js': "document.querySelector('#dlCase button[data-c=micros]').click()"},
 {'id': 'ud2-retardos-oyente-entre-alineable', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · oyente a 50 m, entre escenario y torre (68 m), retardo 93,29 ms',
  'scroll': '#lab-dl .dl-panel', 'js': "DL.dL=50;DL.dly=+(32/343*1000).toFixed(2);dlSync();dlCommit();dlOpenAna(false);dlAna(null)"},
 {'id': 'ud2-retardos-oyente-no-alineable', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · oyente a 20 m: no se puede alinear retrasando la torre',
  'scroll': '#lab-dl .dl-panel', 'js': "DL.dL=20;DL.dly=0;dlSync();dlCommit();dlOpenAna(false);dlAna(null)"},
 {'id': 'ud2-retardos-micros-alineados', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · tambor con las dos señales alineadas en la mesa',
  'scroll': '#lab-dl .dl-panel', 'js': "document.querySelector('#dlCase button[data-c=micros]').click();DL.mdly=+(1/343*1000).toFixed(4);dlSync();dlCommit();dlOpenAna(false);dlAna(null)"},
 {'id': 'ud2-retardos-tono-activo', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · tono de 57 Hz sonando, torre de la mañana a 30 °C',
  'scroll': '#lab-dl .dl-panel', 'js': "document.getElementById('dlMorning').click();DL.T=30;dlSync();dlCommit();document.getElementById('dlToneB').click()", 'wait': 900},
 {'id': 'ud2-retardos-ejercicio-nivel3', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · ejercicio de nivel 3 con la resolución abierta',
  'scroll': '#dxLv', 'js': "const b=document.querySelector('#dxLv .lvl[data-i=\"2\"]');if(b){b.click();document.getElementById('dxSol').click()}"},
 {'id': 'ud2-retardos-simulacro', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · simulacro corregido (en blanco)',
  'scroll': '#dxBox', 'js': "const b=document.querySelector('#dxLv .lvl[data-i=\"sim\"]');if(b){b.click();for(let i=0;i<5;i++)document.getElementById('dxSimNext').click();document.querySelector('.dx-rev').open=true}"},
 {'id': 'ud2-retardos-teatro', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · teatro (libre), golpe en cámara lenta',
  'scroll': '#lab-dl .dl-panel', 'js': "document.querySelector('#dlCase button[data-c=teatro]').click();document.querySelector('#dlSpd button[data-s=lenta]').click();document.getElementById('dlGolpe').click()", 'wait': 1500, 'js2': "document.getElementById('dlPause').click()"},
 {'id': 'ud2-retardos-eco', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · eco (libre), el eco volviendo en cámara lenta',
  'scroll': '#lab-dl .dl-panel', 'js': "document.querySelector('#dlCase button[data-c=eco]').click();document.querySelector('#dlSpd button[data-s=lenta]').click();document.getElementById('dlGolpe').click()", 'wait': 2300, 'js2': "document.getElementById('dlPause').click()"},
 {'id': 'ud2-retardos-mision1', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · misión 1, el sonido llega dos veces',
  'scroll': '#dlMisCard', 'js': "dlMisStart('m1')", 'wait': 900},
 {'id': 'ud2-retardos-mision2', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · misión 2, la torre que nadie reajustó (tono sonando)',
  'scroll': '#dlMisCard', 'js': "dlMisStart('m2');document.getElementById('dlToneB').click()", 'wait': 900},
 {'id': 'ud2-retardos-mision3', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · misión 3, mide sin cinta métrica (analizador abierto)',
  'scroll': '#dlMisCard', 'js': "dlMisStart('m3');document.getElementById('dlGolpe').click()", 'wait': 900, 'js2': "document.getElementById('dlAnaBox').open=true;dlAna(null)"},
 {'id': 'ud2-retardos-mision4', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · misión 4, ¿qué temperatura hace? (analizador abierto)',
  'scroll': '#dlMisCard', 'js': "dlMisStart('m4');document.getElementById('dlGolpe').click()", 'wait': 900, 'js2': "document.getElementById('dlAnaBox').open=true;dlAna(null)"},
 {'id': 'ud2-retardos-mision5', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · misión 5, alguien ha tocado el DSP (zona 2)',
  'scroll': '#dlMisCard', 'js': "dlMisStart('m5');document.querySelector('[data-z=\"1\"]').click();document.querySelector('#dlSpd button[data-s=lenta]').click();document.getElementById('dlGolpe').click()", 'wait': 1500, 'js2': "document.getElementById('dlPause').click()"},
 {'id': 'ud2-retardos-mision6', 'url': 'electroacustica/ud2/#delay', 'titulo': 'UD2 · Retardos · misión 6, dos micros y un tambor',
  'scroll': '#dlMisCard', 'js': "dlMisStart('m6');document.querySelector('[data-qi=\"2\"]').click()", 'wait': 700},
 {'id': 'ud2-rt-teatro-paso1', 'url': 'electroacustica/ud2/#retardos', 'titulo': 'UD2 · Retardos (prototipo) · Teatro · paso 1 Escucha (ver cómo viaja, en pausa visual)',
  'js': "document.querySelector('[data-acc=escuchar]').click();document.querySelector('[data-r=\"1\"]').click();document.querySelector('[data-acc=ver]').click()", 'wait': 1400},
 {'id': 'ud2-rt-teatro-paso2', 'url': 'electroacustica/ud2/#retardos', 'titulo': 'UD2 · Retardos (prototipo) · Teatro · paso 2 Mide y calcula (cursores puestos)',
  'js': "RT.irPaso(2);RT.escuchar()", 'wait': 900, 'js2': "const m=RT.modelo();RT.set('cursores.a',m.fuentes[1].llegada);RT.set('cursores.b',m.fuentes[0].llegada)", 'scroll': '#rtPanel'},
 {'id': 'ud2-rt-teatro-paso3', 'url': 'electroacustica/ud2/#retardos', 'titulo': 'UD2 · Retardos (prototipo) · Teatro · paso 3 Corrige (DSP)',
  'js': "RT.irPaso(3);RT.set('dsp.retardo',23.32);document.querySelector('[data-acc=comprobar]').click()", 'wait': 400, 'scroll': '#rtPanel'},
 {'id': 'ud2-rt-teatro-reto', 'url': 'electroacustica/ud2/#retardos', 'titulo': 'UD2 · Retardos (prototipo) · Teatro · modo Reto, paso 2',
  'js': "document.querySelector('[data-modo=reto]').click();RT.irPaso(2);RT.escuchar()", 'wait': 900},
 {'id': 'ud2-endfire', 'url': 'electroacustica/ud2/#endfire', 'titulo': 'UD2 · End-fire'},
 {'id': 'ud2-fase', 'url': 'electroacustica/ud2/#phase', 'titulo': 'UD2 · Fase y suma'},
 {'id': 'ces-binaural', 'url': 'ces/ud3/#binaural', 'titulo': 'CES · Escucha binaural'},
 {'id': 'ces-mezcla', 'url': 'ces/ud3/mezcla.html', 'titulo': 'CES · Mezcla y localización espacial'},
]
VISTAS = [('escritorio', 1280, 800, 1), ('movil', 390, 844, 2)]


def servidor():
    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            if len(a) > 2 and str(a[2]) == '404':
                print('404:', a[1])
    h = functools.partial(Silencioso, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    s = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


async def capturar():
    os.makedirs(OUT, exist_ok=True)
    filas = []
    async with async_playwright() as p:
        exe = os.environ.get('CHROME')
        args = ['--autoplay-policy=no-user-gesture-required']
        b = await p.chromium.launch(executable_path=exe, args=args) if exe else await p.chromium.launch(args=args)
        for c in CASOS:
            for nombre, w, h, dpr in VISTAS:
                pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=(nombre == 'movil'))
                log = []
                pg.on('console', lambda m, log=log: log.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
                pg.on('pageerror', lambda e, log=log: log.append(f'ERROR DE PÁGINA: {e}'))
                try:
                    await pg.goto(f'http://127.0.0.1:{PORT}/{c["url"]}', wait_until='load')
                    await pg.wait_for_timeout(1200)
                    if c.get('js'):
                        await pg.evaluate('()=>{' + c['js'] + '}'); await pg.wait_for_timeout(c.get('wait', 500))
                    if c.get('js2'):
                        await pg.evaluate('()=>{' + c['js2'] + '}'); await pg.wait_for_timeout(300)
                    if c.get('scroll'):
                        await pg.evaluate("s=>{const e=document.querySelector(s);if(e)window.scrollTo(0,e.getBoundingClientRect().top+scrollY-70)}", c['scroll'])
                        await pg.wait_for_timeout(300)
                    base = f'{c["id"]}-{nombre}'
                    await pg.screenshot(path=os.path.join(OUT, base + '.png'))
                    await pg.screenshot(path=os.path.join(OUT, base + '-completa.png'), full_page=True)
                    texto = await pg.evaluate('()=>document.body.innerText')
                    with open(os.path.join(OUT, base + '.txt'), 'w', encoding='utf-8') as f:
                        f.write(texto)
                except Exception as e:
                    log.append(f'FALLO AL CAPTURAR: {e}')
                filas.append((c, nombre, log))
                await pg.close()
        await b.close()
    sha = os.environ.get('GITHUB_SHA', '')[:7] or 'local'
    hoy = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    md = [f'# Capturas de SoundLab beta', '', f'Commit `{sha}` · {hoy}.', '',
          'Páginas ejecutadas con Chromium (JavaScript activo). Para cada caso: captura de la pantalla visible, '
          'captura completa, texto visible (.txt) y errores de consola.', '']
    for c in CASOS:
        md += [f'## {c["titulo"]}', f'`{c["url"]}`', '']
        for nombre, *_ in VISTAS:
            base = f'{c["id"]}-{nombre}'
            log = next(l for cc, n, l in filas if cc is c and n == nombre)
            md += [f'**{nombre}** · [completa]({base}-completa.png) · [texto]({base}.txt) · consola: ' + ('sin errores' if not log else f'{len(log)} aviso(s)'), '',
                   f'![{c["titulo"]} · {nombre}]({base}.png)', '']
            md += [f'    {l}' for l in log] + ([''] if log else [])
    with open(os.path.join(OUT, 'README.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(md))
    with open(os.path.join(OUT, 'consola.json'), 'w', encoding='utf-8') as f:
        json.dump({f'{c["id"]}-{n}': l for c, n, l in filas}, f, ensure_ascii=False, indent=1)
    errores = sum(len(l) for *_, l in filas)
    print(f'{len(filas)} capturas en {OUT} · avisos de consola: {errores}')


if __name__ == '__main__':
    s = servidor()
    try:
        asyncio.run(capturar())
    finally:
        s.shutdown()
