const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- CARGA DE IMÁGENES (SPRITES) ---
const assets = {
    player: new Image(),
    enemy: new Image(),
    turretBase: new Image(),
    turretGun: new Image(),
    rockTexture: new Image() // 🔥 NUEVA IMAGEN: Textura para las rocas
};

assets.player.src = './assets/img/player.png';
assets.enemy.src = './assets/img/enemy.png';
assets.turretBase.src = './assets/img/turret_base.png';
assets.turretGun.src = './assets/img/turret_gun.png';
assets.rockTexture.src = './assets/img/rock_texture.png'; // 🔥 Carga la textura

let rockPattern = null; // Variable para guardar el patrón de la textura

// --- ESTADOS DEL JUEGO ---
let gameStarted = false; 
let score = 0;
let scoreAtLevelStart = 0; 
let gameOver = false;
let gameWon = false;

let level = 1;
const MAX_LEVEL = 10;
let scoreTarget = 100; 

let levelTransition = false;
let transitionTimer = 0; 

// --- 1. FÍSICAS GLOBALES ---
const TWO_PI = Math.PI * 2;
const GRAVITY = 0.05;  
const FRICTION = 0.96; 

// --- 2. EL MAPA ESTÁTICO MEJORADO ---
const rocks = [
    // Bordes de la pantalla
    { x: 0, y: 0, width: 900, height: 40, color: '#8B4513' },      
    { x: 0, y: 570, width: 900, height: 30, color: '#8B4513' },    
    { x: -20, y: 0, width: 30, height: 600, color: '#8B4513' },    
    { x: 890, y: 0, width: 30, height: 600, color: '#8B4513' },    
    
    // Estalactitas (Techo)
    { x: 150, y: 40, width: 80, height: 100, color: '#A0522D' },
    { x: 420, y: 40, width: 140, height: 80, color: '#A0522D' },
    { x: 750, y: 40, width: 70, height: 130, color: '#A0522D' },
    
    // Estalagmitas (Suelo)
    { x: 200, y: 450, width: 120, height: 120, color: '#A0522D' },
    { x: 650, y: 420, width: 100, height: 150, color: '#A0522D' },
    
    // Islas flotantes centrales
    { x: 100, y: 260, width: 140, height: 40, color: '#A0522D' },
    { x: 380, y: 300, width: 180, height: 50, color: '#A0522D' },
    { x: 680, y: 240, width: 130, height: 40, color: '#A0522D' }
];

// --- 3. TORRETAS ALEATORIAS ---
function spawnTurrets() {
    let newTurrets = [];
    let maxTurrets = 2 + Math.floor(level / 2); 
    
    let availableIslands = [];
    for(let i = 4; i < rocks.length; i++) {
        if (rocks[i].y > 40) { 
            availableIslands.push(rocks[i]);
        }
    }

    availableIslands.sort(() => Math.random() - 0.5);
    let numTurrets = Math.min(maxTurrets, availableIslands.length);

    for (let i = 0; i < numTurrets; i++) {
        let island = availableIslands[i];
        let tw = 50;
        let th = 30;
        let tx = island.x + (island.width / 2) - (tw / 2);
        let ty = island.y - th + 5; 

        newTurrets.push({ 
            x: tx, y: ty, width: tw, height: th, 
            color: '#555', health: 30 + (level * 10), 
            cooldown: 0, dead: false, rangeSq: 62500, aimAngle: 0 
        });
    }
    return newTurrets;
}
let turrets = spawnTurrets();

// --- 4. COLISIONES Y SPAWN ---
function checkCollision(r1, r2) {
    return r1.x < r2.x + r2.width && r1.x + r1.width > r2.x && r1.y < r2.y + r2.height && r1.y + r1.height > r2.y;
}

function getRandomSafePosition(objWidth, objHeight) {
    let safe = false, tryX, tryY;
    while (!safe) {
        tryX = Math.random() * (canvas.width - objWidth - 100) + 50; 
        tryY = Math.random() * (canvas.height - objHeight - 150) + 75; 
        let testBox = { x: tryX, y: tryY, width: objWidth, height: objHeight };
        safe = true; 
        for (let i = 0; i < rocks.length; i++) if (checkCollision(testBox, rocks[i])) safe = false;
        for (let i = 0; i < turrets.length; i++) if (checkCollision(testBox, turrets[i])) safe = false;
    }
    return { x: tryX, y: tryY };
}

