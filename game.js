const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// Audio
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx;
function initAudio() {
  try {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  } catch(e) { console.log(e); }
}

function playSound(type) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain); gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  
  if (type === 'shoot_marksman' || type === 'shoot_ghost' || type === 'shoot_gunner') {
    osc.type = 'square'; osc.frequency.setValueAtTime(400+Math.random()*100, now); osc.frequency.exponentialRampToValueAtTime(100, now+0.1);
    gain.gain.setValueAtTime(type==='shoot_gunner'?0.05:0.1, now); gain.gain.exponentialRampToValueAtTime(0.01, now+0.1);
    osc.start(now); osc.stop(now+0.1);
  } else if (type === 'shoot_heavy') {
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(150, now); osc.frequency.exponentialRampToValueAtTime(50, now+0.2);
    gain.gain.setValueAtTime(0.2, now); gain.gain.exponentialRampToValueAtTime(0.01, now+0.2);
    osc.start(now); osc.stop(now+0.2);
  } else if (type === 'shoot_sniper') {
    osc.type = 'square'; osc.frequency.setValueAtTime(800, now); osc.frequency.exponentialRampToValueAtTime(100, now+0.3);
    gain.gain.setValueAtTime(0.2, now); gain.gain.exponentialRampToValueAtTime(0.01, now+0.3);
    osc.start(now); osc.stop(now+0.3);
  } else if (type === 'shoot_bomber') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(300, now); osc.frequency.linearRampToValueAtTime(50, now+0.2);
    gain.gain.setValueAtTime(0.2, now); gain.gain.exponentialRampToValueAtTime(0.01, now+0.2);
    osc.start(now); osc.stop(now+0.2);
  } else if (type === 'explosion') {
    const bufferSize = audioCtx.sampleRate * 0.4; const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0); for (let i = 0; i < bufferSize; i++) data[i] = Math.random()*2-1;
    const noise = audioCtx.createBufferSource(); noise.buffer = buffer;
    const filter = audioCtx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 800;
    noise.connect(filter); filter.connect(gain);
    gain.gain.setValueAtTime(0.5, now); gain.gain.exponentialRampToValueAtTime(0.01, now+0.4); noise.start(now);
  } else if (type === 'hit') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(300, now); osc.frequency.exponentialRampToValueAtTime(150, now+0.1);
    gain.gain.setValueAtTime(0.1, now); gain.gain.exponentialRampToValueAtTime(0.01, now+0.1);
    osc.start(now); osc.stop(now+0.1);
  } else if (type === 'damage') {
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(100, now); osc.frequency.exponentialRampToValueAtTime(50, now+0.2);
    gain.gain.setValueAtTime(0.3, now); gain.gain.exponentialRampToValueAtTime(0.01, now+0.2);
    osc.start(now); osc.stop(now+0.2);
  }
}

// UI Elements
const uiLayer = document.getElementById('uiLayer');
const startScreen = document.getElementById('startScreen');
const charSelectScreen = document.getElementById('charSelectScreen');
const gameOverScreen = document.getElementById('gameOverScreen');

const heistModeBtn = document.getElementById('heistModeBtn');
const pvpModeBtn = document.getElementById('pvpModeBtn');
const pselectIndicators = document.getElementById('pselectIndicators');
const p2SelectTitle = document.getElementById('p2SelectTitle');

const hud = document.getElementById('hud');
const pvpHud = document.getElementById('pvpHud');

// Heist Mode HUD
const scoreDisplay = document.getElementById('scoreDisplay');
const waveDisplay = document.getElementById('waveDisplay');
const healthBarFill = document.getElementById('healthBarFill');
const healthText = document.getElementById('healthText');

// PvP Mode HUD
const p1ScoreDisplay = document.getElementById('p1Score');
const p2ScoreDisplay = document.getElementById('p2Score');
const p1HealthBarFill = document.getElementById('p1HealthBarFill');
const p2HealthBarFill = document.getElementById('p2HealthBarFill');
const p1HealthText = document.getElementById('p1HealthText');
const p2HealthText = document.getElementById('p2HealthText');
const roundDisplay = document.getElementById('roundDisplay');

const finalScoreDisplay = document.getElementById('finalScoreDisplay');
const restartBtn = document.getElementById('restartBtn');
const charCards = document.querySelectorAll('.char-card');

// Global States
let gameMode = 'heist'; // 'heist' or 'pvp'
let pvpSelecting = 1; // 1 or 2
let p1Hero = 'marksman';
let p2Hero = 'marksman';

let animationId;
let gameActive = false;
let frameCount = 0;
let shakeTime = 0; let shakeMagnitude = 0;

// Heist States
let score = 0;
let wave = 1;

// PvP States
let p1Score = 0;
let p2Score = 0;
let currentRound = 1;

