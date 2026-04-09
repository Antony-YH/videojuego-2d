const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreUI = document.getElementById('scoreUI');
const healthUI = document.getElementById('healthUI');

let score = 0;
let gameOver = false;

// --- 1. FÍSICAS GLOBALES DEL MUNDO ---
const GRAVITY = 0.15;
const FRICTION = 0.96; // Resistencia del aire (hace que el vuelo se sienta suave)

// --- 2. EL MAPA (Cavernas y Rocas Flotantes) ---
const rocks = [
    { x: 0, y: 0, width: 800, height: 30, color: '#8B4513' },      // Techo
    { x: 0, y: 570, width: 800, height: 30, color: '#8B4513' },    // Suelo (Lava/Tierra)
    { x: -20, y: 0, width: 30, height: 600, color: '#8B4513' },    // Pared Izquierda
    { x: 790, y: 0, width: 30, height: 600, color: '#8B4513' },    // Pared Derecha
    
    // Islas centrales simulando las de tu imagen
    { x: 250, y: 150, width: 100, height: 60, color: '#A0522D' },
    { x: 450, y: 100, width: 120, height: 50, color: '#A0522D' },
    { x: 300, y: 350, width: 200, height: 80, color: '#A0522D' },
    { x: 100, y: 450, width: 80, height: 100, color: '#A0522D' },
    { x: 650, y: 300, width: 90, height: 120, color: '#A0522D' }
];

// --- 3. JUGADOR (Helicóptero con Físicas) ---
const player = {
    x: 100, y: 250, 
    width: 35, height: 20, // Más ancho que alto (vista lateral)
    vx: 0, vy: 0, // Velocidad en X y en Y (Inercia)
    thrust: -0.35, // Fuerza del motor hacia arriba
    speed: 0.25,   // Fuerza lateral
    health: 100,
    color: '#3498db', // Azul
    aimAngle: 0
};

let bullets = []; 
let enemies = [];
let rotorFrame = 0; // Para animar las hélices

// --- CONTROLES ---
const keys = { w: false, a: false, s: false, d: false };

window.addEventListener('keydown', e => {
    if (e.key === 'w' || e.key === 'W') keys.w = true;
    if (e.key === 'a' || e.key === 'A') keys.a = true;
    if (e.key === 's' || e.key === 'S') keys.s = true; // Empuja un poco hacia abajo
    if (e.key === 'd' || e.key === 'D') keys.d = true;
});

window.addEventListener('keyup', e => {
    if (e.key === 'w' || e.key === 'W') keys.w = false;
    if (e.key === 'a' || e.key === 'A') keys.a = false;
    if (e.key === 's' || e.key === 'S') keys.s = false;
    if (e.key === 'd' || e.key === 'D') keys.d = false;
});

// Apuntar y Disparar
canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    player.aimAngle = Math.atan2(mouseY - (player.y + player.height/2), mouseX - (player.x + player.width/2));
});

canvas.addEventListener('mousedown', e => {
    if (gameOver) return;
    bullets.push({
        x: player.x + player.width/2, 
        y: player.y + player.height/2, 
        width: 6, height: 4,
        vx: Math.cos(player.aimAngle) * 12, 
        vy: Math.sin(player.aimAngle) * 12,
        color: '#f1c40f', dead: false 
    });
});

// --- ENEMIGOS ---
setInterval(() => {
    if (gameOver || enemies.length >= 4) return; // Máximo 4 enemigos a la vez
    
    // Intentan aparecer en la derecha o izquierda
    let ex = Math.random() < 0.5 ? 50 : 700;
    let ey = Math.random() * 400 + 100;

    enemies.push({
        x: ex, y: ey, width: 35, height: 20, 
        vx: 0, vy: 0,
        color: '#e74c3c', // Rojo
        dead: false,
        shootCooldown: 0
    });
}, 3000);

// --- COLISIONES AABB ---
function checkCollision(r1, r2) {
    return r1.x < r2.x + r2.width && r1.x + r1.width > r2.x && r1.y < r2.y + r2.height && r1.y + r1.height > r2.y;
}

// --- DIBUJO DEL HELICÓPTERO (Vista Lateral) ---
function drawHeliSide(obj, isFacingRight) {
    ctx.save();
    ctx.translate(obj.x + obj.width/2, obj.y + obj.height/2);
    
    // Inclinación visual dependiendo de la velocidad en X
    ctx.rotate(obj.vx * 0.05);
    
    // Si apunta o va hacia la izquierda, volteamos el dibujo
    if (!isFacingRight) ctx.scale(-1, 1);

    // Cabina
    ctx.fillStyle = obj.color;
    ctx.beginPath();
    ctx.ellipse(5, 0, 15, 10, 0, 0, Math.PI*2);
    ctx.fill();

    // Cola
    ctx.fillRect(-20, -2, 15, 4);
    
    // Rotor de cola (Gira rápido)
    ctx.fillStyle = (rotorFrame % 2 === 0) ? '#fff' : '#555';
    ctx.beginPath(); ctx.arc(-20, 0, 5, 0, Math.PI*2); ctx.fill();

    // Hélice Principal
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(-15, -12, (rotorFrame % 3 === 0) ? 30 : 5, 2);

    // Cristal (apuntando a la derecha local)
    ctx.fillStyle = '#2c3e50';
    ctx.beginPath();
    ctx.arc(10, -2, 5, 0, Math.PI*2);
    ctx.fill();

    ctx.restore();
}

