const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- ESTADOS DEL JUEGO ---
let gameStarted = false; // ¡NUEVO! Controla si estamos en la pantalla de inicio
let score = 0;
let scoreAtLevelStart = 0; 
let gameOver = false;
let gameWon = false;

let level = 1;
const MAX_LEVEL = 10;
let scoreTarget = 100; 

let levelTransition = false;
let transitionTimer = 0; 

// --- 1. FÍSICAS GLOBALES DEL MUNDO ---
const GRAVITY = 0.08;  
const FRICTION = 0.96; 

// --- 2. EL MAPA (900x600) ---
const rocks = [
    { x: 0, y: 0, width: 900, height: 40, color: '#8B4513' },      
    { x: 0, y: 570, width: 900, height: 30, color: '#8B4513' },    
    { x: -20, y: 0, width: 30, height: 600, color: '#8B4513' },    
    { x: 890, y: 0, width: 30, height: 600, color: '#8B4513' },    
    
    { x: 250, y: 150, width: 100, height: 60, color: '#A0522D' },
    { x: 550, y: 120, width: 120, height: 50, color: '#A0522D' },
    { x: 350, y: 300, width: 200, height: 80, color: '#A0522D' },
    { x: 100, y: 400, width: 80, height: 100, color: '#A0522D' },
    { x: 700, y: 350, width: 90, height: 120, color: '#A0522D' },
    { x: 450, y: 480, width: 150, height: 70, color: '#A0522D' }
];

// --- 3. TORRETAS ANTIAÉREAS ---
function spawnTurrets() {
    return [
        { x: 280, y: 130, width: 40, height: 20, color: '#555', health: 30 + (level * 10), cooldown: 0, dead: false, range: 250, aimAngle: 0 },
        { x: 590, y: 100, width: 40, height: 20, color: '#555', health: 30 + (level * 10), cooldown: 0, dead: false, range: 250, aimAngle: 1 },
        { x: 430, y: 280, width: 40, height: 20, color: '#555', health: 30 + (level * 10), cooldown: 0, dead: false, range: 250, aimAngle: 2 },
        { x: 120, y: 380, width: 40, height: 20, color: '#555', health: 30 + (level * 10), cooldown: 0, dead: false, range: 250, aimAngle: 3 },
        { x: 500, y: 460, width: 40, height: 20, color: '#555', health: 30 + (level * 10), cooldown: 0, dead: false, range: 250, aimAngle: 4 } 
    ];
}
let turrets = spawnTurrets();

// --- 4. COLISIONES Y SPAWN ALEATORIO ---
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
        for (let r of rocks) if (checkCollision(testBox, r)) safe = false;
        for (let t of turrets) if (checkCollision(testBox, t)) safe = false;
    }
    return { x: tryX, y: tryY };
}

// --- 5. JUGADOR ---
const startPos = getRandomSafePosition(35, 20); 
const player = {
    x: startPos.x, y: startPos.y, 
    width: 35, height: 20, 
    vx: 0, vy: 0, 
    thrust: -0.20, 
    speed: 0.12,   
    health: 100,
    maxHealth: 100, 
    color: '#3498db', 
    aimAngle: 0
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
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    player.aimAngle = Math.atan2(mouseY - (player.y + player.height/2), mouseX - (player.x + player.width/2));
});

// --- LÓGICA DE CLIC ---
canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Si el juego NO ha empezado (Pantalla de Inicio)
    if (!gameStarted) {
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 &&
            mouseY > canvas.height/2 + 50 && mouseY < canvas.height/2 + 100) {
            gameStarted = true;
        }
        return;
    }

    if (gameOver) {
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 &&
            mouseY > canvas.height/2 + 20 && mouseY < canvas.height/2 + 70) {
            restartLevel();
        }
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 &&
            mouseY > canvas.height/2 + 90 && mouseY < canvas.height/2 + 140) {
            resetGame();
        }
        return;
    }

    if (gameWon) {
        if (mouseX > canvas.width/2 - 140 && mouseX < canvas.width/2 + 140 &&
            mouseY > canvas.height/2 + 60 && mouseY < canvas.height/2 + 110) {
            resetGame();
        }
        return;
    }

    if (levelTransition) return;

    // Disparo normal
    bullets.push({
        x: player.x + player.width/2, 
        y: player.y + player.height/2, 
        width: 6, height: 4,
        vx: Math.cos(player.aimAngle) * 8, 
        vy: Math.sin(player.aimAngle) * 8,
        color: '#f1c40f', dead: false, isEnemyBullet: false 
    });
});