function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; ctx.imageSmoothingEnabled = false; }
window.addEventListener('resize', resizeCanvas); resizeCanvas();

const keys = {};
const mouse = { x: canvas.width / 2, y: canvas.height / 2, down: false };
window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if(e.key===' ') keys[' '] = true; });
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; if(e.key===' ') keys[' '] = false; });
window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('mousedown', () => mouse.down = true);
window.addEventListener('mouseup', () => mouse.down = false);

function isColliding(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Map
let obstacles = [];
class Obstacle {
  constructor(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; this.color = '#5b6ee1'; }
  draw() {
    ctx.fillStyle = this.color; ctx.fillRect(this.x, this.y, this.w, this.h);
    ctx.fillStyle = '#3f51b5'; ctx.fillRect(this.x + this.w - 8, this.y, 8, this.h); ctx.fillRect(this.x, this.y + this.h - 8, this.w, 8);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeRect(this.x, this.y, this.w, this.h);
  }
}
function buildMap() {
  obstacles = [];
  const cx = canvas.width/2; const cy = canvas.height/2; const d = 250; const thick = 50; const len = 150;
  obstacles.push(new Obstacle(cx - d - thick, cy - d - thick, len, thick));
  obstacles.push(new Obstacle(cx - d - thick, cy - d - thick, thick, len));
  obstacles.push(new Obstacle(cx + d - len + thick, cy - d - thick, len, thick));
  obstacles.push(new Obstacle(cx + d, cy - d - thick, thick, len));
  obstacles.push(new Obstacle(cx - d - thick, cy + d, len, thick));
  obstacles.push(new Obstacle(cx - d - thick, cy + d - len + thick, thick, len));
  obstacles.push(new Obstacle(cx + d - len + thick, cy + d, len, thick));
  obstacles.push(new Obstacle(cx + d, cy + d - len + thick, thick, len));
}

// Entities
let player1; let player2; let player; let safe;
let projectiles = []; let enemies = []; let particles = []; let damageTexts = [];

class Player {
  constructor(x, y, heroType, id = 0, controls = null) {
    this.w = 32; this.h = 32; this.x = x - this.w/2; this.y = y - this.h/2;
    this.heroType = heroType; this.id = id; this.controls = controls;
    this.lastShot = 0; this.isDead = false;

    if (heroType === 'heavy') { this.color = '#df2935'; this.speed = 4; this.maxHealth = 150; this.fireRate = 45; } 
    else if (heroType === 'sniper') { this.color = '#9eb973'; this.speed = 7; this.maxHealth = 70; this.fireRate = 60; } 
    else if (heroType === 'bomber') { this.color = '#b15beb'; this.speed = 5; this.maxHealth = 120; this.fireRate = 45; } 
    else if (heroType === 'gunner') { this.color = '#eb995b'; this.speed = 5.5; this.maxHealth = 100; this.fireRate = 5; } 
    else if (heroType === 'ghost') { this.color = '#ffffff'; this.speed = 8; this.maxHealth = 80; this.fireRate = 12; } 
    else { this.color = '#5bc0eb'; this.speed = 6; this.maxHealth = 100; this.fireRate = 12; }
    
    // In PvP, heroes take more damage intuitively so boost fire rate slightly or lower hp slightly? Keep same for now.
    this.health = this.maxHealth;
  }

  draw() {
    if (this.isDead) return;
    const cx = this.x + this.w/2; const cy = this.y + this.h/2;
    
    let angle;
    if (gameMode === 'pvp') {
      const enemy = this.id === 1 ? player2 : player1;
      if (enemy && !enemy.isDead) angle = Math.atan2((enemy.y+enemy.h/2) - cy, (enemy.x+enemy.w/2) - cx);
      else angle = this.id === 1 ? 0 : Math.PI;
    } else {
      angle = Math.atan2(mouse.y - cy, mouse.x - cx);
    }

    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.fillStyle = this.color; ctx.fillRect(-this.w/2, -this.h/2, this.w, this.h);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeRect(-this.w/2, -this.h/2, this.w, this.h);
    ctx.fillStyle = '#323c39';
    if (this.heroType === 'sniper') { ctx.fillRect(this.w/2 - 4, -4, 25, 8); ctx.strokeRect(this.w/2 - 4, -4, 25, 8); } 
    else if (this.heroType === 'heavy') { ctx.fillRect(this.w/2 - 4, -10, 16, 20); ctx.strokeRect(this.w/2 - 4, -10, 16, 20); } 
    else if (this.heroType === 'bomber') { ctx.fillRect(this.w/2 - 10, -8, 24, 16); ctx.strokeRect(this.w/2 - 10, -8, 24, 16); } 
    else if (this.heroType === 'ghost') { ctx.fillRect(this.w/2 - 2, -12, 12, 6); ctx.strokeRect(this.w/2 - 2, -12, 12, 6); ctx.fillRect(this.w/2 - 2, 6, 12, 6); ctx.strokeRect(this.w/2 - 2, 6, 12, 6); } 
    else if (this.heroType === 'gunner') { ctx.fillRect(this.w/2, -6, 20, 12); ctx.strokeRect(this.w/2, -6, 20, 12); } 
    else { ctx.fillRect(this.w/2 - 4, -6, 16, 12); ctx.strokeRect(this.w/2 - 4, -6, 16, 12); }
    ctx.restore();
    
    // Identifier ring in PVP
    if (gameMode === 'pvp') {
      ctx.strokeStyle = this.id === 1 ? '#5bc0eb' : '#df2935';
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI*2); ctx.stroke();
    }
  }

  update() {
    if (this.isDead) return;
    let dx = 0; let dy = 0;
    
    if (this.controls) {
      if (keys[this.controls.w]) dy -= 1;
      if (keys[this.controls.s]) dy += 1;
      if (keys[this.controls.a]) dx -= 1;
      if (keys[this.controls.d]) dx += 1;
    } else {
      if (keys.w || keys.arrowup) dy -= 1;
      if (keys.s || keys.arrowdown) dy += 1;
      if (keys.a || keys.arrowleft) dx -= 1;
      if (keys.d || keys.arrowright) dx += 1;
    }

    if (dx !== 0 && dy !== 0) { const length = Math.hypot(dx, dy); dx /= length; dy /= length; }

    this.x += dx * this.speed; this.checkWallCollision(true);
    this.y += dy * this.speed; this.checkWallCollision(false);

    this.x = Math.max(0, Math.min(canvas.width - this.w, this.x));
    this.y = Math.max(0, Math.min(canvas.height - this.h, this.y));

    if (this.controls && keys[this.controls.shoot] && frameCount - this.lastShot > this.fireRate) {
      this.shoot(); this.lastShot = frameCount;
    } else if (!this.controls && mouse.down && frameCount - this.lastShot > this.fireRate) {
      this.shoot(); this.lastShot = frameCount;
    }

    this.draw();
  }

  checkWallCollision(isX) {
    if (gameMode === 'heist' && safe && safe.health > 0 && isColliding(this, safe)) { this.resolveCollision(isX, safe); }
    for (let obs of obstacles) if (isColliding(this, obs)) this.resolveCollision(isX, obs);
  }

  resolveCollision(isX, object) {
    if (isX) { if (this.x + this.w/2 < object.x + object.w/2) this.x = object.x - this.w; else this.x = object.x + object.w; } 
    else { if (this.y + this.h/2 < object.y + object.h/2) this.y = object.y - this.h; else this.y = object.y + object.h; }
  }

  shoot() {
    const cx = this.x + this.w/2; const cy = this.y + this.h/2;
    let angle;
    if (gameMode === 'pvp') {
      const enemy = this.id === 1 ? player2 : player1;
      if (enemy && !enemy.isDead) angle = Math.atan2((enemy.y+enemy.h/2) - cy, (enemy.x+enemy.w/2) - cx);
      else angle = this.id === 1 ? 0 : Math.PI;
    } else { angle = Math.atan2(mouse.y - cy, mouse.x - cx); }
    
    const spawnX = cx + Math.cos(angle) * (this.w/2 + 8); const spawnY = cy + Math.sin(angle) * (this.w/2 + 8);
    playSound(`shoot_${this.heroType}`);

    if (this.heroType === 'heavy') {
      for (let offset of [-0.2, 0, 0.2]) projectiles.push(new Projectile(spawnX, spawnY, '#ffb347', { x: Math.cos(angle+offset) * 12, y: Math.sin(angle+offset) * 12 }, 4 * (gameMode==='pvp'?1.5:1), 'heavy', angle+offset, this.id));
      this.x -= Math.cos(angle) * 8; this.y -= Math.sin(angle) * 8; triggerScreenShake(4, 6);
    } else if (this.heroType === 'sniper') {
      projectiles.push(new Projectile(spawnX, spawnY, '#00ffcc', { x: Math.cos(angle) * 25, y: Math.sin(angle) * 25 }, 25 * (gameMode==='pvp'?1.5:1), 'sniper', angle, this.id));
      this.x -= Math.cos(angle) * 12; this.y -= Math.sin(angle) * 12; triggerScreenShake(6, 8);
    } else if (this.heroType === 'bomber') {
      projectiles.push(new Projectile(spawnX, spawnY, '#b15beb', { x: Math.cos(angle) * 8, y: Math.sin(angle) * 8 }, 25 * (gameMode==='pvp'?1.5:1), 'bomber', angle, this.id));
      this.x -= Math.cos(angle) * 8; this.y -= Math.sin(angle) * 8; triggerScreenShake(4, 6);
    } else if (this.heroType === 'gunner') {
      const spread = (Math.random() - 0.5) * 0.4; const a = angle + spread;
      projectiles.push(new Projectile(spawnX, spawnY, '#eb995b', { x: Math.cos(a) * 15, y: Math.sin(a) * 15 }, 1 * (gameMode==='pvp'?1.5:1), 'gunner', a, this.id));
      this.x -= Math.cos(angle) * 1; this.y -= Math.sin(angle) * 1;
    } else if (this.heroType === 'ghost') {
      const oX = Math.cos(angle + Math.PI/2) * 8; const oY = Math.sin(angle + Math.PI/2) * 8;
      projectiles.push(new Projectile(spawnX + oX, spawnY + oY, '#ffffff', { x: Math.cos(angle) * 18, y: Math.sin(angle) * 18 }, 2 * (gameMode==='pvp'?2:1), 'ghost', angle, this.id));
      projectiles.push(new Projectile(spawnX - oX, spawnY - oY, '#ffffff', { x: Math.cos(angle) * 18, y: Math.sin(angle) * 18 }, 2 * (gameMode==='pvp'?2:1), 'ghost', angle, this.id));
      this.x -= Math.cos(angle) * 4; this.y -= Math.sin(angle) * 4; triggerScreenShake(2, 4);
    } else {
      projectiles.push(new Projectile(spawnX, spawnY, '#ffe800', { x: Math.cos(angle) * 15, y: Math.sin(angle) * 15 }, 3 * (gameMode==='pvp'?2:1), 'marksman', angle, this.id));
      this.x -= Math.cos(angle) * 3; this.y -= Math.sin(angle) * 3; triggerScreenShake(2, 4);
    }
  }

  takeDamage(amount) {
    if (this.isDead) return;
    this.health -= amount; playSound('damage');
    damageTexts.push(new DamageText(this.x + this.w/2, this.y, amount, this.id===2?'#df2935':'#5bc0eb'));
    triggerScreenShake(5, 10);
    
    if (this.health <= 0) {
      playSound('explosion'); createExplosion(this.x + this.w/2, this.y + this.h/2, this.color, 40);
      this.isDead = true; this.health = 0;
      updateHUD();
      if (gameMode === 'heist') {
        setTimeout(() => {
          if (!gameActive) return;
          this.isDead = false; this.health = this.maxHealth;
          this.x = safe.x + safe.w/2 - this.w/2; this.y = safe.y + safe.h/2 + 80;
          createExplosion(this.x + this.w/2, this.y + this.h/2, '#ffffff', 20); playSound('explosion'); updateHUD();
        }, 3000);
      } else {
        // PvP logic
        if (this.id === 1) p2Score++; else p1Score++;
        setTimeout(startPvPRound, 2000);
      }
    } else { updateHUD(); }
  }
}

