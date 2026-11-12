# Meadowlark Farm

Un juego de granja 3D acogedor en una isla pequeña, en **un único archivo HTML**.

*[Read in English](README.md) · [Leia em português](README.pt-BR.md)*

Abre `index.html` en cualquier navegador moderno. Sin instalación, sin internet, sin archivos
externos: todos los modelos, iconos, texturas, sonidos y canciones se generan por código.

![Pantalla de título](docs/img/title.jpg)

| | |
| --- | --- |
| ![La granja en verano](docs/img/farm.jpg) | ![Atardecer de otoño](docs/img/autumn.jpg) |
| ![Invierno](docs/img/winter.jpg) | ![El faro de noche](docs/img/lighthouse.jpg) |
| ![La cocina de la casa](docs/img/kitchen.jpg) | ![Pescando en el embarcadero](docs/img/fishing.jpg) |
| ![El almanaque](docs/img/almanac.jpg) | ![Diseña a tu granjero](docs/img/look.jpg) |
| ![La plaza del pueblo](docs/img/square.jpg) | ![El faro de noche](docs/img/lighthouse.jpg) |
| ![Decoración](docs/img/decor.jpg) | ![Tres granjas](docs/img/slots.jpg) |
| ![El minimapa](docs/img/minimap.jpg) | ![Un día de feria](docs/img/island.jpg) |

## Cómo jugar

| Para | Cómo |
| --- | --- |
| Cultivar | **Haz clic en un cuadro del campo.** El granjero labra, planta, riega o cosecha, lo que haga falta. **Arrastra por varios cuadros** para encolar una fila entera. |
| Moverse | `W` `A` `S` `D` / flechas, o haz clic donde quieras |
| Cultivar con el teclado | Mantén `Espacio` mientras caminas |
| Elegir semilla o herramienta | Haz clic en la barra o pulsa `1`–`8` · `9` aspersor · `0` pala |
| Hacer todo el campo a la vez | **Cosechar todo** (`G`) · **Regar todo** (`V`) |
| Cámara | Arrastra para mirar · rueda para el zoom · `Q` / `E` para girar |
| Mercado · almanaque | `B` · `J` |
| Modo foto | `C`: vuela con la cámara, elige hora, estación, tiempo y filtro, y guarda un PNG |
| Guardar · atajos · minimapa · menú · silencio · ocultar la interfaz | `Ctrl`/`Cmd`+`S` · `F1` · `N` · `Esc` · `M` · `H` |
| Oír el pronóstico | haz clic en el reloj |

Los cultivos solo crecen en tierra húmeda. Llena la regadera en el **pozo** o en el **estanque**; la
lluvia y la nieve riegan todo gratis. Vende en el **Mercado**, compra semillas, animales y mejoras,
completa los pedidos de los vecinos y duerme en la casa después de las 19:00. Sigue los 28 objetivos de
la esquina superior izquierda (una flecha dorada te dice adónde ir) hasta levantar la **Alondra
Dorada**.

Está pensado para ratón, teclado y pantalla táctil. El idioma sigue al del navegador (inglés,
portugués de Brasil o español) y se cambia en la pantalla de título; `?lang=es` fuerza el español.

## Qué hay dentro

**La granja**
- 8 cultivos con 4 fases de crecimiento (dos rebrotan), 6 parcelas comprables (96 cuadros)
- Aspersores, tres regaderas, botas ligeras, cristaleras para el invierno
- Gallinas, vacas y ovejas sueltas por los cercados, un huerto de manzanos y el perro Biscuit

**Una isla viva**
- Cuatro estaciones que repintan la isla entera: flores en primavera, hojas doradas y rojas en otoño,
  nieve y estanque helado en invierno, y cada cultivo tiene su temporada favorita
- Sombras de nubes pasando despacio por la isla, día y noche, lluvia y arcoíris, tormentas de verano, nieve, luciérnagas, mariposas, gaviotas,
  hojas que caen, delfines, viento en la hierba
- Una feria el segundo día de cada estación, con precios especiales y fuegos artificiales
- Un informe al despertar, con los números de ayer y el tiempo que viene
- Un cumpleaños de la granja una vez al año, con regalo y fuegos artificiales

**Qué hacer**
- Tres talleres: el molino, la cocina de la casa y el granero, con 13 recetas (harina, pan, tarta de
  zanahoria, queso, mermelada, tarta de calabaza, moqueca…)
- Pesca en el embarcadero y en el estanque: 11 especies según la hora, la estación y el tiempo, con un
  minijuego de mantener y soltar
- Un concurso de pesca el segundo día del verano, con reloj, tres rivales y premio en monedas
- Un mercado con venta, semillas, animales, mejoras y pedidos de los vecinos (que llegan por el
  embarcadero, se visten según el tiempo y, si la granja se queda sin nada, dejan semillas en tu puerta)
- Lino, el peón, que cosecha, riega y replanta cuando puedes permitírtelo, y Don Leño, el leñador, que
  apila leña junto al granero
- Un tablón del pueblo que reconstruye la plaza en tres etapas, cada una con una ventaja para toda la isla
- Puntos de viaje que enlazan el gallinero y el prado
- Cosas del mar: conchas, estrellas y mensajes en botellas que aparecen cada mañana
- 28 objetivos con flecha, 15 niveles, 24 logros y un almanaque con todo lo cultivado, hecho y pescado
- Decoración: macetas, vallas, bancos, farolas, un enano de jardín… y un faro para construir

**Tuyo**
- Ponle nombre a la granja y viste al granjero (piel, pelo, peinado, sombrero, camisa, peto)
- Modo foto con cámara libre, cualquier hora, estación y tiempo, objetivos y filtros de color, más un
  álbum de fotos
- Ajustes de idioma, volumen, gráficos, vibración de cámara, alto contraste y patrones para daltonismo
- Guardado automático en `localStorage` en **tres granjas**, más códigos de partida para otro
  dispositivo (o para cuando el navegador no guarda nada)

## Qué se ha probado y qué no

Todo esto se construyó y probó en un entorno sin tarjeta gráfica: Chromium sin interfaz dibujando
WebGL por software. Las pruebas automáticas abren el juego, usan todos los sistemas y un robot juega
los 28 objetivos hasta el final; las capturas de esta página salen de esa misma versión.

No se ha probado, porque el entorno no lo permite: los fotogramas por segundo en una tarjeta gráfica
real, Firefox y Safari, dispositivos táctiles reales y cómo suena el audio (solo se comprobó que corre
sin errores).

## Desarrollo

```bash
npm install
npm run build          # empaqueta src/ → index.html (minificado)
npm run dev            # reconstruye al cambiar
npm run serve          # sirve la carpeta en http://localhost:5173
npm run check          # lint, pruebas unitarias, build y todas las pruebas de navegador
```

[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) (en inglés) tiene el mapa del código, las convenciones y
las herramientas; [`CHANGELOG.md`](CHANGELOG.md) cuenta qué cambió.

## Créditos

Hecho con [three.js](https://threejs.org) (MIT). Tipografía: Fredoka (SIL Open Font License, ver
`assets/FONT-LICENSE.txt`). Todo lo demás (código, modelos, sonidos) lo escribió un agente servicial de
Arena.ai.
