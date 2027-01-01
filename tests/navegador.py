"""Prueba la aplicación en un navegador real.
Uso: pip install playwright && playwright install chromium
     python -m http.server 8123   (en otra terminal, desde la carpeta del proyecto)
     python tests/navegador.py"""
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
VOZ = """(()=>{const S={q:[],speaking:false,getVoices:()=>[{name:'Prueba',lang:'es-ES',voiceURI:'p',localService:true}],cancel(){this.q=[];this.speaking=false;clearTimeout(this.t)},speak(u){this.speaking=true;window.__dicho=(window.__dicho||0)+1;u.onstart?.();this.t=setTimeout(()=>{this.speaking=false;u.onend?.()},350)}};
Object.defineProperty(window,'speechSynthesis',{value:S});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--no-sandbox"])
    c = b.new_context(viewport={"width": 360, "height": 740}, geolocation={"latitude": 41.3839, "longitude": 2.1764}, permissions=["geolocation"], reduced_motion="reduce")
    c.add_init_script(VOZ); g = c.new_page(); errores = []
    g.on("pageerror", lambda e: errores.append(str(e)))
    ok = lambda n, x: print(("OK   " if x else "FALLO ") + n) or errores.extend([] if x else [n])
    g.goto(URL); g.wait_for_selector(".hero h1")
    n = g.evaluate("fetch('data/route-data.json').then(r=>r.json()).then(d=>d.places.map(p=>[p.id,p.name]))")
    # Mapa: cada marcador abre su parada
    g.click(".tabs a[href='#mapa']"); g.wait_for_timeout(600)
    ok("25 marcadores en el mapa", g.locator(".pin").count() == 25)
    bien = 0
    for i, (k, nombre) in enumerate(n):
        g.locator(f".pin[title^='{i+1}. ']").dispatch_event("click"); bien += g.inner_text(".map-card h3") == f"{i+1}. {nombre}"
    ok("cada marcador abre la parada correcta", bien == 25)
    g.click("#btn-ubicacion"); g.wait_for_timeout(500); ok("ubicación bajo petición", g.locator(".yo").count() == 1 and "más cercana" in g.inner_text(".toast"))
    # Buscador y filtros
    g.click(".tabs a[href='#paradas']"); g.fill("#q", "tortuga"); ok("buscador", 0 < g.locator(".parada").count() < 12)
    g.fill("#q", ""); g.click("[data-kind=memoria]"); ok("filtro por categoría", g.locator(".parada").count() == 2); g.click("[data-kind=todas]")
    # Ficha, audio y progreso
    desborda = []
    for k, _ in n:
        g.goto(URL + "#parada-" + k.replace("_", "-")); g.wait_for_timeout(60)
        if g.evaluate("document.documentElement.scrollWidth>innerWidth"): desborda.append(k)
    ok("fichas sin desbordes a 360 px " + str(desborda), not desborda)
    g.goto(URL + "#parada-casa-batllo"); g.click(".acciones [data-play]"); g.wait_for_timeout(1300); ok("reproduce", g.locator(".player").is_visible() and g.evaluate("__dicho") >= 2)
    g.click("[data-toggle]"); d = g.evaluate("__dicho"); g.wait_for_timeout(700); ok("pausa", g.evaluate("__dicho") == d)
    g.click("[data-toggle]"); g.wait_for_timeout(700); ok("continúa", g.evaluate("__dicho") > d)
    g.click(".leer p:nth-child(3)"); g.wait_for_timeout(200); ok("salta a un párrafo", "3 de" in g.inner_text(".player small"))
    g.click("[data-stop]"); ok("detiene", not g.locator(".player").is_visible())
    g.click("[data-visit]"); g.click("[data-fav]"); g.reload(); g.wait_for_selector("[data-visit]"); ok("guarda visitadas y favoritas", g.get_attribute("[data-visit]", "aria-pressed") == "true" and g.get_attribute("[data-fav]", "aria-pressed") == "true")
    a = g.inner_text(".ficha h1"); g.click("[data-done]"); g.wait_for_timeout(200); ok("avanza a la siguiente parada", g.inner_text(".ficha h1") != a)
    g.goto(URL + "#audioguia"); g.wait_for_selector(".ficha"); ok("el enlace antiguo a la guía lleva a la ficha", g.locator(".tabs a").count() == 3)
    g.goto(URL + "#parada-miro-mosaic"); g.wait_for_selector(".paso"); ok("historias de camino en la ficha", g.locator(".paso").count() == 4)
    g.click("[data-play^='camino:']"); g.wait_for_timeout(500); ok("escucha el camino", "De camino" in g.inner_text(".player b") and g.locator(".paso.on").count() == 1); g.click("[data-stop]")
    g.evaluate("localStorage.setItem('bcn-paso-a-paso-v1',JSON.stringify({visited:['passeig_gracia','casa_batllo']}))"); g.goto(URL + "#paradas"); g.reload(); g.wait_for_selector(".seguir-en"); ok("seguir no vuelve a una parada saltada", "Amatller" in g.inner_text(".seguir-en"))
    g.click("#btn-ajustes"); g.click("[data-set=size][data-v='1.3']"); fondo = "getComputedStyle(document.body).backgroundColor"; claro = g.evaluate(fondo); g.click("[data-v=dark]"); osc = g.evaluate(fondo); g.reload(); g.wait_for_selector("[data-kind]"); ok("modo oscuro y se recuerda", osc != claro and g.evaluate(fondo) == osc)
    g.emulate_media(color_scheme="dark"); g.click("#btn-ajustes"); g.click("[data-v=light]"); ok("claro aunque el sistema sea oscuro", g.evaluate(fondo) == claro); g.click("[data-v=sistema]"); ok("sigue al sistema", g.evaluate(fondo) == osc); g.emulate_media(color_scheme="light", reduced_motion="reduce"); ok("cambia con el sistema", g.evaluate(fondo) == claro)
    ok("tamaño de letra", g.evaluate("getComputedStyle(document.documentElement).fontSize") == "20.8px"); g.click("[data-cerrar]")
    ok("sin desbordes con letra muy grande", not g.evaluate("document.documentElement.scrollWidth>innerWidth"))
    # Sin conexión
    g.goto(URL); g.evaluate("navigator.serviceWorker.ready.then(()=>1)"); g.wait_for_timeout(1500); c.set_offline(True); g.reload(); g.wait_for_selector(".hero h1", timeout=9000); ok("abre sin conexión", True)
    g.goto(URL + "#parada-mamut"); g.wait_for_selector(".leer p"); ok("textos sin conexión", "dinosaurio" in g.inner_text(".leer"))
    c.set_offline(False)
    # Con animaciones: cambiar de pantalla y volver conserva la posición de la lista
    k = b.new_context(viewport={"width": 390, "height": 800}); k.add_init_script(VOZ); h = k.new_page(); h.on("pageerror", lambda e: errores.append(str(e)))
    h.goto(URL + "#paradas"); h.wait_for_selector(".parada"); h.evaluate("scrollTo(0,1200)"); h.wait_for_timeout(200); y = h.evaluate("scrollY")
    h.locator(".parada").nth(14).click(); h.wait_for_selector(".ficha"); h.wait_for_timeout(700); h.click(".volver"); h.wait_for_selector(".parada"); h.wait_for_timeout(700); ok("la lista vuelve a su posición", abs(h.evaluate("scrollY") - y) < 250)
    h.goto(URL); h.wait_for_selector(".plano"); h.locator(".tramos").scroll_into_view_if_needed(); h.wait_for_timeout(2600); h.evaluate("document.querySelector('.tramos').scrollLeft=99999"); h.wait_for_timeout(500); ok("el plano señala el tramo", h.get_attribute(".plano", "data-on") == "final")
    ok("sin errores de JavaScript " + str([e for e in errores if "FALLO" not in e][:3]), not errores); b.close()