class Safe {
  constructor(x, y) {
    this.w = 80; this.h = 80; this.x = x - this.w/2; this.y = y - this.h/2;
    this.maxHealth = 2000; this.health = this.maxHealth; this.color = '#f6d167';
  }
  draw() {
    ctx.fillStyle = this.color; ctx.fillRect(this.x, this.y, this.w, this.h);
    ctx.fillStyle = '#dbab3e'; ctx.fillRect(this.x + 10, this.y + 10, this.w - 20, this.h - 20);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(this.x + this.w/2, this.y + this.h/2, 10, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 6; ctx.strokeRect(this.x, this.y, this.w, this.h);
    const hpY = this.y - 20; ctx.fillStyle = '#000'; ctx.fillRect(this.x, hpY, this.w, 12);
    ctx.fillStyle = '#3cba92'; ctx.fillRect(this.x + 2, hpY + 2, Math.max(0, (this.health/this.maxHealth)*this.w) - 4, 8);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(this.x, hpY, this.w, 12);
  }
  takeDamage(amount) {
    this.health -= amount; playSound('damage');
    damageTexts.push(new DamageText(this.x + this.w/2, this.y + 10, amount, '#df2935'));
    if (this.health <= 0) {
      triggerScreenShake(15, 20); playSound('explosion'); createExplosion(this.x+this.w/2, this.y+this.h/2, '#f6d167', 40);
      endGame();
    }
  }
}

class Projectile {
  constructor(x, y, color, velocity, damage, type, angle = 0, shooterId = 0) {
    this.w = 8; this.h = 8;
    if (type === 'sniper') { this.w = 24; this.h = 6; } if (type === 'heavy') { this.w = 12; this.h = 12; } if (type === 'bomber') { this.w = 16; this.h = 16; }
    this.x = x - this.w/2; this.y = y - this.h/2;
    this.color = color; this.velocity = velocity; this.damage = damage;
    this.active = true; this.type = type; this.angle = angle; this.shooterId = shooterId;
  }
  draw() {
    ctx.save(); ctx.translate(this.x + this.w/2, this.y + this.h/2); ctx.rotate(this.angle);
    ctx.fillStyle = this.color; ctx.fillRect(-this.w/2, -this.h/2, this.w, this.h);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(-this.w/2, -this.h/2, this.w, this.h); ctx.restore();
  }
  update() {
    this.x += this.velocity.x; this.y += this.velocity.y;
    let bounds = { x: this.x, y: this.y, w: this.w, h: this.h }; 
    const sz = Math.max(this.w, this.h); bounds.w = sz; bounds.h = sz; bounds.x = this.x + this.w/2 - sz/2; bounds.y = this.y + this.h/2 - sz/2;
    obstacles.forEach(obs => {
      if (isColliding(bounds, obs)) {
        this.active = false;
        if (this.type === 'bomber') triggerAOE(this.x + this.w/2, this.y + this.h/2, 120, this.damage, this.color, this.shooterId);
        else { playSound('hit'); createExplosion(this.x, this.y, '#999', 3); }
      }
    });
    this.draw();
  }
}
function triggerAOE(x, y, radius, damage, color, shooterId) {
  createExplosion(x, y, color, 30); triggerScreenShake(8, 10); playSound('explosion');
  if (gameMode === 'heist') {
    for (let i = enemies.length - 1; i >= 0; i--) {
       let enemy = enemies[i]; const dist = Math.hypot((enemy.x+enemy.w/2) - x, (enemy.y+enemy.h/2) - y);
       if (dist < radius) {
          enemy.health -= damage; damageTexts.push(new DamageText(enemy.x+enemy.w/2, enemy.y, damage, '#b15beb'));
          const a = Math.atan2((enemy.y+enemy.h/2) - y, (enemy.x+enemy.w/2) - x); enemy.x += Math.cos(a)*15; enemy.y += Math.sin(a)*15;
          if (enemy.health <= 0) { createExplosion(enemy.x+enemy.w/2, enemy.y+enemy.h/2, enemy.color, 15); enemies.splice(i, 1); score += (enemy.type === 'tank' ? 30 : (enemy.type === 'fast' ? 15 : 10)); updateHUD(); }
       }
    }
  } else {
    // PvP Hit Player 1
    if (shooterId !== 1 && !player1.isDead) {
      if (Math.hypot((player1.x+player1.w/2) - x, (player1.y+player1.h/2) - y) < radius) player1.takeDamage(damage);
    }
    // PvP Hit Player 2 
    if (shooterId !== 2 && !player2.isDead) {
      if (Math.hypot((player2.x+player2.w/2) - x, (player2.y+player2.h/2) - y) < radius) player2.takeDamage(damage);
    }
  }
}

class Enemy { /* Same as Heist AI */ 
  constructor(x, y, type) {
    this.w = type === 'tank' ? 40 : 28; this.h = this.w; this.x = x; this.y = y; this.type = type; 
    if (this.type === 'fast') { this.color = '#f2a900'; this.speed = (1.5 + wave * 0.1) * 1.5; this.fullHealth = 3 + wave * 0.5; this.damage = 5; } 
    else if (this.type === 'tank') { this.color = '#9b5de5'; this.speed = (1.5 + wave * 0.1) * 0.6; this.fullHealth = (3 + wave * 0.5) * 4; this.damage = 15; } 
    else { this.color = '#df2935'; this.speed = 1.5 + wave * 0.1; this.fullHealth = 4 + wave * 0.5; this.damage = 10; }
    this.health = this.fullHealth; this.attackCooldown = 0;
  }
  draw() {
    ctx.save(); ctx.translate(this.x+this.w/2, this.y+this.h/2);
    ctx.fillStyle = this.color; ctx.fillRect(-this.w/2, -this.h/2, this.w, this.h);
    ctx.fillStyle = '#000'; ctx.fillRect(this.w/2-10, -this.h/2+4, 6, 6); ctx.fillRect(this.w/2-10, this.h/2-10, 6, 6);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeRect(-this.w/2, -this.h/2, this.w, this.h); ctx.restore();
    if (this.health < this.fullHealth) { ctx.fillStyle = '#000'; ctx.fillRect(this.x, this.y+this.h+5, this.w, 4); ctx.fillStyle = '#df2935'; ctx.fillRect(this.x, this.y+this.h+5, (this.health/this.fullHealth)*this.w, 4); }
  }
  update() {
    if(!player) return;
    const px = player.x+player.w/2; const py = player.y+player.h/2;
    const distToPlayer = Math.hypot(px - (this.x+this.w/2), py - (this.y+this.h/2));
    let tX, tY, att;
    if (distToPlayer < 250 && !player.isDead) { tX = px; tY = py; att = player; } else if (safe && safe.health > 0) { tX = safe.x + safe.w/2; tY = safe.y + safe.h/2; att = safe; } else { tX = px; tY = py; att = player; } 
    const angle = Math.atan2(tY - (this.y+this.h/2), tX - (this.x+this.w/2));
    this.x += Math.cos(angle)*this.speed; for (let obs of obstacles) if (isColliding(this, obs)) { if (this.x+this.w/2 < obs.x+obs.w/2) this.x=obs.x-this.w; else this.x=obs.x+obs.w; }
    this.y += Math.sin(angle)*this.speed; for (let obs of obstacles) if (isColliding(this, obs)) { if (this.y+this.h/2 < obs.y+obs.h/2) this.y=obs.y-this.h; else this.y=obs.y+obs.h; }
    if (this.attackCooldown > 0) this.attackCooldown--;
    if (att===player && !player.isDead && isColliding(this, player)) { if (this.attackCooldown<=0) { player.takeDamage(this.damage); this.attackCooldown=30; player.x+=Math.cos(angle)*10; player.y+=Math.sin(angle)*10; } } 
    else if (att===safe && isColliding(this, safe)) { if (this.attackCooldown<=0) { safe.takeDamage(this.damage); this.attackCooldown=30; } }
    this.draw();
  }
}

class Particle {
  constructor(x, y, color, velocity, lifeTime) { this.w = Math.random()*4+2; this.h = this.w; this.x = x-this.w/2; this.y = y-this.h/2; this.color = color; this.velocity = velocity; this.lifeTime = lifeTime; this.age = 0; }
  draw() { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - (this.age / this.lifeTime)); ctx.fillStyle = this.color; ctx.fillRect(this.x, this.y, this.w, this.h); ctx.restore(); }
  update() { this.x += this.velocity.x; this.y += this.velocity.y; this.velocity.x *= 0.92; this.velocity.y *= 0.92; this.age++; this.draw(); }
}
class DamageText {
  constructor(x, y, text, color) { this.x = x+(Math.random()*20-10); this.y = y+(Math.random()*10-5); this.text = text; this.color = color; this.lifeTime = 40; this.age = 0; this.velocity = { x:(Math.random()-0.5)*1.5, y:-Math.random()*1.5-1 }; }
  draw() { ctx.save(); ctx.globalAlpha=Math.max(0, 1-(this.age/this.lifeTime)); ctx.font="14px 'Press Start 2P'"; ctx.textAlign="center"; ctx.fillStyle=this.color; ctx.strokeStyle='#000'; ctx.lineWidth=3; ctx.strokeText(Math.ceil(this.text), this.x, this.y); ctx.fillText(Math.ceil(this.text), this.x, this.y); ctx.restore(); }
  update() { this.x += this.velocity.x; this.y += this.velocity.y; this.age++; this.draw(); }
}
function triggerScreenShake(mag, frames) { shakeMagnitude = mag; shakeTime = frames; }
function applyScreenShake() { if (shakeTime>0) { ctx.translate((Math.random()-0.5)*shakeMagnitude, (Math.random()-0.5)*shakeMagnitude); shakeTime--; } }
function createExplosion(x, y, color, count) { for(let i=0;i<count;i++) { const a=Math.random()*Math.PI*2; const s=Math.random()*8+2; particles.push(new Particle(x, y, color, {x:Math.cos(a)*s,y:Math.sin(a)*s}, Math.random()*30+15)); } }
function spawnEnemy() { if (!gameActive || gameMode !== 'heist') return; const s=30; let x,y; if(Math.random()<0.5){ x=Math.random()<0.5?-s:canvas.width+s; y=Math.random()*canvas.height; } else { x=Math.random()*canvas.width; y=Math.random()<0.5?-s:canvas.height+s; }
  let type="normal"; if (wave > 2 && Math.random()<0.25) type="fast"; else if (wave > 4 && Math.random()>0.8) type="tank";
  enemies.push(new Enemy(x, y, type)); setTimeout(spawnEnemy, Math.max(300, 1500 - (wave*120))); }

