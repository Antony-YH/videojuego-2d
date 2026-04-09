const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreUI = document.getElementById('scoreUI');
const healthUI = document.getElementById('healthUI');

let score = 0;
let gameOver = false;

// --- OBJETOS Y ARREGLOS ---

const player = {
    x: 100, y: 100, 
    width: 30, height: 30, 
    speed: 4, 
    health: 100,
    color: '#1e90ff' // Azul
};

// El Mapa de Obstáculos
const walls = [
    { x: 200, y: 150, width: 50, height: 300, color: '#747d8c' },
    { x: 550, y: 150, width: 50, height: 300, color: '#747d8c' },
    { x: 350, y: 50,  width: 100, height: 50, color: '#747d8c' }
    // Quité el muro de abajo para hacerle espacio a la torreta
];

// La Torreta (Ubicada en la parte inferior del mapa)
const turrets = [
    { 
        x: 375, y: 500, // Posición abajo al centro
        width: 50, height: 50, 
        color: '#e1b12c', // Amarillo oscuro/Naranja
        health: 50, // Es más dura que un enemigo normal
        lastShotTime: 0,
        shootDelay: 1000 // Dispara cada 1 segundo (1000 ms)
    }
];

const bullets = []; // Balas del jugador
const enemyBullets = []; // Balas de la torreta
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

    const pCenterX = player.x + player.width / 2;
    const pCenterY = player.y + player.height / 2;
    const angle = Math.atan2(mouseY - pCenterY, mouseX - pCenterX);

    bullets.push({
        x: pCenterX - 5,
        y: pCenterY - 5,
        width: 10, height: 10,
        vx: Math.cos(angle) * 10,
        vy: Math.sin(angle) * 10,
        color: '#00d8d6' // Balas del jugador (cyan)
    });
});