// --- BUCLE PRINCIPAL ---
function update() {
    if (gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#e74c3c'; ctx.font = '40px Arial'; ctx.textAlign = 'center';
        ctx.fillText('ESTRELLADO', canvas.width/2, canvas.height/2);
        return;
    }
    
    requestAnimationFrame(update);
    // Fondo de la cueva oscuro
    ctx.fillStyle = '#0b1320'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    rotorFrame++;

    // --- 1. FÍSICAS DEL JUGADOR ---
    player.vy += GRAVITY; // La gravedad siempre tira hacia abajo

    if (keys.w) player.vy += player.thrust; // Motor encendido
    if (keys.s) player.vy += player.speed;  // Bajar más rápido
    if (keys.a) player.vx -= player.speed;  // Mover izq
    if (keys.d) player.vx += player.speed;  // Mover der

    // Aplicar fricción para que no acelere al infinito
    player.vx *= FRICTION;
    player.vy *= FRICTION;

    // Calcular próxima posición
    let nextX = player.x + player.vx;
    let nextY = player.y + player.vy;

    // Colisiones con las rocas
    let hitX = false, hitY = false;
    for (let rock of rocks) {
        if (checkCollision({x: nextX, y: player.y, width: player.width, height: player.height}, rock)) hitX = true;
        if (checkCollision({x: player.x, y: nextY, width: player.width, height: player.height}, rock)) hitY = true;
    }

    if (hitX) player.vx = 0; // Chocar contra pared te detiene en seco
    else player.x = nextX;
    
    if (hitY) {
        // Si golpeas el techo o el suelo fuerte, pierdes vida
        if (Math.abs(player.vy) > 2) {
            player.health -= 10;
            healthUI.textContent = player.health;
            if (player.health <= 0) gameOver = true;
        }
        player.vy = 0; 
    } else {
        player.y = nextY;
    }

    // --- 2. IA DE ENEMIGOS (Con Físicas) ---
    for (let e of enemies) {
        if (e.dead) continue;

        e.vy += GRAVITY;
        
        // IA básica de vuelo: Si están más abajo que el jugador, aceleran hacia arriba
        if (e.y > player.y - 20) e.vy += player.thrust * 0.8; 
        
        // Persecución lateral
        if (e.x < player.x) e.vx += player.speed * 0.5;
        if (e.x > player.x) e.vx -= player.speed * 0.5;

        e.vx *= FRICTION;
        e.vy *= FRICTION;

        let eNextX = e.x + e.vx;
        let eNextY = e.y + e.vy;

        let eHitX = false, eHitY = false;
        for (let rock of rocks) {
            if (checkCollision({x: eNextX, y: e.y, width: e.width, height: e.height}, rock)) eHitX = true;
            if (checkCollision({x: e.x, y: eNextY, width: e.width, height: e.height}, rock)) eHitY = true;
        }

        if (eHitX) e.vx *= -0.5; // Rebotan un poco si chocan
        else e.x = eNextX;
        
        if (eHitY) e.vy = 0;
        else e.y = eNextY;

        // Disparo enemigo (hacia el jugador)
        e.shootCooldown--;
        if (e.shootCooldown <= 0 && Math.hypot(player.x - e.x, player.y - e.y) < 300) {
            let angleToPlayer = Math.atan2((player.y) - (e.y), (player.x) - (e.x));
            bullets.push({ // Reutilizamos el array de balas para simplificar (fuego amigo activo)
                x: e.x + e.width/2, y: e.y + e.height/2, 
                width: 6, height: 4,
                vx: Math.cos(angleToPlayer) * 6, vy: Math.sin(angleToPlayer) * 6,
                color: '#e74c3c', dead: false, isEnemyBullet: true 
            });
            e.shootCooldown = 100;
        }
    }

    // --- 3. ACTUALIZAR BALAS ---
    for (let b of bullets) {
        b.x += b.vx; b.y += b.vy;
        
        // Efecto visual de la bala
        ctx.fillStyle = b.color;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillRect(-5, -2, 10, 4); ctx.restore();

        for (let rock of rocks) if (checkCollision(b, rock)) b.dead = true;

        // Bala enemiga vs Jugador
        if (b.isEnemyBullet && checkCollision(b, player)) {
            b.dead = true; player.health -= 15; healthUI.textContent = player.health;
            if (player.health <= 0) gameOver = true;
        }

        // Bala del jugador vs Enemigos
        if (!b.isEnemyBullet) {
            for (let e of enemies) {
                if (!e.dead && checkCollision(b, e)) {
                    b.dead = true; e.dead = true; score += 20; scoreUI.textContent = score;
                }
            }
        }
    }

    // --- 4. RENDERIZADO VISUAL ---
    
    // Rocas/Caverna
    for (let rock of rocks) {
        ctx.fillStyle = rock.color;
        ctx.fillRect(rock.x, rock.y, rock.width, rock.height);
        // Detalles de piedra
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(rock.x, rock.y + rock.height - 5, rock.width, 5);
        ctx.fillRect(rock.x + rock.width - 5, rock.y, 5, rock.height);
    }

    // Dibujar Enemigos
    for (let e of enemies) if (!e.dead) drawHeliSide(e, e.vx > 0);

    // Dibujar Jugador
    // El jugador mira hacia donde esté el ratón
    let isFacingRight = Math.abs(player.aimAngle) < Math.PI / 2;
    drawHeliSide(player, isFacingRight);

    // Limpieza
    bullets = bullets.filter(b => !b.dead);
    enemies = enemies.filter(e => !e.dead);
}

update();