function buildGrid() { ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth=2; ctx.beginPath(); for(let x=0;x<canvas.width;x+=40) { ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); } for(let y=0;y<canvas.height;y+=40) { ctx.moveTo(0,y); ctx.lineTo(canvas.width,y); } ctx.stroke(); }

function initGame() {
  initAudio(); resizeCanvas(); buildMap(); 
  projectiles = []; enemies = []; particles = []; damageTexts = []; score = 0; wave = 1; frameCount = 0;
  
  if (gameMode === 'heist') {
    player = new Player(canvas.width/2, canvas.height/2 + 150, p1Hero);
    safe = new Safe(canvas.width/2, canvas.height/2);
    hud.classList.remove('hidden'); pvpHud.classList.add('hidden');
    setTimeout(spawnEnemy, 1000);
  } else {
    // PvP specific Setup
    p1Score = 0; p2Score = 0; currentRound = 1;
    hud.classList.add('hidden'); pvpHud.classList.remove('hidden');
    startPvPRound();
  }
  
  startScreen.classList.add('hidden'); charSelectScreen.classList.add('hidden'); gameOverScreen.classList.add('hidden');
  gameActive = true; updateHUD(); animate();
}

function startPvPRound() {
  projectiles = []; damageTexts = [];
  
  if (p1Score >= 3 || p2Score >= 3) {
    endGame(); return;
  }
  
  roundDisplay.innerText = `ROUND ${currentRound}`;
  player1 = new Player(200, canvas.height/2, p1Hero, 1, {w:'w', s:'s', a:'a', d:'d', shoot:' '});
  player2 = new Player(canvas.width-200, canvas.height/2, p2Hero, 2, {w:'arrowup', s:'arrowdown', a:'arrowleft', d:'arrowright', shoot:'enter'});
  currentRound++; updateHUD();
}

