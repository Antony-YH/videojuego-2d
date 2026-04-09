const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreUI = document.getElementById('scoreUI');
const healthUI = document.getElementById('healthUI');

let score = 0;
let gameOver = false;

// --- 1. PRIMERO DEFINIMOS EL MAPA Y OBSTÁCULOS ---
const walls = [
    { x: 200, y: 150, width: 50, height: 300, color: '#747d8c' },
    { x: 550, y: 150, width: 50, height: 300, color: '#747d8c' },
    { x: 350, y: 50,  width: 100, height: 50, color: '#747d8c' },
    { x: 50, y: 50, width: 70, height: 70, color: '#747d8c' },   
    { x: 680, y: 50, width: 70, height: 70, color: '#747d8c' },  
    { x: 50, y: 480, width: 70, height: 70, color: '#747d8c' },  
    { x: 680, y: 480, width: 70, height: 70, color: '#747d8c' }, 
    { x: 0, y: 280, width: 100, height: 40, color: '#747d8c' },  
    { x: 700, y: 280, width: 100, height: 40, color: '#747d8c' } 
];

const turrets = [
    { 
        x: 375, y: 500, 
        width: 50, height: 50, 
        color: '#e1b12c', 
        health: 50, 
        lastShotTime: 0,
        shootDelay: 300, 
        currentAngle: 0  
    }
];

// --- 2. DEFINIMOS LAS COLISIONES ANTES DEL JUGADOR ---
function checkCollision(r1, r2) {
    return r1.x < r2.x + r2.width &&
           r1.x + r1.width > r2.x &&
           r1.y < r2.y + r2.height &&
           r1.y + r1.height > r2.y;
}

// --- 3. LÓGICA DE APARICIÓN SEGURA (SPAWN) ---
function getRandomSafePosition(objWidth, objHeight) {
    let safe = false;
    let tryX, tryY;
    
    // Este bucle se repetirá hasta encontrar un lugar donde no choques con nada
    while (!safe) {
        // Elegimos un punto al azar dentro del tamaño del canvas
        tryX = Math.random() * (canvas.width - objWidth);
        tryY = Math.random() * (canvas.height - objHeight);
        
        let testBox = { x: tryX, y: tryY, width: objWidth, height: objHeight };
        safe = true; // Asumimos que es seguro, hasta que se demuestre lo contrario

        // Choca con muros?
        for (let wall of walls) {
            if (checkCollision(testBox, wall)) safe = false;
        }
        // Choca con torretas?
        for (let t of turrets) {
            if (checkCollision(testBox, t)) safe = false;
        }
    }
    return { x: tryX, y: tryY };
}

// Obtenemos las coordenadas seguras antes de crear al jugador
const startPos = getRandomSafePosition(30, 30);

// --- 4. CREAMOS AL JUGADOR ---
const player = {
    x: startPos.x, // Aparece en la X segura
    y: startPos.y, // Aparece en la Y segura
    width: 30, height: 30, 
    speed: 2.5, 
    health: 100,
    color: '#1e90ff' 
};

