const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- CARGA DE IMÁGENES (SPRITES Y FONDO) ---
const assets = {
    player: new Image(),
    enemy: new Image(),
    turretBase: new Image(),
    turretGun: new Image(),
    rockTexture: new Image(),
    background: new Image(),
    explosion: new Image()
};

assets.player.src = './assets/img/player.png';
assets.enemy.src = './assets/img/enemy.png';
assets.turretBase.src = './assets/img/turret_base.png';
assets.turretGun.src = './assets/img/turret_gun.png';
assets.rockTexture.src = './assets/img/rock_texture.png';
assets.background.src = './assets/img/background.png';
assets.explosion.src = './assets/img/explosion.png';

let rockPattern = null;

// --- CARGA DE SONIDOS (AUDIO) ---
const sfx = {
    shoot: new Audio('./assets/audio/disparot.wav'),
    enemyShoot: new Audio('./assets/audio/disparot.wav'),
    explosion: new Audio('./assets/audio/explosion.wav'),
    hit: new Audio('./assets/audio/hit.mp3'),
    levelUp: new Audio('./assets/audio/nivel.mp3'),
    bgm: new Audio('./assets/audio/bgm.mp3'),
    gameOver: new Audio('./assets/audio/gameover.wav')
};

sfx.bgm.loop = true;
sfx.bgm.volume = 0.3;

function playSound(audioNode, volume = 1.0) {
    let soundClone = audioNode.cloneNode();
    soundClone.volume = volume;
    soundClone.play().catch(e => console.log("Esperando interacción"));
}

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
// 🔥 NUEVO: Carga el récord de la memoria del navegador
let highScore = localStorage.getItem('cavernaHighScore') || 0;

// --- FÍSICAS Y CONSTANTES ---
const TWO_PI = Math.PI * 2;
const GRAVITY = 0.12;
const FRICTION = 0.96;

// --- MAPA ESTÁTICO ---
const rocks = [
    { x: 0, y: 0, width: 900, height: 40, color: '#8B4513' },
    { x: 0, y: 570, width: 900, height: 30, color: '#8B4513' },
    { x: -20, y: 0, width: 30, height: 600, color: '#8B4513' },
    { x: 890, y: 0, width: 30, height: 600, color: '#8B4513' },
    { x: 150, y: 40, width: 80, height: 100, color: '#A0522D' },
    { x: 420, y: 40, width: 140, height: 80, color: '#A0522D' },
    { x: 750, y: 40, width: 70, height: 130, color: '#A0522D' },
    { x: 200, y: 450, width: 120, height: 120, color: '#A0522D' },
    { x: 650, y: 420, width: 100, height: 150, color: '#A0522D' },
    { x: 100, y: 260, width: 140, height: 40, color: '#A0522D' },
    { x: 380, y: 300, width: 180, height: 50, color: '#A0522D' },
    { x: 680, y: 240, width: 130, height: 40, color: '#A0522D' }
];

// --- FUNCIONES DE APOYO ---
function spawnTurrets() {
    let newTurrets = [];
    let maxTurrets = 2 + Math.floor(level / 2);
    let availableIslands = [];
    for (let i = 4; i < rocks.length; i++) if (rocks[i].y > 40) availableIslands.push(rocks[i]);
    availableIslands.sort(() => Math.random() - 0.5);
    let numTurrets = Math.min(maxTurrets, availableIslands.length);
    for (let i = 0; i < numTurrets; i++) {
        let island = availableIslands[i];
        let tw = 50, th = 30;
        let tx = island.x + (island.width / 2) - (tw / 2);
        let ty = island.y - th + 5;
        newTurrets.push({ x: tx, y: ty, width: tw, height: th, color: '#555', health: 30 + (level * 10), cooldown: 0, dead: false, rangeSq: 62500, aimAngle: 0 });
    }
    return newTurrets;
}
let turrets = spawnTurrets();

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

// --- JUGADOR Y ARRAYS ---
const startPos = getRandomSafePosition(60, 35);
const player = {
    x: startPos.x, y: startPos.y, width: 60, height: 35, vx: 0, vy: 0,
    thrust: -0.28, speed: 0.18, health: 100, maxHealth: 100, color: '#3498db', aimAngle: 0, img: assets.player
};

