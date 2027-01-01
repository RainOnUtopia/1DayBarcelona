<img src="icons/icon.svg" alt="Logo: el recorrido de la ruta visto desde arriba" width="120">

# Barcelona, paso a paso

Guía a pie por Barcelona, para leer o escuchar: 25 paradas, de Passeig de Gràcia a la Sagrada Família, y 23 historias y leyendas entre una parada y otra. Es una aplicación web instalable (PWA), gratuita, sin cuentas ni claves, hecha con HTML, CSS y JavaScript, sin proceso de compilación.

**Abrir la audioguía:** https://rainonutopia.github.io/1DayBarcelona/ (disponible cuando GitHub Pages esté activado)

## Publicarla gratis

Para instalarla en el móvil tiene que estar en una dirección `https://`. Elige una opción.

### Opción A: Netlify Drop (la más sencilla)
1. Descomprime el archivo en el ordenador.
2. Entra en https://app.netlify.com/drop e inicia sesión.
3. Arrastra la carpeta entera a la página.
4. Copia la dirección que aparece y compártela con tu familia.

### Opción B: GitHub Pages
1. Crea un repositorio público en GitHub.
2. Pulsa «Add file», «Upload files» y arrastra el contenido de la carpeta, no la carpeta.
3. Ve a «Settings», «Pages». En «Branch» elige `main` y `/ (root)`, y guarda.
4. En un par de minutos estará en `https://TU-USUARIO.github.io/TU-REPOSITORIO/`.

### Opción C: Cloudflare Pages
1. En el panel de Cloudflare, abre «Workers & Pages» y crea un proyecto de Pages con subida directa.
2. Sube la carpeta. No hace falta comando de compilación.

Cualquiera que tenga el enlace puede abrirla. El progreso de cada persona se guarda solo en su móvil.

## Instalarla en el móvil
- **Android (Chrome):** menú de tres puntos, «Instalar aplicación» o «Añadir a pantalla de inicio».
- **iPhone (Safari):** botón de compartir, «Añadir a pantalla de inicio».

Ábrela una vez con wifi antes de salir, para que se guarden los textos y las fotos, y prueba la voz.

## Probarla en el ordenador
No funciona haciendo doble clic en `index.html`. Hace falta un servidor local:

    python -m http.server 8000

Después abre http://localhost:8000

## Sin conexión
| Funciona | Necesita internet |
|---|---|
| Textos, fotos, progreso y favoritas | Callejero de OpenStreetMap |
| Plano ilustrado con la ruta y las paradas | Enlaces de navegación y fuentes |
| La voz, en algunos móviles | La voz, en otros |

Las teselas de OpenStreetMap no se guardan a propósito: su política de uso prohíbe la descarga masiva. Si quisieras un callejero completo sin conexión, una alternativa legal es generar un archivo PMTiles de Barcelona con Protomaps y alojarlo junto a la aplicación. No está incluido.

## Leer o escuchar
Cada parada tiene el audio arriba y el texto debajo, así que se puede leer, escuchar o las dos cosas. Es alrededor de un minuto por parada. «De camino» reúne las historias que quedan entre una parada y la siguiente, marcadas como historia, leyenda o misterio, con su fuente.

## Animaciones
Están en `js/motion.js` y al final de `css/styles.css`. Usan funciones del propio navegador (View Transitions, animaciones CSS y Web Animations), sin librerías. En navegadores antiguos la aplicación funciona igual, sin el movimiento. Si el dispositivo tiene activado «reducir movimiento», se desactivan. En los lugares de memoria no hay celebraciones al completar la parada.

## La voz
Usa la voz del propio dispositivo (Web Speech API). En «Ajustes» se cambian la voz, la velocidad, el tamaño del texto y el aspecto (claro, oscuro o el del sistema). Si el móvil bloquea la pantalla, muchos navegadores cortan la lectura, así que la aplicación pide mantenerla encendida mientras suena. Se pausa por frases: al continuar, repite la frase en la que estaba.

## Cambiar el contenido
Todo está en `data/route-data.json`. Cada parada tiene `intro`, `narration`, `history` (hechos), `interpretations`, `legends`, `doubts`, `look_for`, `practical`, `sources`, `photo` y `on_the_way` (historias de camino). Las cifras y los números romanos se escriben normales: `js/voz.js` los prepara para la voz. Si una parada se queda sin `photo`, la aplicación muestra una ilustración.

Después de un cambio, sube el número de `V` en `sw.js` para que los móviles reciban la versión nueva.

## Ruta y coordenadas
- **Coordenadas:** de los artículos de Viquipèdia (API de Wikimedia), comprobadas por su cercanía a la línea de ruta. Passeig de Gràcia, la fachada de la catedral y Moll de la Fusta son puntos sobre la calle según OpenStreetMap. Cada parada indica su origen.
- **Línea de ruta:** itinerario a pie calculado una sola vez con OSRM el 1 de enero de 2027, guardado en el archivo. Son 10,7 km por calles reales, de la estación de Passeig de Gràcia a la de El Clot-Aragó (los últimos 1,4 km, desde la Sagrada Família, se pueden hacer en metro). No tiene en cuenta obras ni cortes.
- **Orden:** empieza en la salida de la estación de Passeig de Gràcia (Aragó). Se calcularon las distancias a pie entre todas las paradas y el orden óptimo exacto: 10.715 m. El orden elegido suma 10.728 m, porque mantiene juntas las tres casas de la «manzana de la discordia».
- **Atajos:** saltarse La Pedrera o el Port Vell ahorra 1 km en cada caso.
- La aplicación no consulta ningún servicio de rutas.

## Correcciones sobre el material inicial
- **Mamut:** es de hormigón armado, no de piedra.
- **Casa de l'Ardiaca:** el buzón tiene golondrinas, hiedra, tortuga y el escudo del Colegio de Abogados. No se ha encontrado ninguna balanza. Lo talló Alfons Juyol por encargo de Domènech i Montaner.
- **Catedral:** no hay acuerdo sobre el número de gárgolas, así que no se da una cifra. El elefante y el unicornio sí están confirmados.
- **Sagrada Família:** las tortugas están confirmadas en fuentes oficiales; los camaleones, no.
- **Cascada:** es de Josep Fontserè. Gaudí fue ayudante.
- **Distancia:** 10,7 km, estaciones incluidas.

## Comprobaciones
    node --test tests/datos.test.mjs
    python tests/navegador.py      (requiere Playwright; instrucciones dentro)

La voz se ha probado con una voz simulada, no en móviles reales. El callejero tampoco se ha podido ver durante el desarrollo: compruébalo al publicar.

## Licencias
Ver `LICENCIAS.md`. No hay horarios fijos en las fichas salvo el de Norma Comics: consulta siempre la web oficial de cada lugar.