// --- FUNCIONES DE REINICIO ---
function restartLevel() {
    score = scoreAtLevelStart; 
    player.health = player.maxHealth;
    gameOver = false;
    
    bullets = [];
    enemies = [];
    turrets = spawnTurrets(); 
    
    let safeSpawn = getRandomSafePosition(35, 20);
    player.x = safeSpawn.x;
    player.y = safeSpawn.y;
    player.vx = 0; player.vy = 0;
}

function resetGame() {
    level = 1;
    scoreTarget = 100;
    scoreAtLevelStart = 0;
    score = 0;
    player.health = player.maxHealth;
    gameOver = false;
    gameWon = false;
    gameStarted = true; // Asegurarse de que no vuelva a la pantalla de inicio
    
    bullets = [];
    enemies = [];
    turrets = spawnTurrets();
    
    let safeSpawn = getRandomSafePosition(35, 20);
    player.x = safeSpawn.x;
    player.y = safeSpawn.y;
    player.vx = 0; player.vy = 0;
}

// --- GENERADOR DE ENEMIGOS ---
setInterval(() => {
    // Si el juego no ha empezado, no generamos enemigos
    if (!gameStarted) return;

    let maxEnemies = 2 + Math.floor(level / 2); 
    if (gameOver || gameWon || levelTransition || enemies.length >= maxEnemies) return; 
    
    let spawn = getRandomSafePosition(35, 20);
    let speedScale = 1 + (level * 0.08); 

    enemies.push({
        x: spawn.x, y: spawn.y, width: 35, height: 20, 
        vx: 0, vy: 0,
        speed: 0.10 * speedScale, 
        color: '#f1c40f', 
        dead: false,
        state: 'patrol',
        patrolDir: Math.random() < 0.5 ? 1 : -1, 
        shootCooldown: 0
    });
}, 2500); 

// --- DIBUJO DEL HELICÓPTERO ---
function drawHeliSide(obj, isFacingRight) {
    ctx.save();
    ctx.translate(obj.x + obj.width/2, obj.y + obj.height/2);

    if (obj.state === 'attack') {
        ctx.fillStyle = '#ff4757';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('!', 0, -20);
    }

    ctx.rotate(obj.vx * 0.05);
    if (!isFacingRight) ctx.scale(-1, 1);

    ctx.fillStyle = obj.color;
    ctx.beginPath();
    ctx.ellipse(5, 0, 15, 10, 0, 0, Math.PI*2);
    ctx.fill();

    ctx.fillRect(-20, -2, 15, 4);
    
    ctx.fillStyle = (rotorFrame % 2 === 0) ? '#fff' : '#555';
    ctx.beginPath(); ctx.arc(-20, 0, 5, 0, Math.PI*2); ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(-15, -12, (rotorFrame % 3 === 0) ? 30 : 5, 2);

    ctx.fillStyle = '#2c3e50';
    ctx.beginPath();
    ctx.arc(10, -2, 5, 0, Math.PI*2);
    ctx.fill();

    ctx.restore();
}

// --- DIBUJO DEL HUD ---
function drawHUD() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, canvas.width, 40);

    ctx.strokeStyle = '#8B4513';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 40);
    ctx.lineTo(canvas.width, 40);
    ctx.stroke();

    ctx.fillStyle = '#f1c40f'; 
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`PUNTOS: ${score}`, 20, 27);

    ctx.fillStyle = '#ecf0f1'; 
    ctx.textAlign = 'center';
    ctx.fillText(`NIVEL ${level} / ${MAX_LEVEL} (Meta: ${scoreTarget})`, canvas.width / 2, 27);

    ctx.textAlign = 'right';
    ctx.fillText('VIDA:', canvas.width - 170, 27);

    let barWidth = 140;
    let barHeight = 20;
    let barX = canvas.width - 160;
    let barY = 10;

    ctx.fillStyle = '#c0392b';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    let healthPercent = player.health / player.maxHealth;
    if (healthPercent < 0) healthPercent = 0; 
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(barX, barY, barWidth * healthPercent, barHeight);

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barWidth, barHeight);
}