let bullets = [];
let enemies = [];
let explosions = [];
let rotorFrame = 0;
const keys = { w: false, a: false, s: false, d: false };

// --- EVENTOS DE TECLADO (PC) ---
window.addEventListener('keydown', e => { if (e.key.toLowerCase() in keys) keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', e => { if (e.key.toLowerCase() in keys) keys[e.key.toLowerCase()] = false; });

// --- 🔥 EVENTOS DE BOTONES MÓVILES (D-PAD) 🔥 ---
const bindVirtualButton = (btnId, keyName) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;

    btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[keyName] = true; btn.classList.add('active'); }, { passive: false });
    btn.addEventListener('touchend', (e) => { e.preventDefault(); keys[keyName] = false; btn.classList.remove('active'); }, { passive: false });
    btn.addEventListener('touchcancel', (e) => { e.preventDefault(); keys[keyName] = false; btn.classList.remove('active'); }, { passive: false });
};
bindVirtualButton('btn-w', 'w');
bindVirtualButton('btn-a', 'a');
bindVirtualButton('btn-s', 's');
bindVirtualButton('btn-d', 'd');

// --- 🔥 SISTEMA HÍBRIDO (RATÓN Y PANTALLA TÁCTIL) 🔥 ---
function getEventPos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    // Si es táctil, toma el primer dedo. Si es ratón, usa las coordenadas normales.
    let clientX = e.clientX;
    let clientY = e.clientY;
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    }

    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

function handlePointerMove(e) {
    if (e.type === 'touchmove') e.preventDefault(); // Evita hacer scroll al apuntar
    const pos = getEventPos(e);
    player.aimAngle = Math.atan2(pos.y - (player.y + player.height / 2), pos.x - (player.x + player.width / 2));
}

function handlePointerDown(e) {
    if (e.type === 'touchstart') e.preventDefault();
    const pos = getEventPos(e);

    if (!gameStarted) {
        if (pos.x > canvas.width / 2 - 140 && pos.x < canvas.width / 2 + 140 && pos.y > canvas.height / 2 + 50 && pos.y < canvas.height / 2 + 100) {
            gameStarted = true;
            sfx.bgm.play().catch(err => { });
        }
        return;
    }

    if (gameOver) {
        if (pos.x > canvas.width / 2 - 140 && pos.x < canvas.width / 2 + 140 && pos.y > canvas.height / 2 + 20 && pos.y < canvas.height / 2 + 70) restartLevel();
        if (pos.x > canvas.width / 2 - 140 && pos.x < canvas.width / 2 + 140 && pos.y > canvas.height / 2 + 90 && pos.y < canvas.height / 2 + 140) resetGame();
        return;
    }
    if (gameWon) { if (pos.x > canvas.width / 2 - 140 && pos.x < canvas.width / 2 + 140 && pos.y > canvas.height / 2 + 60 && pos.y < canvas.height / 2 + 110) resetGame(); return; }
    if (levelTransition) return;

    // Actualiza el ángulo por si tocaste de golpe en otro lado y dispara
    player.aimAngle = Math.atan2(pos.y - (player.y + player.height / 2), pos.x - (player.x + player.width / 2));
    bullets.push({ x: player.x + player.width / 2, y: player.y + player.height / 2, width: 8, height: 6, vx: Math.cos(player.aimAngle) * 10, vy: Math.sin(player.aimAngle) * 10, color: '#f1c40f', dead: false, isEnemyBullet: false });
    playSound(sfx.shoot, 0.4);
}

// Asignar eventos híbridos
canvas.addEventListener('mousemove', handlePointerMove);
canvas.addEventListener('touchmove', handlePointerMove, { passive: false });

canvas.addEventListener('mousedown', handlePointerDown);
canvas.addEventListener('touchstart', handlePointerDown, { passive: false });


// --- LÓGICA DE REINICIO ---
function restartLevel() {
    score = scoreAtLevelStart; player.health = player.maxHealth; gameOver = false;
    bullets.length = 0; enemies.length = 0; explosions.length = 0; turrets = spawnTurrets();
    let spawn = getRandomSafePosition(60, 35); player.x = spawn.x; player.y = spawn.y; player.vx = 0; player.vy = 0;
    sfx.bgm.play().catch(e => { });
}