function endGame() {
  gameActive = false; cancelAnimationFrame(animationId);
  hud.classList.add('hidden'); pvpHud.classList.add('hidden'); gameOverScreen.classList.remove('hidden');
  const goTitle = document.getElementById('gameOverTitle');
  const goSub = document.getElementById('gameOverSub');
  
  if (gameMode === 'heist') {
    goTitle.innerText = "GAME OVER";
    goSub.innerHTML = `FINAL SCORE: <span id="finalScoreDisplay">${score}</span>`;
  } else {
    goTitle.innerText = p1Score >= 3 ? "PLAYER 1 WINS!" : "PLAYER 2 WINS!";
    goTitle.style.color = p1Score >= 3 ? "#5bc0eb" : "#df2935";
    goSub.innerHTML = `FINAL SCORE: P1 (${p1Score}) - P2 (${p2Score})`;
  }
}

function updateHUD() {
  if (gameMode === 'heist') {
    scoreDisplay.innerText = score; waveDisplay.innerText = wave;
    const hp = Math.max(0, ((player.isDead?0:player.health)/player.maxHealth)*100);
    healthBarFill.style.width = `${hp}%`; healthText.innerText = `${Math.ceil(player.isDead?0:player.health)} / ${player.maxHealth}`;
    healthBarFill.style.background = hp < 30 ? '#df2935' : (player.color || '#5bc0eb'); 
    if (player.isDead) healthText.innerText = "RESPAWNING...";
  } else {
    if(!player1 || !player2) return;
    p1ScoreDisplay.innerText = p1Score; p2ScoreDisplay.innerText = p2Score;
    const p1hp = Math.max(0, ((player1.isDead?0:player1.health)/player1.maxHealth)*100);
    const p2hp = Math.max(0, ((player2.isDead?0:player2.health)/player2.maxHealth)*100);
    
    p1HealthBarFill.style.width = `${p1hp}%`; p1HealthText.innerText = `${Math.ceil(player1.isDead?0:player1.health)} / ${player1.maxHealth}`;
    p2HealthBarFill.style.width = `${p2hp}%`; p2HealthText.innerText = `${Math.ceil(player2.isDead?0:player2.health)} / ${player2.maxHealth}`;
  }
}