// --- ARREGLOS DINÁMICOS ---
let bullets = []; 
let enemyBullets = []; 
let enemies = [];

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
        color: '#00d8d6',
        dead: false 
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
        color: '#ffa502',
        dead: false,
        state: 'wander',
        wanderAngle: Math.random() * Math.PI * 2,
        lastWanderChange: Date.now(),
        detectionRadius: 250 
    });
}, 1500);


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

    let moveX = 0;
    let moveY = 0;
    if (keys.w) moveY -= 1;
    if (keys.s) moveY += 1;
    if (keys.a) moveX -= 1;
    if (keys.d) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
        let length = Math.hypot(moveX, moveY);
        nextX += (moveX / length) * player.speed;
        nextY += (moveY / length) * player.speed;
    }

    let canMoveX = true, canMoveY = true;
    for (let wall of walls) {
        if (checkCollision({x: nextX, y: player.y, width: player.width, height: player.height}, wall)) canMoveX = false;
        if (checkCollision({x: player.x, y: nextY, width: player.width, height: player.height}, wall)) canMoveY = false;
    }
    for (let t of turrets) {
        if (checkCollision({x: nextX, y: player.y, width: player.width, height: player.height}, t)) canMoveX = false;
        if (checkCollision({x: player.x, y: nextY, width: player.width, height: player.height}, t)) canMoveY = false;
    }
    if (canMoveX && nextX > 0 && nextX + player.width < canvas.width) player.x = nextX;
    if (canMoveY && nextY > 0 && nextY + player.height < canvas.height) player.y = nextY;

    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);

    // 2. ACTUALIZAR BALAS DEL JUGADOR
    for (let b of bullets) {
        b.x += b.vx;
        b.y += b.vy;

        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.width, b.height);

        for (let wall of walls) if (checkCollision(b, wall)) b.dead = true;
        
        for (let j = turrets.length - 1; j >= 0; j--) {
            let t = turrets[j];
            if (checkCollision(b, t)) {
                b.dead = true;
                t.health -= 10;
                if (t.health <= 0) {
                    turrets.splice(j, 1);
                    score += 50; 
                    scoreUI.textContent = score;
                }
            }
        }

        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) b.dead = true;
    }

    // 3. ACTUALIZAR ENEMIGOS
    for (let i = 0; i < enemies.length; i++) {
        let e = enemies[i];
        if (e.dead) continue;

        const distToPlayer = Math.hypot((player.x + player.width/2) - (e.x + e.width/2), (player.y + player.height/2) - (e.y + e.height/2));
        let angle;

        if (distToPlayer < e.detectionRadius) {
            e.state = 'pursue';
            e.color = '#ff4757'; 
            angle = Math.atan2((player.y + player.height/2) - (e.y + e.height/2), (player.x + player.width/2) - (e.x + e.width/2));
        } else {
            e.state = 'wander';
            e.color = '#ffa502'; 
            
            if (Date.now() - e.lastWanderChange > 2000) {
                e.wanderAngle = Math.random() * Math.PI * 2;
                e.lastWanderChange = Date.now();
            }
            angle = e.wanderAngle;
        }
        
        let eNextX = e.x + Math.cos(angle) * e.speed;
        let eNextY = e.y + Math.sin(angle) * e.speed;

        let eCanMoveX = true, eCanMoveY = true;
        for (let wall of walls) {
            if (checkCollision({x: eNextX, y: e.y, width: e.width, height: e.height}, wall)) eCanMoveX = false;
            if (checkCollision({x: e.x, y: eNextY, width: e.width, height: e.height}, wall)) eCanMoveY = false;
        }

        if ((!eCanMoveX || !eCanMoveY) && e.state === 'wander') {
            e.wanderAngle += Math.PI; 
        }

        if (eCanMoveX) e.x = eNextX;
        if (eCanMoveY) e.y = eNextY;

        ctx.fillStyle = e.color;
        ctx.fillRect(e.x, e.y, e.width, e.height);

        for (let k = 0; k < enemies.length; k++) {
            if (i !== k && !enemies[k].dead && checkCollision(e, enemies[k])) {
                e.dead = true;
                enemies[k].dead = true;
                score += 15; 
                scoreUI.textContent = score;
            }
        }

        for (let b of bullets) {
            if (!b.dead && checkCollision(e, b)) {
                e.dead = true;
                b.dead = true;
                score += 10;
                scoreUI.textContent = score;
            }
        }

        if (checkCollision(e, player)) {
            player.health -= 25;
            healthUI.textContent = player.health;
            e.dead = true; 
            if (player.health <= 0) gameOver = true;
        }
    }

    // 4. ACTUALIZAR TORRETAS Y BALAS ENEMIGAS
    let currentTime = Date.now();
    for (let t of turrets) {
        ctx.fillStyle = t.color;
        ctx.fillRect(t.x, t.y, t.width, t.height);
        
        const tCenterX = t.x + t.width / 2;
        const tCenterY = t.y + t.height / 2;

        if (currentTime - t.lastShotTime > t.shootDelay) {
            t.currentAngle = Math.random() * Math.PI * 2;
            enemyBullets.push({
                x: tCenterX + Math.cos(t.currentAngle) * 30 - 5, 
                y: tCenterY + Math.sin(t.currentAngle) * 30 - 5,
                width: 10, height: 10,
                vx: Math.cos(t.currentAngle) * 6, 
                vy: Math.sin(t.currentAngle) * 6,
                color: '#ff4757',
                dead: false
            });
            t.lastShotTime = currentTime;
        }

        ctx.save();
        ctx.translate(tCenterX, tCenterY);
        ctx.rotate(t.currentAngle);
        ctx.fillStyle = '#b33939'; 
        ctx.fillRect(0, -5, 30, 10);
        ctx.restore();
    }

    for (let eb of enemyBullets) {
        eb.x += eb.vx;
        eb.y += eb.vy;

        ctx.fillStyle = eb.color;
        ctx.fillRect(eb.x, eb.y, eb.width, eb.height);

        for (let wall of walls) if (checkCollision(eb, wall)) eb.dead = true;

        for (let e of enemies) {
            if (!e.dead && checkCollision(eb, e)) {
                eb.dead = true;
                e.dead = true;
                score += 5; 
                scoreUI.textContent = score;
            }
        }

        if (checkCollision(eb, player)) {
            eb.dead = true;
            player.health -= 15;
            healthUI.textContent = player.health;
            if (player.health <= 0) gameOver = true;
        }

        if (eb.x < 0 || eb.x > canvas.width || eb.y < 0 || eb.y > canvas.height) eb.dead = true;
    }

    // 5. DIBUJAR PAREDES 
    for (let wall of walls) {
        ctx.fillStyle = wall.color;
        ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
        
        ctx.strokeStyle = '#2f3542';
        ctx.lineWidth = 2;
        ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fillRect(wall.x, wall.y, wall.width, 5);
    }

    // 6. LIMPIEZA
    bullets = bullets.filter(b => !b.dead);
    enemyBullets = enemyBullets.filter(eb => !eb.dead);
    enemies = enemies.filter(e => !e.dead);
}

update();