// --- 5. JUGADOR ---
const startPos = getRandomSafePosition(60, 35); 
const player = {
    x: startPos.x, y: startPos.y, 
    width: 60, height: 35,
    vx: 0, vy: 0, 
    thrust: -0.14, 
    speed: 0.08,   
    health: 100,
    maxHealth: 100, 
    color: '#3498db', 
    aimAngle: 0,
    img: assets.player
};

let bullets = []; 
let enemies = [];
let rotorFrame = 0; 

// --- CONTROLES ---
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

canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;    
    const scaleY = canvas.height / rect.height;  
    
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;
    
    player.aimAngle = Math.atan2(mouseY - (player.y + player.height/2), mouseX - (player.x + player.width/2));
});

canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;

    if (!gameStarted) {
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 && mouseY > canvas.height/2 + 50 && mouseY < canvas.height/2 + 100) gameStarted = true;
        return;
    }

    if (gameOver) {
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 && mouseY > canvas.height/2 + 20 && mouseY < canvas.height/2 + 70) restartLevel();
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 && mouseY > canvas.height/2 + 90 && mouseY < canvas.height/2 + 140) resetGame();
        return;
    }

    if (gameWon) {
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 && mouseY > canvas.height/2 + 60 && mouseY < canvas.height/2 + 110) resetGame();
        return;
    }

    if (levelTransition) return;

    bullets.push({
        x: player.x + player.width/2, 
        y: player.y + player.height/2, 
        width: 8, height: 6, 
        vx: Math.cos(player.aimAngle) * 5, 
        vy: Math.sin(player.aimAngle) * 5,
        color: '#f1c40f', dead: false, isEnemyBullet: false 
    });
});

function restartLevel() {
    score = scoreAtLevelStart; player.health = player.maxHealth; gameOver = false;
    bullets.length = 0; enemies.length = 0; 
    turrets = spawnTurrets(); 
    let safeSpawn = getRandomSafePosition(60, 35);
    player.x = safeSpawn.x; player.y = safeSpawn.y; player.vx = 0; player.vy = 0;
    update();
}

function resetGame() {
    level = 1; scoreTarget = 100; scoreAtLevelStart = 0; score = 0; player.health = player.maxHealth; 
    gameOver = false; gameWon = false; gameStarted = true; 
    bullets.length = 0; enemies.length = 0; 
    turrets = spawnTurrets();
    let safeSpawn = getRandomSafePosition(60, 35);
    player.x = safeSpawn.x; player.y = safeSpawn.y; player.vx = 0; player.vy = 0;
    update();
}

setInterval(() => {
    if (!gameStarted) return;
    let maxEnemies = 2 + Math.floor(level / 2); 
    if (gameOver || gameWon || levelTransition || enemies.length >= maxEnemies) return; 
    
    let spawn = getRandomSafePosition(60, 35);
    let speedScale = 1 + (level * 0.05); 
    
    enemies.push({
        x: spawn.x, y: spawn.y, width: 60, height: 35, 
        vx: 0, vy: 0, speed: 0.06 * speedScale, color: '#f1c40f', 
        dead: false, state: 'patrol', patrolDir: Math.random() < 0.5 ? 1 : -1, 
        shootCooldown: 0, img: assets.enemy
    });
}, 3000); 

function drawHeliSide(obj, isFacingRight) {
    ctx.save();
    ctx.translate(obj.x + obj.width/2, obj.y + obj.height/2);

    if (obj.state === 'attack') {
        ctx.fillStyle = '#ff4757'; ctx.font = 'bold 24px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('!', 0, -25);
    }

    ctx.rotate(obj.vx * 0.05);
    if (isFacingRight) ctx.scale(-1, 1);

    if (obj.img && obj.img.complete && obj.img.naturalWidth > 0) {
        ctx.drawImage(obj.img, -obj.width/2, -obj.height/2, obj.width, obj.height);
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        let rotorWidth = (rotorFrame % 4 < 2) ? obj.width * 0.9 : obj.width * 0.3; 
        ctx.fillRect(-rotorWidth/2, -obj.height/2, rotorWidth, 3);
        
        ctx.fillStyle = (rotorFrame % 4 < 2) ? 'rgba(255, 255, 255, 0.9)' : 'transparent';
        ctx.beginPath();
        ctx.arc(-obj.width/2 + 5, -2, 5, 0, TWO_PI); 
        ctx.fill();

    } else {
        ctx.fillStyle = obj.color; ctx.beginPath(); ctx.ellipse(5, 0, 25, 15, 0, 0, TWO_PI); ctx.fill();
        ctx.fillRect(-30, -3, 20, 6);
        ctx.fillStyle = (rotorFrame % 2 === 0) ? '#fff' : '#555'; ctx.beginPath(); ctx.arc(-30, 0, 8, 0, TWO_PI); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; ctx.fillRect(-20, -18, (rotorFrame % 3 === 0) ? 40 : 10, 3);
    }
    ctx.restore();
}