function animate() {
  if (!gameActive) return;
  animationId = requestAnimationFrame(animate); frameCount++;

  if (gameMode === 'heist' && frameCount % 600 === 0) { wave++; updateHUD(); player.health = Math.min(player.maxHealth, player.health+20); }

  ctx.fillStyle = '#222034'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.save(); applyScreenShake(); buildGrid();

  if (gameMode === 'heist') {
    ctx.fillStyle = '#fff'; ctx.fillRect(mouse.x-2, mouse.y-10, 4, 20); ctx.fillRect(mouse.x-10, mouse.y-2, 20, 4);
    if (safe && safe.health > 0) safe.draw(); if (!player.isDead) player.update();
  } else {
    if (!player1.isDead) player1.update(); if (!player2.isDead) player2.update();
  }

  obstacles.forEach(o => o.draw()); 
  particles.forEach((p, i) => { if (p.age > p.lifeTime) particles.splice(i,1); else p.update(); });
  damageTexts.forEach((d, i) => { if (d.age > d.lifeTime) damageTexts.splice(i,1); else d.update(); });

  for (let i = projectiles.length - 1; i >= 0; i--) {
    let proj = projectiles[i]; proj.update();
    if (!proj.active || proj.x<-100 || proj.x>canvas.width+100 || proj.y<-100 || proj.y>canvas.height+100) projectiles.splice(i, 1);
  }

  // Collisions
  if (gameMode === 'heist') {
    for (let i = enemies.length - 1; i >= 0; i--) {
      let enemy = enemies[i]; enemy.update();
      for (let j = projectiles.length - 1; j >= 0; j--) {
        let proj = projectiles[j]; let bounds = { x: proj.x+proj.w/2-Math.max(proj.w,proj.h)/2, y: proj.y+proj.h/2-Math.max(proj.w,proj.h)/2, w: Math.max(proj.w,proj.h), h: Math.max(proj.w,proj.h) };
        if (isColliding(bounds, enemy)) {
          if (proj.type === 'bomber') { triggerAOE(proj.x+proj.w/2, proj.y+proj.h/2, 120, proj.damage, proj.color, proj.shooterId); projectiles.splice(j, 1); break; }
          playSound('hit'); createExplosion(proj.x, proj.y, '#ffe800', 3); if(proj.type!=='sniper') projectiles.splice(j, 1); 
          enemy.health -= proj.damage; damageTexts.push(new DamageText(enemy.x+enemy.w/2, enemy.y, proj.damage, '#fff')); enemy.x+=proj.velocity.x*0.4; enemy.y+=proj.velocity.y*0.4;
          if (enemy.health <= 0) { playSound('explosion'); createExplosion(enemy.x+enemy.w/2, enemy.y+enemy.h/2, enemy.color, 15); triggerScreenShake(2, 6); enemies.splice(i, 1); score += (enemy.type==='tank'?30:enemy.type==='fast'?15:10); updateHUD(); break; }
        }
      }
    }
  } else {
    // PvP Collisions
    for (let j = projectiles.length - 1; j >= 0; j--) {
      let proj = projectiles[j]; let sz = Math.max(proj.w,proj.h); let bounds = { x: proj.x+proj.w/2-sz/2, y: proj.y+proj.h/2-sz/2, w: sz, h: sz };
      
      if (proj.shooterId !== 1 && !player1.isDead && isColliding(bounds, player1)) {
         if (proj.type === 'bomber') triggerAOE(proj.x+proj.w/2, proj.y+proj.h/2, 120, proj.damage, proj.color, proj.shooterId); 
         else { playSound('hit'); player1.takeDamage(proj.damage); createExplosion(proj.x, proj.y, '#999', 3); }
         if(proj.type!=='sniper') projectiles.splice(j, 1); 
      }
      else if (proj.shooterId !== 2 && !player2.isDead && isColliding(bounds, player2)) {
         if (proj.type === 'bomber') triggerAOE(proj.x+proj.w/2, proj.y+proj.h/2, 120, proj.damage, proj.color, proj.shooterId); 
         else { playSound('hit'); player2.takeDamage(proj.damage); createExplosion(proj.x, proj.y, '#999', 3); }
         if(proj.type!=='sniper') projectiles.splice(j, 1); 
      }
    }
  }
  ctx.restore();
}