// --- DIBUJO DE PANTALLA DE INICIO ---
function drawStartScreen() {
    // Dibujamos el mapa de fondo para que se vea bonito
    ctx.fillStyle = '#0b1320'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let rock of rocks) {
        ctx.fillStyle = rock.color;
        ctx.fillRect(rock.x, rock.y, rock.width, rock.height);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(rock.x, rock.y + rock.height - 5, rock.width, 5);
        ctx.fillRect(rock.x + rock.width - 5, rock.y, 5, rock.height);
    }

    // Capa oscura encima
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Título
    ctx.fillStyle = '#f1c40f'; 
    ctx.font = 'bold 60px Arial'; 
    ctx.textAlign = 'center';
    ctx.fillText('COMBATE EN CAVERNAS', canvas.width/2, canvas.height/2 - 60);

    // Controles
    ctx.fillStyle = '#ecf0f1'; 
    ctx.font = '22px Arial';
    ctx.fillText('Teclas WASD: Moverse y Acelerar', canvas.width/2, canvas.height/2);
    ctx.fillText('Ratón: Apuntar y Disparar', canvas.width/2, canvas.height/2 + 30);

    // Botón
    ctx.fillStyle = '#2ecc71'; 
    ctx.fillRect(canvas.width/2 - 140, canvas.height/2 + 70, 280, 50);
    ctx.fillStyle = '#fff'; 
    ctx.font = 'bold 24px Arial';
    ctx.fillText('INICIAR JUEGO', canvas.width/2, canvas.height/2 + 104);
}