function drawHUD() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'; ctx.fillRect(0, 0, canvas.width, 40);
    ctx.strokeStyle = '#d35400'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(canvas.width, 40); ctx.stroke();
    
    ctx.fillStyle = '#f1c40f'; ctx.font = '28px "VT323", monospace'; ctx.textAlign = 'left'; ctx.fillText(`PUNTOS: ${score}`, 20, 30);
    ctx.fillStyle = '#ecf0f1'; ctx.textAlign = 'center'; ctx.fillText(`NIVEL ${level} / ${MAX_LEVEL}`, canvas.width / 2, 30);
    ctx.textAlign = 'right'; ctx.fillText('VIDA:', canvas.width - 170, 30);
    
    let barWidth = 140; let barX = canvas.width - 160;
    ctx.fillStyle = '#c0392b'; ctx.fillRect(barX, 10, barWidth, 20);
    let hpPerc = Math.max(0, player.health / player.maxHealth);
    ctx.fillStyle = '#2ecc71'; ctx.fillRect(barX, 10, barWidth * hpPerc, 20);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(barX, 10, barWidth, 20);
}

// 🔥 FUNCIÓN REUTILIZABLE PARA DIBUJAR ROCAS CON TEXTURA 🔥
function renderRocks() {
    // Intentamos crear el patrón si la imagen ya cargó y aún no tenemos el patrón
    if (!rockPattern && assets.rockTexture.complete && assets.rockTexture.naturalWidth > 0) {
        rockPattern = ctx.createPattern(assets.rockTexture, 'repeat');
    }

    for (let i = 0; i < rocks.length; i++) { 
        let r = rocks[i];
        
        ctx.save();
        // Si el patrón existe, lo usamos. Si no, usamos el color plano de respaldo
        if (rockPattern) {
            ctx.fillStyle = rockPattern;
        } else {
            ctx.fillStyle = r.color;
        }
        
        // Translación importante para que el patrón fluya naturalmente con las coordenadas
        ctx.translate(r.x, r.y);
        ctx.fillRect(0, 0, r.width, r.height); 
        ctx.restore();
        
        // Sombras para darle volumen 3D a la roca (las mantenemos)
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(r.x, r.y + r.height - 5, r.width, 5); // Sombra inferior
        ctx.fillRect(r.x + r.width - 5, r.y, 5, r.height); // Sombra lateral derecha
    }
}

function drawStartScreen() {
    ctx.fillStyle = '#0b1320'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Usamos la nueva función para renderizar las rocas en el menú
    renderRocks();
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f1c40f'; ctx.font = '80px "VT323", monospace'; ctx.textAlign = 'center';
    ctx.fillText('COMBATE EN CAVERNAS', canvas.width/2, canvas.height/2 - 60);
    
    ctx.fillStyle = '#ecf0f1'; ctx.font = '32px "VT323", monospace';
    ctx.fillText('Teclas WASD: Moverse | Ratón: Disparar', canvas.width/2, canvas.height/2);
    
    ctx.fillStyle = '#2ecc71'; ctx.fillRect(canvas.width/2 - 140, canvas.height/2 + 70, 280, 50);
    ctx.fillStyle = '#fff'; ctx.font = '36px "VT323", monospace'; ctx.fillText('INICIAR JUEGO', canvas.width/2, canvas.height/2 + 106);
}

