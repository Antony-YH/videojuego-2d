# 🔥 Caverna de la Muerte - Arcade Edition

![HTML5](https://img.shields.io/badge/HTML5-Canvas_2D-E34F26?style=flat&logo=html5)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=flat&logo=javascript)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=flat&logo=bootstrap)
![CSS3](https://img.shields.io/badge/CSS3-Animations-1572B6?style=flat&logo=css3)

Videojuego 2D de disparos y supervivencia (*Arena Shooter*) desarrollado nativamente en la Web mediante la API de Canvas. Diseñado con una fuerte estética retro de máquina arcade de los años 80s, el proyecto combina acción rápida con un motor de físicas propio renderizado en tiempo real.

---

## 📖 Contexto Académico
* **Institución:** Tecnológico Nacional de México (TecNM)
* **Carrera:** Ingeniería en Sistemas Computacionales (ISC)
* **Especialidad:** Redes y Tecnología de Software
* **Desarrollador:** Antonio Yáñez Hernández
* **Fecha:** Abril 2026

---

## 🎯 Contexto y Objetivo del Juego

**El Contexto:** El jugador toma el control de un helicóptero de combate de alta tecnología que ha quedado atrapado en una red de cavernas volcánicas subterráneas. El entorno es altamente hostil, con un espacio de maniobra reducido y fuertemente defendido por patrullas enemigas y sistemas de seguridad automatizados (torretas antiaéreas).

**El Objetivo:** Sobrevivir a las oleadas y alcanzar la puntuación meta (`Score Target`) de cada nivel para avanzar. 
* 🚁 **Helicópteros Enemigos:** +20 Puntos.
* 🗼 **Torretas Terrestres:** +50 Puntos.

El juego cuenta con **10 niveles de dificultad progresiva**. La puntuación máxima (Récord) se almacena dinámicamente en la memoria de la sesión actual, reiniciándose al cerrar el navegador para ofrecer un desafío fresco en cada partida.

---

## 🚀 Características Principales

* **Físicas Nativas:** Implementación matemática de gravedad constante y fricción ambiental para simular el peso y la inercia del helicóptero.
* **Inteligencia Artificial Básica:** Los enemigos cuentan con dos estados lógicos: *Patrulla* (movimiento horizontal errático) y *Ataque* (persecución activa del jugador cuando entra en su radio de detección).
* **Renderizado de Texturas:** Uso de la API `createPattern` combinada con matrices de transformación (`DOMMatrix`) para rellenar polígonos con texturas de roca escaladas de manera eficiente.
* **Diseño Responsivo (Híbrido):** La interfaz, estructurada con **Bootstrap 5**, adapta el tamaño del Canvas a la pantalla. Además, inyecta dinámicamente controles virtuales (D-Pad) y detecta eventos táctiles (`touchstart`, `touchmove`) si se accede desde un dispositivo móvil.
* **Motor de Audio Simultáneo:** Sistema de clonación de nodos de audio (`cloneNode()`) para permitir la reproducción simultánea de múltiples efectos de sonido (explosiones, disparos múltiples) sin saturación ni interrupciones.

---

## ⚙️ Mecánicas Técnicas y Algoritmos

### 1. Detección de Colisiones (AABB)
El motor del juego utiliza el algoritmo **Axis-Aligned Bounding Box (AABB)** para calcular las colisiones entre entidades (jugador, enemigos, balas y rocas). Se evalúa si los bordes rectangulares de dos objetos se superponen en el espacio 2D, gestionando el daño o la eliminación del objeto (`splice` de los arrays) de forma inmediata.

### 2. Matemáticas Trigonométricas para Puntería
El sistema de apuntado (tanto del jugador con el mouse, como de las torretas enemigas) utiliza la función matemática `Math.atan2(dy, dx)`. Esto calcula el ángulo exacto en radianes entre el origen (el cañón) y el objetivo, permitiendo generar vectores de velocidad (`vx`, `vy`) precisos utilizando seno y coseno para la trayectoria de los proyectiles.

### 3. Estética CRT y CSS Avanzado
Para emular la pantalla de una máquina recreativa antigua, se sobrepuso un pseudo-elemento CSS (`::after`) con un gradiente lineal repetitivo transparente que simula las **Scanlines** (líneas de escaneo) de un monitor de tubo catódico. Esto se combina con efectos de `box-shadow` múltiple para generar el brillo (*glow*) de neón en los textos y los bordes del Canvas.

---

## 🕹️ Operación e Instrucciones de Uso

El videojuego no requiere la instalación de dependencias, librerías locales ni servidores (Node.js/Python). Funciona de manera estática y local del lado del cliente.

### Requisitos del Sistema
* Navegador Web moderno con soporte para HTML5 Canvas (Google Chrome, Mozilla Firefox, Microsoft Edge, Safari).
* Resolución de pantalla recomendada: 1024x768 o superior para escritorio. (Soporte para móviles incluido).

### Instalación y Ejecución
1. Extraer los archivos del proyecto.
2. Asegurar que la estructura de carpetas mantenga el archivo `index.html` en la raíz y los recursos en la carpeta `/assets`.
3. Abrir el archivo `index.html` directamente en el navegador.

### Controles de Juego

**Modo Escritorio (PC):**
* **Moverse:** Teclas `W`, `A`, `S`, `D`.
* **Apuntar:** Movimiento del ratón (puntero de mira personalizado).
* **Disparar:** Clic Izquierdo del ratón.

**Modo Dispositivo Móvil:**
* **Moverse:** D-Pad táctil en pantalla.
* **Apuntar y Disparar:** Tocar la pantalla sobre el objetivo deseado.

---

## 📂 Arquitectura de Directorios

```text
/
├── index.html              # Estructura de la aplicación, UI de Bootstrap y Canvas
├── README.md               # Documentación y manual técnico del proyecto
└── assets/
    ├── css/
    │   └── styles.css      # Reglas de estilo, animaciones CSS3 y diseño arcade
    ├── js/
    │   └── main.js         # Lógica central: Bucle de juego, físicas, IA y renderizado
    ├── img/
    │   ├── player.png      # Sprite principal del jugador
    │   ├── enemy.png       # Sprite de patrulla enemiga
    │   ├── turret_base.png # Base estática de la torreta
    │   ├── turret_gun.png  # Cañón dinámico de la torreta
    │   ├── rock_texture.png# Patrón de textura repetitiva para muros
    │   ├── cursor.png      # Imagen para el puntero personalizado (Hotspot 16x16)
    │   ├── explosion.png   # Sprite para efectos de partículas
    │   ├── fondogame.png   # Imagen de fondo (background-size: cover)
    │   └── favicon.png     # Icono web
    └── audio/
        ├── disparot.wav    # SFX Disparo
        ├── explosion.wav   # SFX Destrucción de entidades
        ├── hit.mp3         # SFX Daño e impacto
        ├── nivel.mp3       # SFX Transición de nivel
        ├── gameover.wav    # SFX Derrota del jugador
        └── bgm.mp3         # Pista de audio en bucle (Música de fondo)
```

### Autor

**Desarrollador**
* **Programador:** Antonio Yañez Hernandez.
* **Materia:** Graficación.
* **Examen:** Tema 2.