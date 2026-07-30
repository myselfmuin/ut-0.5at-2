/**
 * Speed Racer - Complete Game Engine
 * Features: Pure HTML5 Canvas, Web Audio API Sound Synth, Particle System, Responsive Controls
 */

document.addEventListener('DOMContentLoaded', () => {

  /* ==========================================================================
     1. Sound Synthesizer (Web Audio API)
     ========================================================================== */
  class SoundEffects {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
    }

    playClick() {
      if (this.muted || !this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    }

    playCoin() {
      if (this.muted || !this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(987.77, this.ctx.currentTime); // B5
      osc.frequency.setValueAtTime(1318.51, this.ctx.currentTime + 0.08); // E6
      gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.25);
    }

    playPowerup() {
      if (this.muted || !this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.3);
    }

    playCrash() {
      if (this.muted || !this.ctx) return;
      // White noise for explosion sound
      const bufferSize = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      const whiteNoise = this.ctx.createBufferSource();
      whiteNoise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, this.ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.5);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.6, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      whiteNoise.start();
      whiteNoise.stop(this.ctx.currentTime + 0.5);
    }
  }

  const audio = new SoundEffects();

  /* ==========================================================================
     2. Canvas Background Stars / Synthwave Sky Animation
     ========================================================================== */
  const bgCanvas = document.getElementById('bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  let stars = [];

  function resizeBg() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
    stars = [];
    for (let i = 0; i < 70; i++) {
      stars.push({
        x: Math.random() * bgCanvas.width,
        y: Math.random() * bgCanvas.height,
        size: Math.random() * 2,
        speed: Math.random() * 0.5 + 0.2
      });
    }
  }
  window.addEventListener('resize', resizeBg);
  resizeBg();

  function renderBg() {
    bgCtx.fillStyle = '#080811';
    bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
    bgCtx.fillStyle = '#00f0ff';
    stars.forEach(star => {
      bgCtx.fillRect(star.x, star.y, star.size, star.size);
      star.y += star.speed;
      if (star.y > bgCanvas.height) star.y = 0;
    });
    requestAnimationFrame(renderBg);
  }
  renderBg();

  /* ==========================================================================
     3. Main Game Engine & Logic
     ========================================================================== */
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // Elements
  const loadingScreen = document.getElementById('loading-screen');
  const homeScreen = document.getElementById('home-screen');
  const gameScreen = document.getElementById('game-screen');
  const gameoverScreen = document.getElementById('gameover-screen');
  const pauseOverlay = document.getElementById('pause-overlay');
  const countdownOverlay = document.getElementById('countdown-overlay');
  const countdownText = document.getElementById('countdown-text');
  
  // HUD Elements
  const scoreDisplay = document.getElementById('score-display');
  const coinDisplay = document.getElementById('coin-display');
  const speedDisplay = document.getElementById('speed-display');
  const topHighScoreDisplay = document.getElementById('top-high-score');
  const finalScoreDisplay = document.getElementById('final-score');
  const finalCoinsDisplay = document.getElementById('final-coins');
  const bestScoreDisplay = document.getElementById('best-score');
  const powerupStatus = document.getElementById('powerup-status');

  // Game Settings & State
  let gameState = 'HOME'; // 'HOME', 'COUNTDOWN', 'PLAYING', 'PAUSED', 'GAMEOVER'
  let difficulty = 'medium';
  let score = 0;
  let coins = 0;
  let speed = 0;
  let baseSpeed = 5;
  let maxSpeed = 15;
  let roadOffset = 0;
  let highScore = localStorage.getItem('speed_racer_highscore') || 0;
  topHighScoreDisplay.textContent = highScore;

  // Key tracking
  const keys = { Left: false, Right: false, Nitro: false };

  // Game Entities
  let player = {
    x: 0,
    y: 0,
    width: 44,
    height: 75,
    speedX: 0,
    hasShield: false,
    shieldTimer: 0
  };

  let enemies = [];
  let collectibles = []; // Coins & Powerups
  let particles = [];

  // Difficulty Configurations
  const diffConfig = {
    easy: { baseSpeed: 5, maxSpeed: 10, spawnRate: 0.015, enemySpeedMult: 0.8 },
    medium: { baseSpeed: 7, maxSpeed: 14, spawnRate: 0.022, enemySpeedMult: 1.0 },
    hard: { baseSpeed: 9, maxSpeed: 18, spawnRate: 0.03, enemySpeedMult: 1.2 }
  };

  // Resize canvas to internal responsive resolution
  function fitCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    if (player.y === 0) {
      player.x = canvas.width / 2 - player.width / 2;
      player.y = canvas.height - player.height - 100;
    }
  }
  window.addEventListener('resize', fitCanvas);

  // Initial loader simulate
  setTimeout(() => {
    loadingScreen.classList.remove('active');
    loadingScreen.style.display = 'none';
  }, 1200);

  /* ==========================================================================
     4. Input Listeners
     ========================================================================== */
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.Left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.Right = true;
    if (e.key === ' ' || e.key === 'Shift') keys.Nitro = true;
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.Left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.Right = false;
    if (e.key === ' ' || e.key === 'Shift') keys.Nitro = false;
  });

  // Mobile Controls Touch
  const btnLeft = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');
  const btnNitro = document.getElementById('btn-nitro');

  const addTouch = (elem, keyName) => {
    elem.addEventListener('touchstart', (e) => { e.preventDefault(); keys[keyName] = true; });
    elem.addEventListener('touchend', (e) => { e.preventDefault(); keys[keyName] = false; });
  };
  addTouch(btnLeft, 'Left');
  addTouch(btnRight, 'Right');
  addTouch(btnNitro, 'Nitro');

  // Buttons & Navigation
  document.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      audio.init(); audio.playClick();
      document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      difficulty = e.target.dataset.diff;
    });
  });

  document.getElementById('play-btn').addEventListener('click', () => {
    audio.init(); audio.playClick();
    switchScreen(homeScreen, gameScreen);
    startCountdown();
  });

  document.getElementById('pause-btn').addEventListener('click', () => {
    audio.playClick();
    if (gameState === 'PLAYING') pauseGame();
  });

  document.getElementById('resume-btn').addEventListener('click', () => {
    audio.playClick();
    resumeGame();
  });

  document.getElementById('pause-home-btn').addEventListener('click', () => {
    audio.playClick();
    pauseOverlay.classList.add('hidden');
    switchScreen(gameScreen, homeScreen);
    gameState = 'HOME';
  });

  document.getElementById('restart-btn').addEventListener('click', () => {
    audio.playClick();
    switchScreen(gameoverScreen, gameScreen);
    startCountdown();
  });

  document.getElementById('home-btn').addEventListener('click', () => {
    audio.playClick();
    switchScreen(gameoverScreen, homeScreen);
    gameState = 'HOME';
  });

  const soundBtn = document.getElementById('sound-btn');
  soundBtn.addEventListener('click', () => {
    audio.init();
    audio.muted = !audio.muted;
    soundBtn.textContent = audio.muted ? '🔇' : '🔊';
  });

  function switchScreen(from, to) {
    from.classList.remove('active');
    to.classList.add('active');
  }

  /* ==========================================================================
     5. Game Lifecycle Functions
     ========================================================================== */
  function startCountdown() {
    fitCanvas();
    resetGameData();
    gameState = 'COUNTDOWN';
    countdownOverlay.classList.remove('hidden');
    let count = 3;
    countdownText.textContent = count;

    const interval = setInterval(() => {
      count--;
      if (count > 0) {
        countdownText.textContent = count;
      } else if (count === 0) {
        countdownText.textContent = 'GO!';
      } else {
        clearInterval(interval);
        countdownOverlay.classList.add('hidden');
        gameState = 'PLAYING';
      }
    }, 800);
  }

  function resetGameData() {
    score = 0;
    coins = 0;
    const config = diffConfig[difficulty];
    speed = config.baseSpeed;
    baseSpeed = config.baseSpeed;
    maxSpeed = config.maxSpeed;
    enemies = [];
    collectibles = [];
    particles = [];
    player.x = canvas.width / 2 - player.width / 2;
    player.y = canvas.height - player.height - 90;
    player.hasShield = false;
    powerupStatus.classList.add('hidden');
  }

  function pauseGame() {
    gameState = 'PAUSED';
    pauseOverlay.classList.remove('hidden');
  }

  function resumeGame() {
    pauseOverlay.classList.add('hidden');
    gameState = 'PLAYING';
  }

  function gameOver() {
    gameState = 'GAMEOVER';
    audio.playCrash();
    triggerExplosion(player.x + player.width / 2, player.y + player.height / 2, '#ff0055', 50);

    if (score > highScore) {
      highScore = score;
      localStorage.setItem('speed_racer_highscore', highScore);
      topHighScoreDisplay.textContent = highScore;
    }

    finalScoreDisplay.textContent = Math.floor(score);
    finalCoinsDisplay.textContent = coins;
    bestScoreDisplay.textContent = highScore;

    setTimeout(() => {
      switchScreen(gameScreen, gameoverScreen);
    }, 1000);
  }

  /* ==========================================================================
     6. Entity Spawning & Collisions
     ========================================================================== */
  const carColors = ['#ff0055', '#00f0ff', '#ffcc00', '#ff6600', '#9900ff'];

  function spawnEntities() {
    const config = diffConfig[difficulty];

    // Spawn Enemy Cars
    if (Math.random() < config.spawnRate) {
      const roadWidth = canvas.width * 0.7;
      const roadLeft = (canvas.width - roadWidth) / 2;
      const laneWidth = roadWidth / 3;
      const lane = Math.floor(Math.random() * 3);
      const enemyX = roadLeft + lane * laneWidth + (laneWidth - 40) / 2;

      // Avoid spawning directly overlapping enemies
      const overlapping = enemies.some(e => Math.abs(e.y) < 150 && Math.abs(e.x - enemyX) < 30);
      if (!overlapping) {
        enemies.push({
          x: enemyX,
          y: -100,
          width: 42,
          height: 72,
          color: carColors[Math.floor(Math.random() * carColors.length)],
          speedOffset: (Math.random() * 2 - 1) * config.enemySpeedMult
        });
      }
    }

    // Spawn Collectibles (Coins & Shield Powerups)
    if (Math.random() < 0.01) {
      const roadWidth = canvas.width * 0.7;
      const roadLeft = (canvas.width - roadWidth) / 2;
      const x = roadLeft + Math.random() * (roadWidth - 30);
      const isPowerup = Math.random() < 0.2; // 20% chance for Shield

      collectibles.push({
        x: x,
        y: -50,
        size: 24,
        type: isPowerup ? 'shield' : 'coin'
      });
    }
  }

  function triggerExplosion(x, y, color, count = 20) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x,
        y: y,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8,
        radius: Math.random() * 4 + 2,
        color: color,
        alpha: 1
      });
    }
  }

  function isColliding(a, b) {
    return a.x < b.x + (b.width || b.size) &&
           a.x + (a.width || a.size) > b.x &&
           a.y < b.y + (b.height || b.size) &&
           a.y + (a.height || a.size) > b.y;
  }

  /* ==========================================================================
     7. Rendering Helpers (Cars, Road, Powerups)
     ========================================================================== */
  function drawRoad() {
    const roadWidth = canvas.width * 0.7;
    const roadLeft = (canvas.width - roadWidth) / 2;

    // Grass / Shoulders
    ctx.fillStyle = '#0b1d13';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Asphalt Main Road
    ctx.fillStyle = '#161625';
    ctx.fillRect(roadLeft, 0, roadWidth, canvas.height);

    // Neon Road Borders
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(roadLeft - 4, 0, 4, canvas.height);
    ctx.fillRect(roadLeft + roadWidth, 0, 4, canvas.height);

    // Animated Lane Dividers
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 4;
    ctx.setLineDash([30, 30]);
    ctx.lineDashOffset = -roadOffset;

    const laneWidth = roadWidth / 3;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(roadLeft + i * laneWidth, 0);
      ctx.lineTo(roadLeft + i * laneWidth, canvas.height);
      ctx.stroke();
    }
    ctx.setLineDash([]); // Reset line dash
  }

  function drawCar(x, y, width, height, color, isPlayer = false) {
    ctx.save();
    ctx.translate(x, y);

    // Wheels
    ctx.fillStyle = '#111';
    ctx.fillRect(-3, 10, 6, 16);
    ctx.fillRect(width - 3, 10, 6, 16);
    ctx.fillRect(-3, height - 26, 6, 16);
    ctx.fillRect(width - 3, height - 26, 6, 16);

    // Main Body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 8);
    ctx.fill();

    // Roof & Windshield
    ctx.fillStyle = '#080810';
    ctx.fillRect(5, 18, width - 10, height - 36);

    // Headlights / Taillights
    if (isPlayer) {
      ctx.fillStyle = '#00f0ff'; // Front Headlights Glowing Cyan
      ctx.fillRect(4, 2, 8, 4);
      ctx.fillRect(width - 12, 2, 8, 4);
      ctx.fillStyle = '#ff0055'; // Rear Taillights Red
      ctx.fillRect(4, height - 5, 8, 3);
      ctx.fillRect(width - 12, height - 5, 8, 3);
    } else {
      ctx.fillStyle = '#ffff00'; // Enemy headlights yellow
      ctx.fillRect(4, height - 5, 8, 3);
      ctx.fillRect(width - 12, height - 5, 8, 3);
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(4, 2, 8, 4);
      ctx.fillRect(width - 12, 2, 8, 4);
    }

    // Player Shield Overlay Bubble
    if (isPlayer && player.hasShield) {
      ctx.strokeStyle = '#00ff88';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, height / 1.4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCollectibles() {
    collectibles.forEach(item => {
      ctx.save();
      ctx.translate(item.x, item.y);
      if (item.type === 'coin') {
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.arc(item.size / 2, item.size / 2, item.size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = 'bold 12px Rajdhani';
        ctx.fillText('$', item.size / 3, item.size / 1.3);
      } else if (item.type === 'shield') {
        ctx.fillStyle = '#00ff88';
        ctx.beginPath();
        ctx.arc(item.size / 2, item.size / 2, item.size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = 'bold 12px Rajdhani';
        ctx.fillText('🛡️', 2, item.size / 1.3);
      }
      ctx.restore();
    });
  }

  /* ==========================================================================
     8. Main Loop & Update Logic
     ========================================================================== */
  function update() {
    if (gameState !== 'PLAYING') return;

    // Boost & Speed dynamic calculations
    let currentMax = keys.Nitro ? maxSpeed * 1.4 : maxSpeed;
    if (keys.Nitro) {
      speed = Math.min(speed + 0.1, currentMax);
      // Spawn exhaust particles
      particles.push({
        x: player.x + player.width / 2 + (Math.random() * 10 - 5),
        y: player.y + player.height,
        vx: (Math.random() - 0.5) * 2,
        vy: Math.random() * 4 + 4,
        radius: Math.random() * 3 + 1,
        color: '#ff0055',
        alpha: 1
      });
    } else {
      speed = Math.min(speed + 0.002, maxSpeed); // Gradual speed up over time
    }

    // Scroll road background
    roadOffset = (roadOffset + speed) % 60;

    // Player Steer Movement
    const roadWidth = canvas.width * 0.7;
    const roadLeft = (canvas.width - roadWidth) / 2;

    if (keys.Left && player.x > roadLeft) {
      player.x -= 7;
    }
    if (keys.Right && player.x < roadLeft + roadWidth - player.width) {
      player.x += 7;
    }

    // Update Shield Timer
    if (player.hasShield) {
      player.shieldTimer -= 16; // Approx frame time in ms
      if (player.shieldTimer <= 0) {
        player.hasShield = false;
        powerupStatus.classList.add('hidden');
      }
    }

    // Update & Move Enemy Cars
    for (let i = enemies.length - 1; i >= 0; i--) {
      let enemy = enemies[i];
      enemy.y += speed + enemy.speedOffset;

      // Player Collision Check
      if (isColliding(player, enemy)) {
        if (player.hasShield) {
          // Shield absorbs hit
          player.hasShield = false;
          powerupStatus.classList.add('hidden');
          triggerExplosion(enemy.x, enemy.y, enemy.color, 20);
          enemies.splice(i, 1);
          audio.playCrash();
          continue;
        } else {
          gameOver();
          return;
        }
      }

      // Remove out of bounds enemies
      if (enemy.y > canvas.height + 100) {
        enemies.splice(i, 1);
      }
    }

    // Update & Move Collectibles
    for (let i = collectibles.length - 1; i >= 0; i--) {
      let item = collectibles[i];
      item.y += speed;

      if (isColliding(player, item)) {
        if (item.type === 'coin') {
          coins++;
          score += 50;
          audio.playCoin();
        } else if (item.type === 'shield') {
          player.hasShield = true;
          player.shieldTimer = 7000; // 7 Seconds Duration
          powerupStatus.classList.remove('hidden');
          audio.playPowerup();
        }
        collectibles.splice(i, 1);
        continue;
      }

      if (item.y > canvas.height + 50) {
        collectibles.splice(i, 1);
      }
    }

    // Spawn new obstacles / coins
    spawnEntities();

    // Increment Score & UI HUD
    score += speed * 0.05;
    scoreDisplay.textContent = Math.floor(score);
    coinDisplay.textContent = `🪙 ${coins}`;
    speedDisplay.textContent = `${Math.floor(speed * 12)} KM/H`;

    // Update Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      let p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.02;
      if (p.alpha <= 0) particles.splice(i, 1);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawRoad();

    // Draw Collectibles
    drawCollectibles();

    // Draw Enemies
    enemies.forEach(enemy => {
      drawCar(enemy.x, enemy.y, enemy.width, enemy.height, enemy.color, false);
    });

    // Draw Player Car
    drawCar(player.x, player.y, player.width, player.height, '#00f0ff', true);

    // Draw Explosion Particles
    particles.forEach(p => {
      ctx.save();
      ctx.globalAlpha = Math.max(p.alpha, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
  }

  // Start engine animation loop
  gameLoop();
});