function update() {
    if (!gameStarted) { drawStartScreen(); requestAnimationFrame(update); return; }
    
    if (gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#e74c3c'; ctx.font = '80px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('HELICÓPTERO DESTRUIDO', canvas.width/2, canvas.height/2 - 40);
        ctx.fillStyle = '#f39c12'; ctx.fillRect(canvas.width/2-140, canvas.height/2+20, 280, 50);
        ctx.fillStyle = '#fff'; ctx.font = '32px "VT323", monospace'; ctx.fillText('REINTENTAR NIVEL', canvas.width/2, canvas.height/2+55); 
        ctx.fillStyle = '#c0392b'; ctx.fillRect(canvas.width/2-140, canvas.height/2+90, 280, 50); 
        ctx.fillStyle = '#fff'; ctx.fillText('REINICIAR DESDE CERO', canvas.width/2, canvas.height/2+125);
        return;
    }
    
    if (gameWon) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#2ecc71'; ctx.font = '80px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('¡MISIÓN CUMPLIDA!', canvas.width/2, canvas.height/2 - 40);
        ctx.fillStyle = '#27ae60'; ctx.fillRect(canvas.width/2-140, canvas.height/2+60, 280, 50);
        ctx.fillStyle = '#fff'; ctx.font = '32px "VT323", monospace'; ctx.fillText('VOLVER A JUGAR', canvas.width/2, canvas.height/2+95);
        return;
    }
    
    if (score >= scoreTarget && !levelTransition && !gameWon) {
        if (level < MAX_LEVEL) { 
            levelTransition = true; transitionTimer = 300; bullets.length = 0; enemies.length = 0; keys.w = keys.a = keys.s = keys.d = false; player.vx = 0; player.vy = 0; 
        } else { 
            gameWon = true; 
        }
    }
    
    if (levelTransition) {
        ctx.fillStyle = '#0b1320'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#2ecc71'; ctx.font = '70px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('¡NIVEL SUPERADO!', canvas.width/2, canvas.height/2 - 30);
        ctx.fillStyle = '#f1c40f'; ctx.font = '34px "VT323", monospace'; ctx.fillText(`Preparando Nivel ${level + 1}...`, canvas.width/2, canvas.height/2 + 30);
        
        let progress = 1 - (transitionTimer / 300); ctx.fillStyle = '#555'; ctx.fillRect(canvas.width/2 - 150, canvas.height/2 + 70, 300, 15);
        ctx.fillStyle = '#3498db'; ctx.fillRect(canvas.width/2 - 150, canvas.height/2 + 70, 300 * progress, 15);
        transitionTimer--;
        
        if (transitionTimer <= 0) { 
            levelTransition = false; 
            level++; 
            scoreTarget += level * 100; 
            scoreAtLevelStart = score; 
            player.health = player.maxHealth; 
            
            turrets = spawnTurrets(); 
            
            let spawn = getRandomSafePosition(60, 35); player.x = spawn.x; player.y = spawn.y; 
        }
        requestAnimationFrame(update); return; 
    }

    requestAnimationFrame(update); ctx.fillStyle = '#0b1320'; ctx.fillRect(0, 0, canvas.width, canvas.height); rotorFrame++;
    player.vy += GRAVITY; if (keys.w) player.vy += player.thrust; if (keys.s) player.vy += player.speed; if (keys.a) player.vx -= player.speed; if (keys.d) player.vx += player.speed;
    player.vx *= FRICTION; player.vy *= FRICTION;
    let nX = player.x + player.vx; let nY = player.y + player.vy;
    let hX = false, hY = false;
    
    for (let i = 0; i < rocks.length; i++) {
        let r = rocks[i];
        if (checkCollision({x: nX, y: player.y, width: player.width, height: player.height}, r)) hX = true;
        if (checkCollision({x: player.x, y: nY, width: player.width, height: player.height}, r)) hY = true;
    }
    
    if (hX) player.vx = 0; else player.x = nX;
    if (hY) { if (Math.abs(player.vy) > 2) player.health -= 10; player.vy = 0; if (player.health <= 0) gameOver = true; } else player.y = nY;

    // ACTUALIZAR ENEMIGOS
    for (let i = 0; i < enemies.length; i++) { 
        let e = enemies[i];
        if (e.dead) continue; 
        
        let dx = player.x - e.x;
        let dy = player.y - e.y;
        let distSq = dx*dx + dy*dy;
        
        if (distSq < 90000) e.state = 'attack'; 
        else if (distSq > 250000) e.state = 'patrol'; 
        
        e.vy += GRAVITY; 
        if (e.state === 'patrol') { e.vx += e.patrolDir * (e.speed * 0.6); e.vy -= GRAVITY * 0.9; }
        else { 
            if (e.y > player.y - 20) e.vy += player.thrust * 0.8; 
            if (e.x < player.x) e.vx += e.speed * 0.5; 
            if (e.x > player.x) e.vx -= e.speed * 0.5;
            
            e.shootCooldown--; 
            if (e.shootCooldown <= 0) { 
                let a = Math.atan2(dy, dx);
                let bulletSpeed = 2.5 + (level * 0.2); 
                bullets.push({ x: e.x+30, y: e.y+15, width: 8, height: 6, vx: Math.cos(a)*bulletSpeed, vy: Math.sin(a)*bulletSpeed, color: '#e74c3c', dead: false, isEnemyBullet: true });
                e.shootCooldown = Math.max(60, 160 - (level*6)); 
            } 
        }
        e.vx *= FRICTION; e.vy *= FRICTION; 
        let enX = e.x + e.vx, enY = e.y + e.vy;
        let ehX = false, ehY = false;
        for (let j = 0; j < rocks.length; j++) { 
            if (checkCollision({x: enX, y: e.y, width: e.width, height: e.height}, rocks[j])) ehX = true;
            if (checkCollision({x: e.x, y: enY, width: e.width, height: e.height}, rocks[j])) ehY = true; 
        }
        if (ehX) { e.vx *= -0.5; e.patrolDir *= -1; } else e.x = enX; 
        if (ehY) e.vy = 0; else e.y = enY; 
    }

    // ACTUALIZAR TORRETAS
    for (let i = 0; i < turrets.length; i++) { 
        let t = turrets[i];
        if (t.dead) continue; 
        
        let tCX = t.x + t.width/2, tCY = t.y + t.height/2;
        let dx = (player.x + player.width/2) - tCX;
        let dy = (player.y + player.height/2) - tCY;
        let distSq = dx*dx + dy*dy;
        
        if (distSq < t.rangeSq) { 
            t.color = '#c0392b'; 
            t.aimAngle = Math.atan2(dy, dx); 
            t.cooldown--;
            if (t.cooldown <= 0) { 
                let bulletSpeed = 2.5 + (level * 0.15); 
                bullets.push({ x: tCX, y: tCY, width: 8, height: 8, vx: Math.cos(t.aimAngle)*bulletSpeed, vy: Math.sin(t.aimAngle)*bulletSpeed, color: '#e84118', dead: false, isEnemyBullet: true });
                t.cooldown = Math.max(80, 180 - (level*5)); 
            } 
        } else { 
            t.color = '#555'; 
            t.aimAngle += 0.02; 
        }
        
        if (assets.turretBase.complete && assets.turretBase.naturalWidth > 0) ctx.drawImage(assets.turretBase, t.x, t.y, t.width, t.height);
        else { ctx.fillStyle = t.color; ctx.fillRect(t.x, t.y, t.width, t.height); }
        ctx.save(); ctx.translate(tCX, tCY); ctx.rotate(t.aimAngle);
        if (assets.turretGun.complete && assets.turretGun.naturalWidth > 0) ctx.drawImage(assets.turretGun, -5, -8, 35, 16); 
        else { ctx.fillStyle = '#7f8c8d'; ctx.fillRect(0, -8, 30, 16); } ctx.restore(); 
    }

    // ACTUALIZAR BALAS
    for (let i = 0; i < bullets.length; i++) { 
        let b = bullets[i];
        if (b.dead) continue;
        
        b.x += b.vx; b.y += b.vy; 
        
        ctx.save();
        ctx.shadowBlur = 12; 
        ctx.shadowColor = b.color; 
        ctx.fillStyle = '#ffb743'; 
        
        if (!b.isEnemyBullet) {
            ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.fillRect(-6, -2, 12, 4);
        } else {
            ctx.beginPath(); let radius = (b.color === '#e84118') ? 5 : 3.5; ctx.arc(b.x, b.y, radius, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        
        for (let j = 0; j < rocks.length; j++) if (checkCollision(b, rocks[j])) b.dead = true;
        
        if (b.isEnemyBullet) { 
            if (checkCollision(b, player)) { b.dead = true; player.health -= 15; if (player.health <= 0) gameOver = true; } 
        } else { 
            for (let j = 0; j < enemies.length; j++) if (!enemies[j].dead && checkCollision(b, enemies[j])) { b.dead = true; enemies[j].dead = true; score += 20; }
            for (let j = 0; j < turrets.length; j++) if (!turrets[j].dead && checkCollision(b, turrets[j])) { b.dead = true; turrets[j].health -= 10; if (turrets[j].health <= 0) { turrets[j].dead = true; score += 50; } } 
        }
        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) b.dead = true; 
    }

    // 🔥 USAMOS LA NUEVA FUNCIÓN PARA RENDERIZAR LAS ROCAS 🔥
    renderRocks();
    
    // RENDERIZAR ENEMIGOS Y JUGADOR
    for (let i = 0; i < enemies.length; i++) if (!enemies[i].dead) drawHeliSide(enemies[i], enemies[i].vx >= 0);
    drawHeliSide(player, Math.abs(player.aimAngle) < Math.PI / 2);
    drawHUD(); 
    
    for (let i = bullets.length - 1; i >= 0; i--) if (bullets[i].dead) bullets.splice(i, 1);
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
    for (let i = turrets.length - 1; i >= 0; i--) if (turrets[i].dead) turrets.splice(i, 1);
}

update();