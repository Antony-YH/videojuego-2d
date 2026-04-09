const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreUI = document.getElementById('scoreUI');
const healthUI = document.getElementById('healthUI');

let score = 0;
let gameOver = false;

// --- OBJETOS Y ARREGLOS ---
// Todo será rectangular (Cajas AABB) para que las colisiones con las paredes sean perfectas

const player = {
    x: 100, y: 100, 
    width: 30, height: 30, 
    speed: 4, 
    health: 100,
    color: '#1e90ff' // Azul
};

// El Mapa de Obstáculos (Paredes)
const walls = [
    { x: 200, y: 150, width: 50, height: 300, color: '#747d8c' },
    { x: 550, y: 150, width: 50, height: 300, color: '#747d8c' },
    { x: 350, y: 50,  width: 100, height: 50, color: '#747d8c' },
    { x: 350, y: 500, width: 100, height: 50, color: '#747d8c' }
];

const bullets = [];
const enemies = [];

// --- CONTROLES (WASD) ---
const keys = { w: false, a: false, s: false, d: false };

window.addEventListener('keydown', e => {
    if (e.key === 'w' || e.key === 'W') keys.w = true;
    if (e.key === 'a' || e.key === 'A') keys.a = true;
    if (e.key === 's' || e.key === 'S') keys.s = true;
    if (e.key === 'd' || e.key === 'D') keys.d = true;
});

window.addEventListener('keyup', e => {
    if (e.key === 'w' || e.key === 'W') keys.w = false;
    if (e.key === 'a' || e.key === 'A') keys.a = false;
    if (e.key === 's' || e.key === 'S') keys.s = false;
    if (e.key === 'd' || e.key === 'D') keys.d = false;
});

// --- DISPARO CON RATÓN ---
canvas.addEventListener('mousedown', e => {
    if (gameOver) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Calcular el centro del jugador
    const pCenterX = player.x + player.width / 2;
    const pCenterY = player.y + player.height / 2;

    const angle = Math.atan2(mouseY - pCenterY, mouseX - pCenterX);

    bullets.push({
        x: pCenterX - 5, // -5 para centrar la bala (que mide 10)
        y: pCenterY - 5,
        width: 10, height: 10,
        vx: Math.cos(angle) * 10, // Velocidad en X
        vy: Math.sin(angle) * 10, // Velocidad en Y
        color: '#ffdd59'
    });
});

// --- GENERADOR DE ENEMIGOS ---
setInterval(() => {
    if (gameOver) return;
    
    let ex, ey;
    // Aparecen en los bordes
    if (Math.random() < 0.5) {
        ex = Math.random() < 0.5 ? -40 : canvas.width + 40;
        ey = Math.random() * canvas.height;
    } else {
        ex = Math.random() * canvas.width;
        ey = Math.random() < 0.5 ? -40 : canvas.height + 40;
    }

    enemies.push({
        x: ex, y: ey,
        width: 30, height: 30,
        speed: 2,
        color: '#ff4757' // Rojo
    });
}, 1500); // Un enemigo cada 1.5 segundos

// --- FUNCIÓN UNIVERSAL DE COLISIÓN (AABB) ---
function checkCollision(r1, r2) {
    return r1.x < r2.x + r2.width &&
           r1.x + r1.width > r2.x &&
           r1.y < r2.y + r2.height &&
           r1.y + r1.height > r2.y;
}

// --- BUCLE PRINCIPAL ---
function update() {
    if (gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ff4757';
        ctx.font = '50px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('ELIMINADO', canvas.width/2, canvas.height/2);
        return;
    }
    
    requestAnimationFrame(update);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. MOVER JUGADOR (Con deslizamiento de paredes)
    let nextX = player.x;
    let nextY = player.y;

    if (keys.w) nextY -= player.speed;
    if (keys.s) nextY += player.speed;
    if (keys.a) nextX -= player.speed;
    if (keys.d) nextX += player.speed;

    // Colisión en X: Solo aplicamos el movimiento si NO choca con una pared
    let canMoveX = true;
    for (let wall of walls) {
        if (checkCollision({x: nextX, y: player.y, width: player.width, height: player.height}, wall)) canMoveX = false;
    }
    if (canMoveX && nextX > 0 && nextX + player.width < canvas.width) player.x = nextX;

    // Colisión en Y
    let canMoveY = true;
    for (let wall of walls) {
        if (checkCollision({x: player.x, y: nextY, width: player.width, height: player.height}, wall)) canMoveY = false;
    }
    if (canMoveY && nextY > 0 && nextY + player.height < canvas.height) player.y = nextY;

    // Dibujar Jugador
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);

    // 2. ACTUALIZAR BALAS
    for (let i = bullets.length - 1; i >= 0; i--) {
        let b = bullets[i];
        b.x += b.vx;
        b.y += b.vy;

        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.width, b.height);

        // Si la bala sale de la pantalla
        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
            bullets.splice(i, 1);
            continue;
        }

        // Colisión Bala vs Pared
        let hitWall = false;
        for (let wall of walls) {
            if (checkCollision(b, wall)) hitWall = true;
        }
        if (hitWall) {
            bullets.splice(i, 1);
            continue;
        }
    }

    // 3. ACTUALIZAR ENEMIGOS
    for (let i = enemies.length - 1; i >= 0; i--) {
        let e = enemies[i];

        // Mover hacia el jugador
        const angle = Math.atan2((player.y + player.height/2) - (e.y + e.height/2), (player.x + player.width/2) - (e.x + e.width/2));
        
        let eNextX = e.x + Math.cos(angle) * e.speed;
        let eNextY = e.y + Math.sin(angle) * e.speed;

        // Enemigos también chocan con paredes (para que no las atraviesen como fantasmas)
        let eCanMoveX = true;
        let eCanMoveY = true;
        for (let wall of walls) {
            if (checkCollision({x: eNextX, y: e.y, width: e.width, height: e.height}, wall)) eCanMoveX = false;
            if (checkCollision({x: e.x, y: eNextY, width: e.width, height: e.height}, wall)) eCanMoveY = false;
        }
        if (eCanMoveX) e.x = eNextX;
        if (eCanMoveY) e.y = eNextY;

        ctx.fillStyle = e.color;
        ctx.fillRect(e.x, e.y, e.width, e.height);

        // Colisión Enemigo vs Bala
        for (let j = bullets.length - 1; j >= 0; j--) {
            if (checkCollision(e, bullets[j])) {
                enemies.splice(i, 1);
                bullets.splice(j, 1);
                score += 10;
                scoreUI.textContent = score;
                break; // Romper ciclo de balas para no causar errores de índice
            }
        }

        // Colisión Enemigo vs Jugador
        if (enemies[i] && checkCollision(e, player)) {
            player.health -= 25;
            healthUI.textContent = player.health;
            enemies.splice(i, 1); // El enemigo explota al tocarte
            if (player.health <= 0) gameOver = true;
        }
    }

    // 4. DIBUJAR PAREDES (Obstáculos)
    for (let wall of walls) {
        ctx.fillStyle = wall.color;
        ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
        // Borde oscuro para dar profundidad
        ctx.strokeStyle = '#2f3542';
        ctx.lineWidth = 2;
        ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
    }
}

update();