function resetGame() {
    level = 1; scoreTarget = 100; scoreAtLevelStart = 0; score = 0; player.health = player.maxHealth;
    gameOver = false; gameWon = false; gameStarted = true; bullets.length = 0; enemies.length = 0; explosions.length = 0; turrets = spawnTurrets();
    let spawn = getRandomSafePosition(60, 35); player.x = spawn.x; player.y = spawn.y; player.vx = 0; player.vy = 0;
    sfx.bgm.currentTime = 0; sfx.bgm.play().catch(e => { });
}

setInterval(() => {
    if (!gameStarted || gameOver || gameWon || levelTransition || enemies.length >= (2 + Math.floor(level / 2))) return;
    let spawn = getRandomSafePosition(60, 35);
    enemies.push({ x: spawn.x, y: spawn.y, width: 60, height: 35, vx: 0, vy: 0, speed: 0.15 * (1 + level * 0.08), color: '#f1c40f', dead: false, state: 'patrol', patrolDir: Math.random() < 0.5 ? 1 : -1, shootCooldown: 0, img: assets.enemy });
}, 2000);

function drawHeliSide(obj, isFacingRight) {
    ctx.save();
    ctx.translate(obj.x + obj.width / 2, obj.y + obj.height / 2);
    if (obj.state === 'attack') { ctx.fillStyle = '#ff4757'; ctx.font = 'bold 24px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('!', 0, -25); }
    ctx.rotate(obj.vx * 0.05);
    if (isFacingRight) ctx.scale(-1, 1);
    if (obj.img && obj.img.complete && obj.img.naturalWidth > 0) {
        ctx.drawImage(obj.img, -obj.width / 2, -obj.height / 2, obj.width, obj.height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        let rotorWidth = (rotorFrame % 4 < 2) ? obj.width * 0.9 : obj.width * 0.3;
        ctx.fillRect(-rotorWidth / 2, -obj.height / 2, rotorWidth, 3);
        ctx.fillStyle = (rotorFrame % 4 < 2) ? 'rgba(255, 255, 255, 0.9)' : 'transparent';
        ctx.beginPath(); ctx.arc(-obj.width / 2 + 5, -2, 5, 0, TWO_PI); ctx.fill();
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

    // Actualizar Récord
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('cavernaHighScore', highScore); 
    }

    // Separamos Puntos y Récord en diferentes posiciones X
    ctx.fillStyle = '#f1c40f'; 
    ctx.font = '28px "VT323", monospace'; 
    ctx.textAlign = 'left';
    
    // Dibujamos PUNTOS pegado a la izquierda
    ctx.fillText(`PUNTOS: ${score} / ${scoreTarget}`, 20, 30);
    
    // Dibujamos el RÉCORD un poco más a la derecha (en el píxel 240) para que no choque
    ctx.fillText(`RÉCORD: ${highScore}`, 240, 30);

    // Nivel centrado
    ctx.fillStyle = '#ecf0f1'; 
    ctx.textAlign = 'center'; 
    ctx.fillText(`NIVEL ${level} / ${MAX_LEVEL}`, canvas.width / 2 + 20, 30); // Lo moví un poquitito a la derecha para que quede perfecto
    
    // Vida a la derecha
    ctx.textAlign = 'right'; 
    ctx.fillText('VIDA:', canvas.width - 170, 30);

    // Barra de salud
    let barWidth = 140, barX = canvas.width - 160;
    ctx.fillStyle = '#c0392b'; ctx.fillRect(barX, 10, barWidth, 20);
    let hpPerc = Math.max(0, player.health / player.maxHealth);
    ctx.fillStyle = '#2ecc71'; ctx.fillRect(barX, 10, barWidth * hpPerc, 20);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(barX, 10, barWidth, 20);
}

function renderRocks() {
    if (!rockPattern && assets.rockTexture.complete && assets.rockTexture.naturalWidth > 0) rockPattern = ctx.createPattern(assets.rockTexture, 'repeat');
    for (let i = 0; i < rocks.length; i++) {
        let r = rocks[i];
        ctx.save();
        if (rockPattern) {
            const matrix = new DOMMatrix();
            const escala = 0.3;
            matrix.translateSelf(r.x, r.y);
            matrix.scaleSelf(escala, escala);
            rockPattern.setTransform(matrix);
            ctx.fillStyle = rockPattern;
            ctx.fillRect(r.x, r.y, r.width, r.height);
        } else {
            ctx.fillStyle = r.color; ctx.fillRect(r.x, r.y, r.width, r.height);
        }
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(r.x, r.y + r.height - 5, r.width, 5); ctx.fillRect(r.x + r.width - 5, r.y, 5, r.height);
    }
}

function drawStartScreen() {
    if (assets.background.complete && assets.background.naturalWidth > 0) ctx.drawImage(assets.background, 0, 0, canvas.width, canvas.height);
    else { ctx.fillStyle = '#0b1320'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    renderRocks();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f1c40f'; ctx.font = '80px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('COMBATE EN LAS CAVERNAS', canvas.width / 2, canvas.height / 2 - 60);
    ctx.fillStyle = '#ecf0f1'; ctx.font = '32px "VT323", monospace'; ctx.fillText('Teclas W A S D: Moverse | Ratón: Disparar', canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = '#2ecc71'; ctx.fillRect(canvas.width / 2 - 140, canvas.height / 2 + 70, 280, 50);
    ctx.fillStyle = '#fff'; ctx.font = '36px "VT323", monospace'; ctx.fillText('INICIAR JUEGO', canvas.width / 2, canvas.height / 2 + 106);
}

// --- BUCLE PRINCIPAL ---
function update() {
    requestAnimationFrame(update);

    if (!gameStarted) { drawStartScreen(); return; }

    if (levelTransition) {
        ctx.fillStyle = '#0b1320'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#2ecc71'; ctx.font = '70px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('¡NIVEL SUPERADO!', canvas.width / 2, canvas.height / 2 - 30);
        ctx.fillStyle = '#f1c40f'; ctx.font = '34px "VT323", monospace'; ctx.fillText(`Preparando Nivel ${level + 1}...`, canvas.width / 2, canvas.height / 2 + 30);
        let progress = 1 - (transitionTimer / 300); ctx.fillStyle = '#555'; ctx.fillRect(canvas.width / 2 - 150, canvas.height / 2 + 70, 300, 15);
        ctx.fillStyle = '#3498db'; ctx.fillRect(canvas.width / 2 - 150, canvas.height / 2 + 70, 300 * progress, 15);
        transitionTimer--;
        if (transitionTimer <= 0) { levelTransition = false; level++; scoreTarget += level * 100; scoreAtLevelStart = score; player.health = player.maxHealth; turrets = spawnTurrets(); let spawn = getRandomSafePosition(60, 35); player.x = spawn.x; player.y = spawn.y; }
        return;
    }

    if (assets.background.complete && assets.background.naturalWidth > 0) ctx.drawImage(assets.background, 0, 0, canvas.width, canvas.height);
    else { ctx.fillStyle = '#0b1320'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    renderRocks();

    if (!gameOver && !gameWon) {
        if (score >= scoreTarget) {
            if (level < MAX_LEVEL) { levelTransition = true; transitionTimer = 300; bullets.length = 0; enemies.length = 0; keys.w = keys.a = keys.s = keys.d = false; player.vx = 0; player.vy = 0; playSound(sfx.levelUp, 0.6); }
            else { gameWon = true; }
        }

        rotorFrame++;
        player.vy += GRAVITY; if (keys.w) player.vy += player.thrust; if (keys.s) player.vy += player.speed; if (keys.a) player.vx -= player.speed; if (keys.d) player.vx += player.speed;
        player.vx *= FRICTION; player.vy *= FRICTION;
        let nX = player.x + player.vx, nY = player.y + player.vy;
        let hX = false, hY = false;
        for (let i = 0; i < rocks.length; i++) {
            if (checkCollision({ x: nX, y: player.y, width: player.width, height: player.height }, rocks[i])) hX = true;
            if (checkCollision({ x: player.x, y: nY, width: player.width, height: player.height }, rocks[i])) hY = true;
        }
        if (hX) player.vx = 0; else player.x = nX;
        if (hY) {
            if (Math.abs(player.vy) > 2) {
                player.health -= 10; playSound(sfx.hit, 0.5);
                if (player.health <= 0 && !gameOver) {
                    gameOver = true; sfx.bgm.pause(); playSound(sfx.gameOver, 0.8);
                    explosions.push({ x: player.x + player.width / 2, y: player.y + player.height / 2, size: 140, timer: 60 });
                }
            }
            player.vy = 0;
        } else player.y = nY;

        for (let i = 0; i < enemies.length; i++) {
            let e = enemies[i]; if (e.dead) continue;
            let dx = player.x - e.x, dy = player.y - e.y, distSq = dx * dx + dy * dy;
            if (distSq < 90000) e.state = 'attack'; else if (distSq > 250000) e.state = 'patrol';
            e.vy += GRAVITY;
            if (e.state === 'patrol') { e.vx += e.patrolDir * (e.speed * 0.6); e.vy -= GRAVITY * 0.9; }
            else {
                if (e.y > player.y - 20) e.vy += player.thrust * 0.8; if (e.x < player.x) e.vx += e.speed * 0.5; if (e.x > player.x) e.vx -= e.speed * 0.5;
                e.shootCooldown--; if (e.shootCooldown <= 0) {
                    let a = Math.atan2(dy, dx), bSpd = 5 + (level * 0.4);
                    bullets.push({ x: e.x + 30, y: e.y + 15, width: 8, height: 6, vx: Math.cos(a) * bSpd, vy: Math.sin(a) * bSpd, color: '#e74c3c', dead: false, isEnemyBullet: true });
                    playSound(sfx.enemyShoot, 0.2);
                    e.shootCooldown = Math.max(40, 120 - (level * 6));
                }
            }
            e.vx *= FRICTION; e.vy *= FRICTION; let enX = e.x + e.vx, enY = e.y + e.vy;
            let ehX = false, ehY = false;
            for (let j = 0; j < rocks.length; j++) { if (checkCollision({ x: enX, y: e.y, width: e.width, height: e.height }, rocks[j])) ehX = true; if (checkCollision({ x: e.x, y: enY, width: e.width, height: e.height }, rocks[j])) ehY = true; }
            if (ehX) { e.vx *= -0.5; e.patrolDir *= -1; } else e.x = enX; if (ehY) e.vy = 0; else e.y = enY;
        }

        for (let i = 0; i < turrets.length; i++) {
            let t = turrets[i]; if (t.dead) continue;
            let tCX = t.x + t.width / 2, tCY = t.y + t.height / 2, dx = (player.x + player.width / 2) - tCX, dy = (player.y + player.height / 2) - tCY, dSq = dx * dx + dy * dy;
            if (dSq < t.rangeSq) {
                t.color = '#c0392b'; t.aimAngle = Math.atan2(dy, dx); t.cooldown--;
                if (t.cooldown <= 0) {
                    let bSpd = 5 + (level * 0.3);
                    bullets.push({ x: tCX, y: tCY, width: 8, height: 8, vx: Math.cos(t.aimAngle) * bSpd, vy: Math.sin(t.aimAngle) * bSpd, color: '#e84118', dead: false, isEnemyBullet: true });
                    playSound(sfx.enemyShoot, 0.2);
                    t.cooldown = Math.max(60, 150 - (level * 5));
                }
            } else { t.color = '#555'; t.aimAngle += 0.02; }
        }

        for (let i = 0; i < bullets.length; i++) {
            let b = bullets[i]; if (b.dead) continue;
            b.x += b.vx; b.y += b.vy;

            for (let j = 0; j < rocks.length; j++) if (checkCollision(b, rocks[j])) b.dead = true;

            if (b.isEnemyBullet) {
                if (checkCollision(b, player)) {
                    b.dead = true; player.health -= 15; playSound(sfx.hit, 0.6);
                    if (player.health <= 0 && !gameOver) {
                        gameOver = true; sfx.bgm.pause(); playSound(sfx.gameOver, 0.8);
                        explosions.push({ x: player.x + player.width / 2, y: player.y + player.height / 2, size: 140, timer: 60 });
                    }
                }
            } else {
                for (let j = 0; j < enemies.length; j++) {
                    if (!enemies[j].dead && checkCollision(b, enemies[j])) {
                        b.dead = true; enemies[j].dead = true; score += 20; playSound(sfx.explosion, 0.4);
                        explosions.push({ x: enemies[j].x + enemies[j].width / 2, y: enemies[j].y + enemies[j].height / 2, size: 80, timer: 30 });
                    }
                }
                for (let j = 0; j < turrets.length; j++) {
                    if (!turrets[j].dead && checkCollision(b, turrets[j])) {
                        b.dead = true; turrets[j].health -= 10; playSound(sfx.hit, 0.3);
                        if (turrets[j].health <= 0) {
                            turrets[j].dead = true; score += 50; playSound(sfx.explosion, 0.5);
                            explosions.push({ x: turrets[j].x + turrets[j].width / 2, y: turrets[j].y + turrets[j].height / 2, size: 90, timer: 30 });
                        }
                    }
                }
            }
            if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) b.dead = true;
        }
    }

    for (let i = 0; i < turrets.length; i++) {
        let t = turrets[i]; if (t.dead) continue;
        if (assets.turretBase.complete) ctx.drawImage(assets.turretBase, t.x, t.y, t.width, t.height);
        ctx.save(); ctx.translate(t.x + t.width / 2, t.y + t.height / 2); ctx.rotate(t.aimAngle);
        if (assets.turretGun.complete) ctx.drawImage(assets.turretGun, -5, -8, 35, 16); ctx.restore();
    }
    for (let i = 0; i < enemies.length; i++) if (!enemies[i].dead) drawHeliSide(enemies[i], enemies[i].vx >= 0);

    if (!gameOver) {
        drawHeliSide(player, Math.abs(player.aimAngle) < Math.PI / 2);
    }

    for (let i = 0; i < bullets.length; i++) {
        let b = bullets[i]; if (b.dead) continue;
        ctx.save(); ctx.shadowBlur = 12; ctx.shadowColor = b.color; ctx.fillStyle = '#ffb743';
        if (!b.isEnemyBullet) { ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.fillRect(-6, -2, 12, 4); }
        else { ctx.beginPath(); ctx.arc(b.x, b.y, (b.color === '#e84118' ? 5 : 3.5), 0, TWO_PI); ctx.fill(); }
        ctx.restore();
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
        let exp = explosions[i];
        ctx.save();
        ctx.globalAlpha = exp.timer / (exp.size === 140 ? 60 : 30);

        if (assets.explosion.complete && assets.explosion.naturalWidth > 0) {
            ctx.drawImage(assets.explosion, exp.x - exp.size / 2, exp.y - exp.size / 2, exp.size, exp.size);
        } else {
            ctx.fillStyle = '#e74c3c';
            ctx.beginPath(); ctx.arc(exp.x, exp.y, (exp.size / 2) * (1 - exp.timer / 40), 0, TWO_PI); ctx.fill();
        }
        ctx.restore();

        exp.timer -= (gameOver && exp.size === 140) ? 0.5 : 1;
        if (exp.timer <= 0) explosions.splice(i, 1);
    }

    if (!gameOver && !gameWon) {
        drawHUD();
        for (let i = bullets.length - 1; i >= 0; i--) if (bullets[i].dead) bullets.splice(i, 1);
        for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
        for (let i = turrets.length - 1; i >= 0; i--) if (turrets[i].dead) turrets.splice(i, 1);
    } else if (gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'; ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#e74c3c'; ctx.font = '80px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('HELICÓPTERO DESTRUIDO', canvas.width / 2, canvas.height / 2 - 40);
        ctx.fillStyle = '#f39c12'; ctx.fillRect(canvas.width / 2 - 140, canvas.height / 2 + 20, 280, 50);
        ctx.fillStyle = '#fff'; ctx.font = '32px "VT323", monospace'; ctx.fillText('REINTENTAR NIVEL', canvas.width / 2, canvas.height / 2 + 55);
        ctx.fillStyle = '#c0392b'; ctx.fillRect(canvas.width / 2 - 140, canvas.height / 2 + 90, 280, 50); ctx.fillStyle = '#fff'; ctx.fillText('REINICIAR DESDE CERO', canvas.width / 2, canvas.height / 2 + 125);
    } else if (gameWon) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#2ecc71'; ctx.font = '80px "VT323", monospace'; ctx.textAlign = 'center'; ctx.fillText('¡MISIÓN CUMPLIDA!', canvas.width / 2, canvas.height / 2 - 40);
        ctx.fillStyle = '#27ae60'; ctx.fillRect(canvas.width / 2 - 140, canvas.height / 2 + 60, 280, 50); ctx.fillStyle = '#fff'; ctx.font = '32px "VT323", monospace'; ctx.fillText('VOLVER A JUGAR', canvas.width / 2, canvas.height / 2 + 95);
    }
}

requestAnimationFrame(update);