// UI Flow
heistModeBtn.addEventListener('click', () => { 
  initAudio(); gameMode = 'heist'; 
  startScreen.classList.add('hidden'); 
  document.getElementById('selectTitle').innerText = "SELECT HERO";
  document.getElementById('heistInstr').style.display = 'block';
  document.getElementById('pvpInstr').style.display = 'none';
  charSelectScreen.classList.remove('hidden'); 
});

pvpModeBtn.addEventListener('click', () => { 
  initAudio(); gameMode = 'pvp'; pvpSelecting = 1;
  startScreen.classList.add('hidden'); 
  document.getElementById('selectTitle').innerText = "PLAYER 1: SELECT HERO";
  document.getElementById('selectTitle').style.color = "#5bc0eb";
  p2SelectTitle.classList.add('hidden');
  document.getElementById('heistInstr').style.display = 'none';
  document.getElementById('pvpInstr').style.display = 'block';
  charSelectScreen.classList.remove('hidden'); 
});

charCards.forEach(card => { 
  card.addEventListener('click', () => { 
    initAudio(); 
    if (gameMode === 'heist') {
      p1Hero = card.dataset.hero; initGame(); 
    } else {
      if (pvpSelecting === 1) {
        p1Hero = card.dataset.hero;
        pvpSelecting = 2;
        
        const titleEl = document.getElementById('selectTitle');
        titleEl.innerText = "PLAYER 2: SELECT HERO";
        titleEl.style.color = "#df2935";
        titleEl.style.transform = "scale(1.2)";
        setTimeout(() => titleEl.style.transform = "scale(1)", 200);
        
        card.style.border = "4px solid #5bc0eb";
        card.style.opacity = "0.5";
      } else {
        p2Hero = card.dataset.hero;
        charCards.forEach(c => { c.style.border='2px solid transparent'; c.style.opacity='1'; });
        initGame();
      }
    }
  }); 
});

restartBtn.addEventListener('click', () => { 
  initAudio();
  gameOverScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
});