// --- GENERADOR DE ENEMIGOS ---
setInterval(() => {
    if (gameOver) return;
    
    let ex, ey;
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
        color: '#ff4757'
    });
}, 1500);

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

    // 1. MOVER JUGADOR
    let nextX = player.x;
    let nextY = player.y;

    if (keys.w) nextY -= player.speed;
    if (keys.s) nextY += player.speed;
    if (keys.a) nextX -= player.speed;
    if (keys.d) nextX += player.speed;

    let canMoveX = true;
    for (let wall of walls) {
        if (checkCollision({x: nextX, y: player.y, width: player.width, height: player.height}, wall)) canMoveX = false;
    }
    // Añadimos las torretas como si fueran muros para que el jugador no las atraviese
    for (let t of turrets) {
        if (checkCollision({x: nextX, y: player.y, width: player.width, height: player.height}, t)) canMoveX = false;
    }
    if (canMoveX && nextX > 0 && nextX + player.width < canvas.width) player.x = nextX;

    let canMoveY = true;
    for (let wall of walls) {
        if (checkCollision({x: player.x, y: nextY, width: player.width, height: player.height}, wall)) canMoveY = false;
    }
    for (let t of turrets) {
        if (checkCollision({x: player.x, y: nextY, width: player.width, height: player.height}, t)) canMoveY = false;
    }
    if (canMoveY && nextY > 0 && nextY + player.height < canvas.height) player.y = nextY;

    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);

    // 2. ACTUALIZAR BALAS DEL JUGADOR
    for (let i = bullets.length - 1; i >= 0; i--) {
        let b = bullets[i];
        b.x += b.vx;
        b.y += b.vy;

        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.width, b.height);

        let hitObstacle = false;
        
        // Chocar con paredes
        for (let wall of walls) {
            if (checkCollision(b, wall)) hitObstacle = true;
        }
        
        // Chocar con torretas (les hace daño)
        for (let j = turrets.length - 1; j >= 0; j--) {
            let t = turrets[j];
            if (checkCollision(b, t)) {
                hitObstacle = true;
                t.health -= 10;
                if (t.health <= 0) {
                    turrets.splice(j, 1);
                    score += 50; // Dan muchos puntos
                    scoreUI.textContent = score;
                }
            }
        }

        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height || hitObstacle) {
            bullets.splice(i, 1);
        }
    }

    // 3. ACTUALIZAR ENEMIGOS CUERPO A CUERPO
    for (let i = enemies.length - 1; i >= 0; i--) {
        let e = enemies[i];
        const angle = Math.atan2((player.y + player.height/2) - (e.y + e.height/2), (player.x + player.width/2) - (e.x + e.width/2));
        
        let eNextX = e.x + Math.cos(angle) * e.speed;
        let eNextY = e.y + Math.sin(angle) * e.speed;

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

        for (let j = bullets.length - 1; j >= 0; j--) {
            if (checkCollision(e, bullets[j])) {
                enemies.splice(i, 1);
                bullets.splice(j, 1);
                score += 10;
                scoreUI.textContent = score;
                break; 
            }
        }

        if (enemies[i] && checkCollision(e, player)) {
            player.health -= 25;
            healthUI.textContent = player.health;
            enemies.splice(i, 1); 
            if (player.health <= 0) gameOver = true;
        }
    }

    // 4. ACTUALIZAR TORRETAS Y BALAS ENEMIGAS
    let currentTime = Date.now();
    for (let t of turrets) {
        // Dibujar el cuerpo de la torreta
        ctx.fillStyle = t.color;
        ctx.fillRect(t.x, t.y, t.width, t.height);
        
        // Calcular ángulo hacia el jugador para el "cañón" y los disparos
        const tCenterX = t.x + t.width / 2;
        const tCenterY = t.y + t.height / 2;
        const pCenterX = player.x + player.width / 2;
        const pCenterY = player.y + player.height / 2;
        const angleToPlayer = Math.atan2(pCenterY - tCenterY, pCenterX - tCenterX);

        // Dibujar el cañón apuntando al jugador
        ctx.save();
        ctx.translate(tCenterX, tCenterY);
        ctx.rotate(angleToPlayer);
        ctx.fillStyle = '#b33939'; // Cañón rojo oscuro
        ctx.fillRect(0, -5, 30, 10);
        ctx.restore();

        // Lógica de disparo de la torreta
        if (currentTime - t.lastShotTime > t.shootDelay) {
            enemyBullets.push({
                x: tCenterX + Math.cos(angleToPlayer) * 30 - 5, // Sale de la punta del cañón
                y: tCenterY + Math.sin(angleToPlayer) * 30 - 5,
                width: 10, height: 10,
                vx: Math.cos(angleToPlayer) * 6, // Las balas enemigas son un poco más lentas
                vy: Math.sin(angleToPlayer) * 6,
                color: '#ff4757' // Balas rojas
            });
            t.lastShotTime = currentTime;
        }
    }

    // Mover balas de la torreta
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        let eb = enemyBullets[i];
        eb.x += eb.vx;
        eb.y += eb.vy;

        ctx.fillStyle = eb.color;
        ctx.fillRect(eb.x, eb.y, eb.width, eb.height);

        let ebHit = false;
        
        // Las balas enemigas chocan con las paredes
        for (let wall of walls) {
            if (checkCollision(eb, wall)) ebHit = true;
        }

        // Las balas enemigas dañan al jugador
        if (checkCollision(eb, player)) {
            ebHit = true;
            player.health -= 15;
            healthUI.textContent = player.health;
            if (player.health <= 0) gameOver = true;
        }

        if (eb.x < 0 || eb.x > canvas.width || eb.y < 0 || eb.y > canvas.height || ebHit) {
            enemyBullets.splice(i, 1);
        }
    }

    // 5. DIBUJAR PAREDES
    for (let wall of walls) {
        ctx.fillStyle = wall.color;
        ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
        ctx.strokeStyle = '#2f3542';
        ctx.lineWidth = 2;
        ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
    }
}

update();