// --- BUCLE PRINCIPAL ---
function update() {
    // Si el juego no ha empezado, dibujamos la pantalla de inicio y detenemos el resto
    if (!gameStarted) {
        drawStartScreen();
        requestAnimationFrame(update);
        return;
    }

    if (gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = '#e74c3c'; ctx.font = 'bold 60px Arial'; ctx.textAlign = 'center';
        ctx.fillText('HELICÓPTERO DESTRUIDO', canvas.width/2, canvas.height/2 - 40);
        
        ctx.fillStyle = '#f39c12'; 
        ctx.fillRect(canvas.width/2 - 140, canvas.height/2 + 20, 280, 50);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Arial';
        ctx.fillText('REINTENTAR NIVEL', canvas.width/2, canvas.height/2 + 53);

        ctx.fillStyle = '#c0392b'; 
        ctx.fillRect(canvas.width/2 - 140, canvas.height/2 + 90, 280, 50);
        ctx.fillStyle = '#fff';
        ctx.fillText('REINICIAR DESDE CERO', canvas.width/2, canvas.height/2 + 123);
        
        return; 
    }

    if (gameWon) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 60px Arial'; ctx.textAlign = 'center';
        ctx.fillText('¡MISIÓN CUMPLIDA!', canvas.width/2, canvas.height/2 - 40);
        ctx.fillStyle = '#f1c40f'; ctx.font = '30px Arial';
        ctx.fillText(`Puntuación Final: ${score}`, canvas.width/2, canvas.height/2 + 10);
        
        ctx.fillStyle = '#27ae60'; 
        ctx.fillRect(canvas.width/2 - 140, canvas.height/2 + 60, 280, 50);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Arial';
        ctx.fillText('VOLVER A JUGAR', canvas.width/2, canvas.height/2 + 93);
        
        return; 
    }
    
    // --- LÓGICA DE TRANSICIÓN ---
    if (score >= scoreTarget && !levelTransition && !gameWon) {
        if (level < MAX_LEVEL) {
            levelTransition = true;
            transitionTimer = 300; 
            bullets = [];
            enemies = [];
            keys.w = keys.a = keys.s = keys.d = false;
            player.vx = 0; player.vy = 0;
        } else {
            gameWon = true; 
        }
    }

    // --- PANTALLA DE CARGA ---
    if (levelTransition) {
        ctx.fillStyle = '#0b1320'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        for (let rock of rocks) {
            ctx.fillStyle = rock.color; ctx.fillRect(rock.x, rock.y, rock.width, rock.height);
            ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(rock.x, rock.y + rock.height - 5, rock.width, 5);
        }

        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'; ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#2ecc71'; ctx.font = 'bold 50px Arial'; ctx.textAlign = 'center';
        ctx.fillText('¡NIVEL SUPERADO!', canvas.width/2, canvas.height/2 - 30);
        
        ctx.fillStyle = '#f1c40f'; ctx.font = '20px Arial';
        ctx.fillText(`Preparando Nivel ${level + 1}...`, canvas.width/2, canvas.height/2 + 30);

        let progress = 1 - (transitionTimer / 300);
        ctx.fillStyle = '#555'; ctx.fillRect(canvas.width/2 - 150, canvas.height/2 + 70, 300, 15);
        ctx.fillStyle = '#3498db'; ctx.fillRect(canvas.width/2 - 150, canvas.height/2 + 70, 300 * progress, 15);

        transitionTimer--;

        if (transitionTimer <= 0) {
            levelTransition = false;
            level++;
            scoreTarget += level * 100; 
            scoreAtLevelStart = score; 
            
            player.health = player.maxHealth; 
            turrets = spawnTurrets(); 
            
            let safeSpawn = getRandomSafePosition(35, 20);
            player.x = safeSpawn.x;
            player.y = safeSpawn.y;
        }

        requestAnimationFrame(update);
        return; 
    }

    // --- CONTINÚA EL JUEGO NORMAL ---
    requestAnimationFrame(update);
    ctx.fillStyle = '#0b1320'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    rotorFrame++;

    player.vy += GRAVITY; 

    if (keys.w) player.vy += player.thrust; 
    if (keys.s) player.vy += player.speed;  
    if (keys.a) player.vx -= player.speed;  
    if (keys.d) player.vx += player.speed;  

    player.vx *= FRICTION;
    player.vy *= FRICTION;

    let nextX = player.x + player.vx;
    let nextY = player.y + player.vy;

    let hitX = false, hitY = false;
    for (let rock of rocks) {
        if (checkCollision({x: nextX, y: player.y, width: player.width, height: player.height}, rock)) hitX = true;
        if (checkCollision({x: player.x, y: nextY, width: player.width, height: player.height}, rock)) hitY = true;
    }

    if (hitX) player.vx = 0; 
    else player.x = nextX;
    
    if (hitY) {
        if (Math.abs(player.vy) > 2) {
            player.health -= 10;
            if (player.health <= 0) gameOver = true;
        }
        player.vy = 0; 
    } else {
        player.y = nextY;
    }

    // --- IA DE ENEMIGOS ---
    for (let e of enemies) {
        if (e.dead) continue;

        const distToPlayer = Math.hypot((player.x) - (e.x), (player.y) - (e.y));

        if (distToPlayer < 300) {
            e.state = 'attack';
            e.color = '#e74c3c'; 
        } else if (distToPlayer > 500) {
            e.state = 'patrol';
            e.color = '#f1c40f'; 
        }

        e.vy += GRAVITY;

        if (e.state === 'patrol') {
            e.vx += e.patrolDir * (e.speed * 0.6); 
            e.vy -= GRAVITY * 0.9; 
        } else {
            if (e.y > player.y - 20) e.vy += player.thrust * 0.8; 
            if (e.x < player.x) e.vx += e.speed * 0.5;
            if (e.x > player.x) e.vx -= e.speed * 0.5;

            e.shootCooldown--;
            if (e.shootCooldown <= 0) {
                let angleToPlayer = Math.atan2((player.y) - (e.y), (player.x) - (e.x));
                let bulletSpeed = 4 + (level * 0.4); 

                bullets.push({ 
                    x: e.x + e.width/2, y: e.y + e.height/2, 
                    width: 6, height: 4,
                    vx: Math.cos(angleToPlayer) * bulletSpeed, vy: Math.sin(angleToPlayer) * bulletSpeed,
                    color: '#e74c3c', dead: false, isEnemyBullet: true 
                });
                
                e.shootCooldown = Math.max(40, 120 - (level * 6)); 
            }
        }

        e.vx *= FRICTION;
        e.vy *= FRICTION;

        let eNextX = e.x + e.vx;
        let eNextY = e.y + e.vy;

        let eHitX = false, eHitY = false;
        for (let rock of rocks) {
            if (checkCollision({x: eNextX, y: e.y, width: e.width, height: e.height}, rock)) eHitX = true;
            if (checkCollision({x: e.x, y: eNextY, width: e.width, height: e.height}, rock)) eHitY = true;
        }

        if (eHitX) {
            e.vx *= -0.5; 
            e.patrolDir *= -1; 
        } else {
            e.x = eNextX;
        }
        
        if (eHitY) {
            if (e.state === 'patrol' && e.vy > 0) e.vy = -2.5; 
            else e.vy = 0;
        } else {
            e.y = eNextY;
        }
    }

    // --- LÓGICA DE TORRETAS ---
    for (let t of turrets) {
        if (t.dead) continue;
        
        let tCX = t.x + t.width/2;
        let tCY = t.y + t.height/2;
        let distToPlayer = Math.hypot((player.x + player.width/2) - tCX, (player.y + player.height/2) - tCY);

        if (distToPlayer < t.range) {
            t.color = '#c0392b'; 
            t.aimAngle = Math.atan2((player.y + player.height/2) - tCY, (player.x + player.width/2) - tCX);
            
            t.cooldown--;
            if (t.cooldown <= 0) {
                let bulletSpeed = 4 + (level * 0.2); 
                bullets.push({
                    x: tCX + Math.cos(t.aimAngle)*15, y: tCY + Math.sin(t.aimAngle)*15,
                    width: 6, height: 6,
                    vx: Math.cos(t.aimAngle) * bulletSpeed, vy: Math.sin(t.aimAngle) * bulletSpeed,
                    color: '#e84118', dead: false, isEnemyBullet: true
                });
                t.cooldown = Math.max(60, 150 - (level * 5)); 
            }
        } else {
            t.color = '#555'; 
            t.aimAngle += 0.02; 
        }

        ctx.fillStyle = t.color;
        ctx.fillRect(t.x, t.y, t.width, t.height);

        ctx.save();
        ctx.translate(tCX, tCY);
        ctx.rotate(t.aimAngle);
        ctx.fillStyle = '#7f8c8d';
        ctx.fillRect(0, -5, 20, 10);
        ctx.restore();
    }

    // --- ACTUALIZAR BALAS ---
    for (let b of bullets) {
        b.x += b.vx; b.y += b.vy;
        
        ctx.fillStyle = b.color;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillRect(-5, -2, 10, 4); ctx.restore();

        for (let rock of rocks) if (checkCollision(b, rock)) b.dead = true;

        if (b.isEnemyBullet) {
            if (checkCollision(b, player)) {
                b.dead = true; player.health -= 15; 
                if (player.health <= 0) gameOver = true;
            }
        } else {
            for (let e of enemies) {
                if (!e.dead && checkCollision(b, e)) {
                    b.dead = true; e.dead = true; score += 20;
                }
            }
            for (let t of turrets) {
                if (!t.dead && checkCollision(b, t)) {
                    b.dead = true; t.health -= 10;
                    if (t.health <= 0) { t.dead = true; score += 50; }
                }
            }
        }
    }

    // --- RENDERIZADO VISUAL MAPA ---
    for (let rock of rocks) {
        ctx.fillStyle = rock.color;
        ctx.fillRect(rock.x, rock.y, rock.width, rock.height);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(rock.x, rock.y + rock.height - 5, rock.width, 5);
        ctx.fillRect(rock.x + rock.width - 5, rock.y, 5, rock.height);
    }

    for (let e of enemies) {
        if (!e.dead) {
            let isFacingRight = (e.state === 'patrol') ? (e.patrolDir === 1) : (e.x < player.x);
            drawHeliSide(e, isFacingRight);
        }
    }

    let isFacingRight = Math.abs(player.aimAngle) < Math.PI / 2;
    drawHeliSide(player, isFacingRight);

    // --- DIBUJAR HUD EN PANTALLA ---
    drawHUD();

    bullets = bullets.filter(b => !b.dead);
    enemies = enemies.filter(e => !e.dead);
    turrets = turrets.filter(t => !t.dead);
}

update();