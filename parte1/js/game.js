(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const TILE = 45;
  const ROWS = 12;
  const LOGICAL_HEIGHT = ROWS * TILE; // 540
  let viewScale = 1;
  let logicalWidth = 960;
  let logicalHeight = 540;
  let worldOffsetY = 0;

  function resizeCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w;
    canvas.height = h;
    // Mantém os elementos em tamanho normal e eleva a base do chão para equilibrar céu/chão
    viewScale = h < LOGICAL_HEIGHT ? h / LOGICAL_HEIGHT : Math.min(1.25, Math.max(1, h / 820));
    logicalWidth = w / viewScale;
    logicalHeight = h / viewScale;
    worldOffsetY = Math.max(0, logicalHeight - LOGICAL_HEIGHT - 90);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  const GRAVITY = 1650;
  const MOVE_SPEED = 215;
  const JUMP_VY = -670;
  const MAX_FALL = 780;
  const SPRING_VY = -930; // impulso da mola (~5,8 blocos de altura)
  const SPRING_TOP = 16; // topo da mola dentro da célula (px)

  // Telas e botões
  const topControls = document.getElementById("top-controls");
  const screenMenu = document.getElementById("screen-menu");
  const screenPause = document.getElementById("screen-pause");
  const screenClear = document.getElementById("screen-level-clear");
  const screenGameOver = document.getElementById("screen-gameover");
  const screenVictory = document.getElementById("screen-victory");

  const btnPlay = document.getElementById("btn-play");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnRetryGame = document.getElementById("btn-retry-game");
  const btnGameOverMenu = document.getElementById("btn-gameover-menu");
  const btnPlayAgain = document.getElementById("btn-play-again");
  const btnVictoryMenu = document.getElementById("btn-victory-menu");
  const btnMenu = document.getElementById("btn-menu");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseMute = document.getElementById("btn-pause-mute");
  const sliderVolume = document.getElementById("slider-volume");
  const btnPauseMap = document.getElementById("btn-pause-map");
  const btnPauseFullscreen = document.getElementById("btn-pause-fullscreen");
  const btnPauseResume = document.getElementById("btn-pause-resume");

  const clearTitle = document.getElementById("clear-title");
  const clearStats = document.getElementById("clear-stats");
  const victoryStats = document.getElementById("victory-stats");

  // Estado global do jogo
  let gameState = "menu"; // "menu" | "playing" | "clear" | "gameover" | "victory"
  let selectedChar = "green";
  let currentLevelIdx = 0;
  let hp = 3;
  let totalCoinsCollected = 0;

  // Estado da fase atual
  let levelData = null;
  let grid = [];
  let mapCols = 0;
  let coins = [];
  let shields = [];
  let spikes = [];
  let enemies = [];
  let movingPlatforms = [];
  let springs = [];
  let levers = [];
  let decorations = [];
  let projectiles = [];
  let particles = [];
  let ramps = new Map();
  let goal = null;

  let levelCoins = 0;
  let levelTotalCoins = 10;
  let timeLeft = 100;
  let cameraX = 0;
  let animTime = 0;
  let lastTime = 0;
  let levelCacheCanvas = null;
  let levelCacheExtraRows = -1;

  const player = {
    x: 0,
    y: 0,
    w: 32,
    h: 38,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    hasShield: false,
    invulnTimer: 0,
    walkTimer: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dropThroughTimer: 0,
    ridePlat: null,
    springFlight: false,
  };

  const keys = {
    left: false,
    right: false,
    jump: false,
    down: false,
    shift: false,
    lastDir: 1,
    downPrev: false,
  };

  // Teclas físicas de direção ainda seguras (ArrowLeft/KeyA contam como "esquerda", etc.).
  // Regra do "último botão apertado manda": ao apertar uma direção enquanto a oposta está
  // segura, a oposta é descartada NA HORA e continua descartada mesmo depois que o botão
  // novo for solto — ela só volta a valer quando for solta e apertada de novo.
  const heldDirKeys = { left: new Set(), right: new Set() };
  function dirOfKeyEvent(e) {
    const c = e.code || "";
    const k = e.key || "";
    if (c === "ArrowLeft" || c === "KeyA" || k === "ArrowLeft" || k === "a" || k === "A") return "left";
    if (c === "ArrowRight" || c === "KeyD" || k === "ArrowRight" || k === "d" || k === "D") return "right";
    return null;
  }
  function keyIdOfEvent(e) {
    return e.code || e.key || "";
  }

  // ==================== CONTROLES ====================
  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", " "].includes(e.key) || e.code === "Space") {
      e.preventDefault();
    }
    if (document.activeElement && document.activeElement.tagName === "BUTTON") {
      document.activeElement.blur();
    }
    const dir = dirOfKeyEvent(e);
    if (dir) {
      const id = keyIdOfEvent(e);
      const own = heldDirKeys[dir];
      const alreadyHeld = own.has(id);
      own.add(id);
      if (!alreadyHeld && !e.repeat) {
        const other = dir === "left" ? "right" : "left";
        // Se havia outra tecla de direção segurada, ela deixa de ser considerada
        // (e não volta ao soltar esta aqui).
        keys[other] = false;
        keys[dir] = true;
        keys.lastDir = dir === "left" ? -1 : 1;
      }
    }
    if (e.code === "ArrowDown" || e.code === "KeyS" || e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      keys.down = true;
    }
    if (e.key === "Shift" || e.code === "ShiftLeft" || e.code === "ShiftRight" || e.shiftKey) {
      keys.shift = true;
    }
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
      if (!e.repeat) {
        player.jumpBufferTimer = 0.14;
      }
      keys.jump = true;
    }
    if ((e.code === "KeyR" || e.key === "r" || e.key === "R") && gameState === "playing") {
      loadLevel(currentLevelIdx);
    }
    if (e.code === "KeyM" || e.key === "m" || e.key === "M") {
      toggleMuteUI();
    }
    if (e.code === "Escape" || e.key === "Escape") {
      if (gameState === "playing") openPauseMenu();
      else if (gameState === "paused") closePauseMenu();
    }
  });

  window.addEventListener("keyup", (e) => {
    const dir = dirOfKeyEvent(e);
    if (dir) {
      const own = heldDirKeys[dir];
      own.delete(keyIdOfEvent(e));
      if (own.size === 0) keys[dir] = false;
    }
    if (e.code === "ArrowDown" || e.code === "KeyS" || e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      keys.down = false;
    }
    if (e.key === "Shift" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
      keys.shift = false;
    }
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW" || e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
      keys.jump = false;
    }
  });

  window.addEventListener("blur", () => {
    heldDirKeys.left.clear();
    heldDirKeys.right.clear();
    keys.left = false;
    keys.right = false;
    keys.jump = false;
    keys.down = false;
    keys.shift = false;
  });

  function showOverlay(overlay) {
    [screenMenu, screenPause, screenClear, screenGameOver, screenVictory].forEach((el) =>
      el.classList.remove("active")
    );
    if (overlay) overlay.classList.add("active");
    if (topControls) {
      topControls.style.display = gameState === "playing" ? "flex" : "none";
    }
  }

  function updateSoundUI() {
    const muted = Assets.isMuted();
    const vol = Math.round(Assets.getMasterVolume() * 100);
    btnPauseMute.textContent = muted || vol === 0 ? "🔇 Som: Mudo" : "🔊 Som: Ligado";
  }

  function toggleMuteUI() {
    Assets.toggleMute();
    updateSoundUI();
  }

  function openPauseMenu() {
    if (gameState !== "playing") return;
    gameState = "paused";
    showOverlay(screenPause);
  }

  function closePauseMenu() {
    if (gameState !== "paused") return;
    if (document.activeElement && document.activeElement.tagName === "BUTTON") {
      document.activeElement.blur();
    }
    gameState = "playing";
    showOverlay(null);
  }

  // Seleção de personagem
  document.querySelectorAll(".char-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".char-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedChar = btn.dataset.char;
      Assets.playSound("select", 0.45);
    });
  });

  // Botões de fase no menu
  document.querySelectorAll(".level-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.level);
      Assets.playSound("select", 0.5);
      startNewGame(idx);
    });
  });

  btnPlay.addEventListener("click", () => {
    Assets.playSound("select", 0.5);
    startNewGame(0);
  });

  btnNextLevel.addEventListener("click", () => {
    Assets.playSound("select", 0.5);
    if (currentLevelIdx + 1 < LEVELS.length) {
      loadLevel(currentLevelIdx + 1);
      gameState = "playing";
      showOverlay(null);
    }
  });

  btnRetryGame.addEventListener("click", () => {
    Assets.playSound("select", 0.5);
    hp = 3;
    loadLevel(currentLevelIdx);
    gameState = "playing";
    showOverlay(null);
  });

  btnPlayAgain.addEventListener("click", () => {
    Assets.playSound("select", 0.5);
    startNewGame(0);
  });

  [btnGameOverMenu, btnVictoryMenu, btnPauseMap].forEach((btn) => {
    btn.addEventListener("click", () => {
      Assets.playSound("select", 0.4);
      gameState = "menu";
      showOverlay(screenMenu);
    });
  });

  // Botões extras da tela de fase concluída (jogar de novo / voltar ao mapa)
  const btnClearRetry = document.getElementById("btn-clear-retry");
  const btnClearMap = document.getElementById("btn-clear-map");
  if (btnClearRetry) {
    btnClearRetry.addEventListener("click", () => {
      Assets.playSound("select", 0.4);
      loadLevel(currentLevelIdx);
      gameState = "playing";
      showOverlay(null);
    });
  }
  if (btnClearMap) {
    btnClearMap.addEventListener("click", () => {
      Assets.playSound("select", 0.4);
      gameState = "menu";
      showOverlay(screenMenu);
    });
  }

  btnMenu.addEventListener("click", () => {
    Assets.playSound("select", 0.4);
    openPauseMenu();
  });

  btnPauseResume.addEventListener("click", () => {
    Assets.playSound("select", 0.4);
    closePauseMenu();
  });

  btnPauseRestart.addEventListener("click", () => {
    Assets.playSound("select", 0.4);
    loadLevel(currentLevelIdx);
    gameState = "playing";
    showOverlay(null);
  });

  btnPauseMute.addEventListener("click", toggleMuteUI);

  btnPauseFullscreen.addEventListener("click", () => {
    Assets.playSound("select", 0.4);
    const wrapper = document.getElementById("game-wrapper");
    if (!document.fullscreenElement) {
      wrapper.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  });

  sliderVolume.addEventListener("input", (e) => {
    Assets.setMasterVolume(Number(e.target.value) / 100);
    updateSoundUI();
  });

  function startNewGame(startIdx) {
    if (document.activeElement && document.activeElement.tagName === "BUTTON") {
      document.activeElement.blur();
    }
    Assets.startMusic();
    hp = 3;
    totalCoinsCollected = 0;
    loadLevel(startIdx);
    gameState = "playing";
    showOverlay(null);
  }

  // ==================== CARREGAMENTO DA FASE ====================
  function loadLevel(idx) {
    currentLevelIdx = idx;
    levelData = LEVELS[idx];
    grid = levelData.map.map((row) => row.split(""));
    mapCols = grid[0].length;

    coins = [];
    shields = [];
    spikes = [];
    springs = (levelData.springs || []).map((s) => ({
      x: s.col * TILE,
      y: s.row * TILE,
      top: s.row * TILE + SPRING_TOP,
      anim: 0,
    }));
    levers = (levelData.levers || []).map((l) => ({
      x: l.col * TILE,
      y: l.row * TILE,
      platform: l.platform,
      on: false,
    }));
    projectiles = [];
    particles = [];
    goal = null;
    levelCoins = 0;
    timeLeft = levelData.timeLimit;
    Assets.setMusicSpeed(timeLeft, levelData.timeLimit);
    cameraX = 0;

    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.onGround = false;
    player.hasShield = false;
    player.invulnTimer = 0;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.dropThroughTimer = 0;
    player.ridePlat = null;
    player.springFlight = false;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < mapCols; c++) {
        const ch = grid[r][c];
        const wx = c * TILE;
        const wy = r * TILE;
        if (ch === "P") {
          player.x = wx + (TILE - player.w) / 2;
          player.y = wy + (TILE - player.h);
          grid[r][c] = ".";
        } else if (ch === "C") {
          coins.push({ x: wx + TILE / 2, y: wy + TILE / 2, r: 15, collected: false });
          grid[r][c] = ".";
        } else if (ch === "S") {
          shields.push({ x: wx + TILE / 2, y: wy + TILE / 2, r: 16, collected: false });
          grid[r][c] = ".";
        } else if (ch === "^") {
          spikes.push({ x: wx + 8, y: wy + TILE - 16, w: TILE - 16, h: 16, tileX: wx, tileY: wy });
          grid[r][c] = ".";
        } else if (ch === "F") {
          goal = { x: wx + 4, y: wy - TILE, w: TILE - 8, h: TILE * 2, tileX: wx, tileY: wy };
          grid[r][c] = ".";
        }
      }
    }

    levelTotalCoins = coins.length;

    enemies = levelData.enemies.map((e) => {
      const defaultSpeeds = {
        snail: 55,
        worm_normal: 65,
        worm_ring: 70,
        slime_normal: 75,
        slime_block: 78,
        slime_spike: 72,
        slime_fire: 90,
        ladybug: 82,
        mouse: 98,
      };
      const speed = e.speed || defaultSpeeds[e.type] || 75;
      const stationary = e.type === "frog" || e.type === "barnacle";
      const h = e.type === "frog" ? 30 : 32;
      const x0 = e.col * TILE + 6;
      const y0 = e.row * TILE + (TILE - h);
      return {
        type: e.type,
        x: x0,
        y: y0,
        w: 34,
        h,
        row: e.row,
        vx: stationary ? 0 : speed,
        vy: 0,
        dir: 1,
        onGround: true,
        jumping: false,
        fromX: null,
        tilt: 0,
        hopTimer: e.type === "frog" ? 1.0 : 0,
        turnTimer: 0,
        homeX: x0,
        homeY: y0,
        // Rota limitada (opcional): o inimigo vai e volta só entre minCol e maxCol.
        // Garante que cada mob tenha o seu próprio caminho e que nenhum chegue perto do spawn.
        patrolMinX: e.minCol != null ? e.minCol * TILE + 2 : null,
        patrolMaxX: e.maxCol != null ? (e.maxCol + 1) * TILE - 2 : null,
        route: Array.isArray(e.route) && e.route.length > 1 ? e.route.map((p) => ({ c: p.c, r: p.r })) : null,
        loopFrom: Array.isArray(e.route) && e.route.length > 1 ? Math.min(Math.max(e.loopFrom || 0, 0), e.route.length - 1) : 0,
        wp: Array.isArray(e.route) && e.route.length > 1 ? 1 % e.route.length : 0,
        shoots: Boolean(e.shoots),
        throwTimer: 1.2 + Math.random() * 1.1,
        throwAnim: 0,
        thrown: true,
        bob: Math.random() * Math.PI * 2,
      };
    });

    const leverControlled = new Set((levelData.levers || []).map((l) => l.platform));
    movingPlatforms = (levelData.movingPlatforms || []).map((p, pi) => {
      const tilesCount = p.widthTiles || p.tiles || 3;
      const axis = p.axis === "y" ? "y" : "x";
      return {
        axis,
        x: p.col * TILE,
        y: p.row * TILE,
        w: tilesCount * TILE,
        h: 24,
        tiles: tilesCount,
        minX: p.minCol !== undefined ? p.minCol * TILE : p.col * TILE,
        maxX: p.maxCol !== undefined ? p.maxCol * TILE : p.col * TILE,
        minY: p.minRow !== undefined ? p.minRow * TILE : p.row * TILE,
        maxY: p.maxRow !== undefined ? p.maxRow * TILE : p.row * TILE,
        speed: p.speed,
        dir: 1,
        dx: 0,
        dy: 0,
        active: !leverControlled.has(pi),
        pauseTimer: 0,
      };
    });

    decorations = (levelData.decorations || []).map((d) => ({
      type: d.type,
      x: d.col * TILE,
      y: d.row * TILE,
    }));

    // Calcula rampas automáticas entre degraus de 1 bloco
    ramps = new Map();
    const colTopArr = new Array(mapCols).fill(99);
    for (let c = 0; c < mapCols; c++) {
      for (let rr = 0; rr < ROWS; rr++) {
        if (grid[rr][c] === "#") {
          colTopArr[c] = rr;
          break;
        }
      }
    }
    const blockedRampCols = new Set();
    for (const sp of spikes) blockedRampCols.add(Math.round(sp.tileX / TILE));
    if (goal) {
      const gc = Math.round(goal.tileX / TILE);
      blockedRampCols.add(gc);
      blockedRampCols.add(gc + 1);
    }
    for (let c = 0; c < mapCols; c++) {
      const top = colTopArr[c];
      if (top >= 99 || top <= 0) continue;
      if (grid[top - 1][c] !== "." || blockedRampCols.has(c)) continue;
      const topL = c > 0 ? colTopArr[c - 1] : 99;
      const topR = c + 1 < mapCols ? colTopArr[c + 1] : 99;
      if (topL >= 99 || topR >= 99) continue; // Nunca coloca rampa direto na beira do buraco
      const up = topR === top - 1 && topL !== top - 1;
      const down = topL === top - 1 && topR !== top - 1;
      if (up) ramps.set(c, { row: top - 1, type: "up" });
      else if (down) ramps.set(c, { row: top - 1, type: "down" });
    }

    levelCacheCanvas = null;
    levelCacheExtraRows = -1;
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 70 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        size: 3 + Math.random() * 3,
      });
    }
  }

  // ==================== COLISÕES E FÍSICA ====================
  function isSolidTile(c, r) {
    if (r < 0 || r >= ROWS || c < 0 || c >= mapCols) return false;
    return grid[r][c] === "#";
  }

  function isOneWayTile(c, r) {
    if (r < 0 || r >= ROWS || c < 0 || c >= mapCols) return false;
    return grid[r][c] === "=";
  }

  function rectOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function insetRect(r, padX, padY) {
    return {
      x: r.x + padX,
      y: r.y + padY,
      w: Math.max(4, r.w - padX * 2),
      h: Math.max(4, r.h - padY * 2),
    };
  }

  function handleHazardHit(sourceX) {
    if (player.invulnTimer > 0) return;

    if (player.hasShield) {
      player.hasShield = false;
      player.invulnTimer = 1.4;
      player.vy = -340;
      player.vx = player.x + player.w / 2 < sourceX ? -180 : 180;
      Assets.playSound("shieldBreak", 0.65);
      spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#facc15", 16);
      return;
    }

    loseLifeAndReset();
  }

  function loseLifeAndReset() {
    hp -= 1;
    Assets.playSound("hurt", 0.65);
    if (hp <= 0) {
      hp = 0;
      gameState = "gameover";
      showOverlay(screenGameOver);
    } else {
      loadLevel(currentLevelIdx);
    }
  }

  // Barnacle: lança um projétil em arco mirando na posição do jogador
  function throwArcProjectile(en) {
    const sx = en.x + en.w / 2 + en.dir * 10;
    const sy = en.y + 6;
    const dx = player.x + player.w / 2 - sx;
    const dy = player.y + player.h / 2 - sy;
    const g = 900;
    const t = Math.max(0.55, Math.min(1.15, Math.hypot(dx, dy) / 300));
    projectiles.push({
      x: sx - 9,
      y: sy - 9,
      w: 18,
      h: 18,
      vx: dx / t,
      vy: (dy - 0.5 * g * t * t) / t,
      grav: g,
      spin: (dx >= 0 ? 1 : -1) * 5.5,
      angle: 0,
      life: 3.4,
      kind: "ball",
    });
  }

  // Superfície de rampa na posição horizontal worldX: { col, ramp, y } ou null
  function rampSurfaceAt(worldX) {
    const col = Math.floor(worldX / TILE);
    const ramp = ramps.get(col);
    if (!ramp) return null;
    const t = Math.max(0, Math.min(1, (worldX - col * TILE) / TILE));
    return { col, ramp, y: (ramp.type === "up" ? ramp.row + 1 - t : ramp.row + t) * TILE };
  }

  // Inclinação da superfície em (worldX, feetY): -45° numa rampa que sobe para a direita,
  // +45° numa que desce para a direita, 0 em piso reto (fora da rampa).
  function surfaceTiltAt(worldX, feetY) {
    const rs = rampSurfaceAt(worldX);
    if (!rs || Math.abs(feetY - rs.y) > 8) return 0;
    return rs.ramp.type === "up" ? -Math.PI / 4 : Math.PI / 4;
  }

  // ==================== SAPO ====================
  // Regras do sapo:
  //  - Ele SEMPRE se move pulando: não anda/desliza pelo chão nem por rampas.
  //  - As rotas passam só por chão/plataformas retas: quando há uma rampa no caminho, o pulo passa
  //    por cima dela e pousa em piso reto do outro lado.
  //  - O pulinho normal é sempre igual (mesma altura e mesma distância horizontal):
  //    HOP_VX / HOP_VY constantes, saindo e pousando apenas em chão ou plataforma reta.
  //  - Única exceção: subir para uma plataforma mais alta (2 a 4 linhas acima) usa o pulo
  //    balístico calculado para pousar exatamente nela.
  const FROG_G = 1500;
  const FROG_HOP_VX = 140;
  const FROG_HOP_VY = -470;
  const FROG_FOOT = 11; // meia largura das pegadas: (en.w - 12) / 2
  const FROG_WP_TOL = 0.78 * TILE;
  const FROG_W = 34;
  const FROG_H = 30;
  const FROG_PLAT_EXTRA = 28; // sobra de altura do pulo para plataforma
  const FROG_PLAT_MAX_DX = 4.5 * TILE;
  const FROG_PLAT_MAX_VX = 345;

  function frogFootCols(cxPx) {
    return [Math.floor((cxPx - FROG_FOOT) / TILE), Math.floor((cxPx + FROG_FOOT) / TILE)];
  }

  // Espinhos apoiados na superfície `row` (ficam na linha de tiles row-1) que encostam nas pegadas
  function frogSpikeAt(cxPx, row) {
    const l = cxPx - FROG_FOOT;
    const r = cxPx + FROG_FOOT;
    return spikes.some(
      (sp) => Math.floor(sp.tileY / TILE) === row - 1 && sp.x < r && sp.x + sp.w > l
    );
  }

  // Simula o arco do pulinho padrão (mesmo impulso/altura) saindo de cxPx na linha `row` em `dir`,
  // usando a mesma física do sapo. Retorna ok=true só se o pouso for num piso reto (chão ou
  // plataforma), sem pousar em rampa, espinho, buraco ou na beirada sem apoio.
  function frogSimulateHop(cxPx, row, dir) {
    const dt = 1 / 60;
    let x = cxPx - FROG_W / 2;
    let feet = row * TILE;
    let vx = dir * FROG_HOP_VX;
    let vy = FROG_HOP_VY;
    for (let i = 0; i < 112; i++) {
      // Horizontal (mesma colisão de parede do updateFrog; degrau de rampa não entra aqui)
      if (vx !== 0) {
        const nextX = x + vx * dt;
        const d = vx > 0 ? 1 : -1;
        const leadCol = Math.floor((nextX + (d > 0 ? FROG_W : 0) + d * 0.01) / TILE);
        const topRow = Math.floor((feet - FROG_H + 2) / TILE);
        const botRow = Math.floor((feet - 2) / TILE);
        let blocked = nextX < 2 || nextX + FROG_W > mapCols * TILE - 2;
        for (let r = topRow; !blocked && r <= botRow; r++) {
          if (isSolidTile(leadCol, r)) blocked = true;
        }
        if (blocked) vx = 0;
        else x = nextX;
      }
      const cx = x + FROG_W / 2;
      const prevFeet = feet;
      vy = Math.min(820, vy + FROG_G * dt);
      feet += vy * dt;
      if (vy < 0) continue;

      // Pouso em rampa?
      const rs = rampSurfaceAt(cx);
      if (rs && feet >= rs.y - 8 && prevFeet <= rs.y + 16) return { ok: false, why: "ramp" };

      const bRow = Math.floor(feet / TILE);
      const fl = Math.floor((x + 6) / TILE);
      const fr = Math.floor((x + FROG_W - 6) / TILE);
      let landRow = -1;
      for (let c = fl; c <= fr; c++) {
        if (isSolidTile(c, bRow)) {
          landRow = bRow;
          break;
        }
      }
      if (landRow < 0 && prevFeet <= bRow * TILE + 8) {
        for (let c = fl; c <= fr; c++) {
          if (isOneWayTile(c, bRow)) {
            landRow = bRow;
            break;
          }
        }
      }
      if (landRow < 0) continue;

      // Pouso limpo: todas as colunas das pegadas com piso reto na linha de pouso,
      // sem encostar em rampa nem espinho.
      for (let c = fl; c <= fr; c++) {
        const rp = ramps.get(c);
        if (rp && rp.row <= landRow && rp.row + 1 >= landRow) return { ok: false, why: "ramp" };
        if (!(isSolidTile(c, landRow) || isOneWayTile(c, landRow))) return { ok: false, why: "edge" };
      }
      if (frogSpikeAt(cx, landRow)) return { ok: false, why: "spike" };
      return { ok: true, landX: cx, landRow: landRow };
    }
    return { ok: false, why: "none" };
  }

  function frogStandardHop(en, dir, cxPx) {
    en.vx = dir * FROG_HOP_VX;
    en.vy = FROG_HOP_VY;
    en.onGround = false;
    en.jumping = true;
    en.fromX = cxPx;
    en.hopTimer = 0.35;
  }

  // Tempo de voo do pulo para plataforma usando a mesma integração do jogo (passo de 1/60 s),
  // para o sapo pousar exatamente no ponto alvo da plataforma.
  function frogPlatformAirT(up, jumpV) {
    const dt = 1 / 60;
    let vy = -jumpV;
    let y = 0;
    const target = -up * TILE;
    for (let n = 1; n <= 120; n++) {
      vy += FROG_G * dt;
      y += vy * dt;
      if (vy >= 0 && y >= target) return n * dt;
    }
    return Math.sqrt((2 * (up * TILE + FROG_PLAT_EXTRA)) / FROG_G);
  }

  function frogPlatformJump(en, dx, up, cxPx) {
    const rise = up * TILE + FROG_PLAT_EXTRA;
    const jumpV = Math.sqrt(2 * FROG_G * rise);
    const airT = frogPlatformAirT(up, jumpV);
    en.vy = -jumpV;
    en.vx = Math.max(-FROG_PLAT_MAX_VX, Math.min(FROG_PLAT_MAX_VX, dx / airT));
    en.onGround = false;
    en.jumping = true;
    en.fromX = cxPx;
    en.hopTimer = 0.35;
  }

  function updateFrog(en, dt) {
    // ---------- Física: horizontal (com colisão nas paredes; o degrau no topo de uma rampa não bloqueia) ----------
    if (en.vx !== 0) {
      const nextX = en.x + en.vx * dt;
      const d = en.vx > 0 ? 1 : -1;
      const leadCol = Math.floor((nextX + (d > 0 ? en.w : 0) + d * 0.01) / TILE);
      const topRow = Math.floor((en.y + 2) / TILE);
      const botRow = Math.floor((en.y + en.h - 2) / TILE);
      let blocked = nextX < 2 || nextX + en.w > mapCols * TILE - 2;
      // Rampa que chega ao topo do bloco à frente: esse degrau faz parte da subida da rampa
      const rampToStep = d > 0 ? ramps.get(leadCol - 1) : ramps.get(leadCol + 1);
      const stepTopRow = rampToStep
        ? (d > 0
            ? (rampToStep.type === "up" ? rampToStep.row : -1)
            : (rampToStep.type === "down" ? rampToStep.row : -1))
        : -1;
      for (let r = topRow; !blocked && r <= botRow; r++) {
        if (isSolidTile(leadCol, r) && !(stepTopRow >= 0 && r === stepTopRow)) blocked = true;
      }
      if (blocked) {
        en.vx = 0;
        en.dir *= -1;
        if (en.onGround) en.hopTimer = Math.min(en.hopTimer, 0.12);
      } else {
        en.x = nextX;
      }
    }

    // ---------- Física: vertical (gravidade + pouso em rampa, chão sólido ou plataforma "=") ----------
    const prevBottom = en.y + en.h;
    en.vy = Math.min(820, en.vy + FROG_G * dt);
    en.y += en.vy * dt;
    let landed = false;

    if (en.vy >= 0) {
      // Pouso em rampa: acompanha a superfície inclinada (sobe e desce junto com o terreno)
      const rSurf = rampSurfaceAt(en.x + en.w / 2);
      if (rSurf && en.y + en.h >= rSurf.y - 8 && prevBottom <= rSurf.y + 16) {
        en.y = rSurf.y - en.h;
        en.vy = 0;
        en.vx = 0;
        landed = true;
      }
      if (!landed) {
        const bRow = Math.floor((en.y + en.h) / TILE);
        const fl = Math.floor((en.x + 6) / TILE);
        const fr = Math.floor((en.x + en.w - 6) / TILE);
        for (let c = fl; c <= fr; c++) {
          if (isSolidTile(c, bRow)) {
            en.y = bRow * TILE - en.h;
            en.vy = 0;
            en.vx = 0;
            landed = true;
            break;
          }
        }
        if (!landed && prevBottom <= bRow * TILE + 8) {
          for (let c = fl; c <= fr; c++) {
            if (isOneWayTile(c, bRow)) {
              en.y = bRow * TILE - en.h;
              en.vy = 0;
              en.vx = 0;
              landed = true;
              break;
            }
          }
        }
      }
    } else {
      const tRow = Math.floor(en.y / TILE);
      const fl = Math.floor((en.x + 6) / TILE);
      const fr = Math.floor((en.x + en.w - 6) / TILE);
      for (let c = fl; c <= fr; c++) {
        if (isSolidTile(c, tRow)) {
          en.y = (tRow + 1) * TILE;
          en.vy = 0;
          break;
        }
      }
    }

    // Caiu num buraco: volta ao ponto inicial (e recomeça a rota do começo)
    if (en.y > LOGICAL_HEIGHT + 60) {
      en.x = en.homeX;
      en.y = en.homeY;
      en.vx = 0;
      en.vy = 0;
      en.onGround = true;
      en.jumping = false;
      en.fromX = null;
      en.dir = 1;
      en.wp = en.route && en.route.length > 1 ? 1 % en.route.length : 0;
      en.hopTimer = 1.0;
      return;
    }

    const wasOnGround = en.onGround;
    if (landed) {
      en.onGround = true;
      if (!wasOnGround) {
        // O sapo descansa 1 segundo no chão antes do próximo pulo
        en.hopTimer = 1.0;
        en.jumping = false;
      }
    } else {
      en.onGround = false;
    }
    if (!en.onGround) return;

    // ---------- Parado: aguarda o descanso ----------
    en.hopTimer -= dt;
    if (en.hopTimer > 0) return;

    const cxPx = en.x + en.w / 2;
    const feetY = en.y + en.h;
    const curRow = Math.round(feetY / TILE);

    // ---------- Alvo: rota fixa ou patrulha simples ----------
    let targetX;
    let targetRow;
    let wp = null;
    if (en.route && en.route.length > 1) {
      // Avança os pontos já alcançados: perto na horizontal (mesma altura) ou atravessados no último pulo
      const fromX = en.fromX;
      for (let guard = 0; guard < en.route.length; guard++) {
        const cur = en.route[en.wp];
        const tx = cur.c * TILE;
        const sameRow = Math.abs(feetY - cur.r * TILE) <= 6;
        const near = Math.abs(cxPx - tx) <= FROG_WP_TOL;
        const crossed = fromX != null && Math.min(fromX, cxPx) <= tx && Math.max(fromX, cxPx) >= tx;
        if (sameRow && (near || crossed)) {
          // Ao chegar no último ponto, volta para o início do ciclo (loopFrom; 0 = nascimento)
          en.wp = en.wp + 1 >= en.route.length ? en.loopFrom : en.wp + 1;
        } else {
          break;
        }
      }
      en.fromX = null;
      wp = en.route[en.wp];
      targetX = wp.c * TILE;
      targetRow = wp.r;
    } else {
      targetRow = curRow;
      targetX = cxPx + (en.dir || 1) * 4 * TILE;
    }

    const dx = targetX - cxPx;
    const dirTo = Math.abs(dx) > 1 ? (dx > 0 ? 1 : -1) : en.dir || 1;
    en.dir = dirTo;

    // ---------- Em piso reto (chão ou plataforma): só se move pulando ----------
    // 1) Vai subir para uma plataforma mais alta (2 a 4 linhas): único pulo com altura/direção próprias
    if (wp && targetRow < curRow) {
      const up = curRow - targetRow;
      if (up >= 2 && up <= 4 && Math.abs(dx) <= FROG_PLAT_MAX_DX) {
        const tCol = Math.round(wp.c);
        let hasPlat = false;
        for (let c = tCol - 1; c <= tCol + 1 && !hasPlat; c++) {
          if (isOneWayTile(c, wp.r)) hasPlat = true;
        }
        if (hasPlat) {
          frogPlatformJump(en, dx, up, cxPx);
          return;
        }
      }
    }

    // 2) Pulinho padrão na direção do alvo: a simulação confere que o arco pousa em piso reto
    //    (pode passar por cima de uma rampa, mas nunca pousa nela).
    const hop = frogSimulateHop(cxPx, curRow, dirTo);
    if (hop.ok) {
      frogStandardHop(en, dirTo, cxPx);
      return;
    }

    // 3) Se o pulo na direção do alvo não tem pouso reto, tenta pular para o lado oposto
    //    (ele nunca desliza pelo chão: ou pula, ou espera parado um instante)
    const hopOpp = frogSimulateHop(cxPx, curRow, -dirTo);
    if (hopOpp.ok) {
      frogStandardHop(en, -dirTo, cxPx);
      return;
    }

    // 4) Sem pouso possível para nenhum lado: espera um instante; sem rota, vira
    if (!en.route) en.dir = -dirTo;
    en.hopTimer = 0.3;
  }

  function update(dt) {
    animTime += dt;
    if (gameState !== "playing") return;

    // Timer de 60 segundos + acelera música conforme o tempo acaba
    timeLeft -= dt;
    Assets.setMusicSpeed(timeLeft, levelData.timeLimit);
    if (timeLeft <= 0) {
      timeLeft = 0;
      loseLifeAndReset();
      return;
    }

    if (player.invulnTimer > 0) {
      player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    }

    // 1. Atualiza plataformas móveis (horizontais e elevadores verticais; algumas só andam após a alavanca)
    for (const plat of movingPlatforms) {
      const prevX = plat.x;
      const prevY = plat.y;
      if (plat.active) {
        if (plat.pauseTimer > 0) {
          // Pausa curta nas pontas (dá tempo de embarcar/descer com calma)
          plat.pauseTimer = Math.max(0, plat.pauseTimer - dt);
        } else if (plat.axis === "y") {
          plat.y += plat.speed * plat.dir * dt;
          if (plat.y >= plat.maxY) {
            plat.y = plat.maxY;
            plat.dir = -1;
            plat.pauseTimer = 0.55;
          } else if (plat.y <= plat.minY) {
            plat.y = plat.minY;
            plat.dir = 1;
            plat.pauseTimer = 0.55;
          }
        } else {
          plat.x += plat.speed * plat.dir * dt;
          if (plat.x >= plat.maxX) {
            plat.x = plat.maxX;
            plat.dir = -1;
            plat.pauseTimer = 0.55;
          } else if (plat.x <= plat.minX) {
            plat.x = plat.minX;
            plat.dir = 1;
            plat.pauseTimer = 0.55;
          }
        }
      }
      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;
    }

    // Quem está em cima de uma plataforma móvel acompanha o movimento (inclusive vertical)
    if (player.ridePlat) {
      const plat = player.ridePlat;
      const overlapX = player.x + player.w - 10 > plat.x && player.x + 10 < plat.x + plat.w;
      if (overlapX && player.onGround && Math.abs(player.y + player.h - (plat.y - plat.dy)) <= 4) {
        player.y = plat.y - player.h;
        if (plat.dx !== 0) player.x += plat.dx;
        if (plat.dy !== 0) player.vy = 0;
      } else if (!overlapX) {
        player.ridePlat = null;
      }
    }

    // 2. Input do jogador (última tecla pressionada tem prioridade)
    let moveDir = 0;
    if (keys.left && keys.right) {
      moveDir = keys.lastDir;
    } else if (keys.left) {
      moveDir = -1;
    } else if (keys.right) {
      moveDir = 1;
    }

    if (moveDir !== 0) {
      player.vx = moveDir * MOVE_SPEED;
      player.facing = moveDir;
    } else {
      player.vx = 0;
    }

    if (player.onGround) {
      player.coyoteTimer = 0.12;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);

    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = JUMP_VY;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      Assets.playSound("jump", 0.5);
    }

    // Descer de plataformas no ar (=) pressionando apenas Baixo
    if (player.dropThroughTimer > 0) {
      player.dropThroughTimer = Math.max(0, player.dropThroughTimer - dt);
    }
    const downJustPressed = keys.down && !keys.downPrev;
    keys.downPrev = keys.down;
    if (player.onGround && downJustPressed) {
      const standRow = Math.floor((player.y + player.h + 2) / TILE);
      const fl = Math.floor((player.x + 10) / TILE);
      const fr = Math.floor((player.x + player.w - 10) / TILE);
      let onOneWay = false;
      for (let c = fl; c <= fr; c++) {
        if (isOneWayTile(c, standRow)) {
          onOneWay = true;
          break;
        }
      }
      if (onOneWay) {
        player.dropThroughTimer = 0.22;
        player.y += 4;
        player.onGround = false;
        // Cancela o "coyote time": não deve ser possível pular no meio da descida
        player.coyoteTimer = 0;
      }
    }

    // Gravidade natural e fluida (sem flutuar na subida; soltar Espaço cedo curva suave para baixo)
    let grav = GRAVITY;
    if (!keys.jump && player.vy < -160 && !player.springFlight) {
      grav = GRAVITY * 2.2;
    }
    player.vy = Math.min(MAX_FALL, player.vy + grav * dt);
    if (player.springFlight && player.vy >= 0) player.springFlight = false;

    // 3. Movimento horizontal + colisão com tiles
    player.x += player.vx * dt;
    if (player.x < 0) player.x = 0;
    if (player.x + player.w > mapCols * TILE) player.x = mapCols * TILE - player.w;

    const topRow = Math.floor((player.y + 4) / TILE);
    const bottomRow = Math.floor((player.y + player.h - 4) / TILE);
    if (player.vx > 0) {
      const rightCol = Math.floor((player.x + player.w - 1) / TILE);
      for (let r = topRow; r <= bottomRow; r++) {
        if (isSolidTile(rightCol, r)) {
          const prevRamp = ramps.get(rightCol - 1);
          if (prevRamp && prevRamp.type === "up" && prevRamp.row === r) continue;
          player.x = rightCol * TILE - player.w;
          break;
        }
      }
    } else if (player.vx < 0) {
      const leftCol = Math.floor(player.x / TILE);
      for (let r = topRow; r <= bottomRow; r++) {
        if (isSolidTile(leftCol, r)) {
          const nextRamp = ramps.get(leftCol + 1);
          if (nextRamp && nextRamp.type === "down" && nextRamp.row === r) continue;
          player.x = (leftCol + 1) * TILE;
          break;
        }
      }
    }

    // 4. Movimento vertical + colisão com tiles e plataformas móveis
    const prevBottom = player.y + player.h;
    player.y += player.vy * dt;
    player.onGround = false;

    const leftCol = Math.floor((player.x + 2) / TILE);
    const rightCol = Math.floor((player.x + player.w - 2) / TILE);
    const feetLeftCol = Math.floor((player.x + 10) / TILE);
    const feetRightCol = Math.floor((player.x + player.w - 10) / TILE);

    if (player.vy >= 0) {
      const bRow = Math.floor((player.y + player.h) / TILE);
      for (let c = feetLeftCol; c <= feetRightCol; c++) {
        if (isSolidTile(c, bRow)) {
          player.y = bRow * TILE - player.h;
          player.vy = 0;
          player.onGround = true;
          player.ridePlat = null;
          player.springFlight = false;
          break;
        }
      }

      // Plataformas no ar (=): permitem subir de baixo para cima e descer com Baixo
      if (!player.onGround && player.dropThroughTimer <= 0) {
        const platTopY = bRow * TILE;
        if (prevBottom <= platTopY + 10) {
          for (let c = feetLeftCol; c <= feetRightCol; c++) {
            if (isOneWayTile(c, bRow)) {
              player.y = platTopY - player.h;
              player.vy = 0;
              player.onGround = true;
              player.ridePlat = null;
              player.springFlight = false;
              break;
            }
          }
        }
      }

      // Colisão com plataformas móveis (pousa em cima e é carregado!)
      if (!player.onGround) {
        for (const plat of movingPlatforms) {
          const overlapX = player.x + player.w - 10 > plat.x && player.x + 10 < plat.x + plat.w;
          const crossedTop = prevBottom <= plat.y + 10 && player.y + player.h >= plat.y;
          if (overlapX && crossedTop) {
            const wasRiding = player.ridePlat === plat;
            player.y = plat.y - player.h;
            player.vy = 0;
            player.onGround = true;
            player.ridePlat = plat;
            player.springFlight = false;
            // No primeiro quadro em cima da plataforma acompanha o deslocamento dela;
            // nos seguintes quem carrega é o bloco de cima (evita carregar duas vezes)
            if (!wasRiding) player.x += plat.dx;
            break;
          }
        }
      }
      // Colisão com rampas suaves entre degraus
      const centerX = player.x + player.w / 2;
      const rampCol = Math.floor(centerX / TILE);
      const ramp = ramps.get(rampCol);
      if (ramp) {
        const t = Math.max(0, Math.min(1, (centerX - rampCol * TILE) / TILE));
        const rampY = ramp.type === "up" ? (ramp.row + 1 - t) * TILE : (ramp.row + t) * TILE;
        if (player.y + player.h >= rampY - 8 && prevBottom <= (ramp.row + 1) * TILE + 14) {
          player.y = rampY - player.h;
          player.vy = 0;
          player.onGround = true;
          player.ridePlat = null;
          player.springFlight = false;
        }
      }
    } else if (player.vy < 0) {
      const tRow = Math.floor(player.y / TILE);
      for (let c = leftCol; c <= rightCol; c++) {
        if (isSolidTile(c, tRow)) {
          player.y = (tRow + 1) * TILE;
          player.vy = 0;
          Assets.playSound("bump", 0.35);
          break;
        }
      }
    }
    if (!player.onGround) player.ridePlat = null;

    if (Math.abs(player.vx) > 10 && player.onGround) {
      player.walkTimer += dt * 8;
    } else {
      player.walkTimer = 0;
    }

    // 5. Cair em buraco
    if (player.y > LOGICAL_HEIGHT + 40) {
      loseLifeAndReset();
      return;
    }

    // 6. Coletar moedas
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    for (const coin of coins) {
      if (coin.collected) continue;
      const dist = Math.hypot(px - coin.x, py - coin.y);
      if (dist < 28) {
        coin.collected = true;
        levelCoins += 1;
        totalCoinsCollected += 1;
        Assets.playSound("coin", 0.18);
        spawnParticles(coin.x, coin.y, "#fbbf24", 8);
      }
    }

    // 7. Coletar escudo (estrela)
    for (const sh of shields) {
      if (sh.collected) continue;
      const dist = Math.hypot(px - sh.x, py - sh.y);
      if (dist < 30) {
        sh.collected = true;
        player.hasShield = true;
        Assets.playSound("shield", 0.65);
        spawnParticles(sh.x, sh.y, "#38bdf8", 12);
      }
    }

    // 7b. Molas: quicam o jogador para cima ao pisar/encostar nelas
    for (const sp of springs) {
      if (sp.anim > 0) sp.anim = Math.max(0, sp.anim - dt);
      const overlapX = player.x + player.w - 4 > sp.x + 6 && player.x + 4 < sp.x + TILE - 6;
      const feet = player.y + player.h;
      if (player.vy >= 0 && overlapX && feet >= sp.top - 2 && feet <= sp.y + TILE + 8) {
        player.y = sp.top - player.h;
        player.vy = SPRING_VY;
        player.onGround = false;
        player.ridePlat = null;
        player.springFlight = true;
        player.coyoteTimer = 0;
        sp.anim = 0.28;
        Assets.playSound("jump", 0.6);
        spawnParticles(sp.x + TILE / 2, sp.top, "#38bdf8", 8);
      }
    }

    // 7c. Alavancas: encostar ativa (uma vez) a plataforma móvel ligada a ela
    for (const lv of levers) {
      if (lv.on) continue;
      if (
        player.x + player.w - 6 > lv.x + 4 &&
        player.x + 6 < lv.x + TILE - 4 &&
        player.y + player.h > lv.y + 4 &&
        player.y < lv.y + TILE
      ) {
        lv.on = true;
        const plat = movingPlatforms[lv.platform];
        if (plat) plat.active = true;
        Assets.playSound("select", 0.5);
        spawnParticles(lv.x + TILE / 2, lv.y + TILE / 2, "#f87171", 10);
      }
    }

    // 8. Espinhos (caixa de dano justa, só quando encostar mesmo)
    const playerHitbox = insetRect(player, 8, 6);
    const playerMobHitbox = insetRect(player, 2, 2);
    for (const sp of spikes) {
      if (rectOverlap(playerHitbox, sp)) {
        handleHazardHit(sp.x + sp.w / 2);
        if (gameState !== "playing") return;
      }
    }

    // 9. Inimigos
    for (const en of enemies) {
      // Corpo inclinado acompanhando a rampa em que o inimigo está (±45°), voltando suave ao reto
      const wantTilt = surfaceTiltAt(en.x + en.w / 2, en.y + en.h);
      en.tilt += (wantTilt - en.tilt) * Math.min(1, dt * 14);
      if (en.type === "barnacle") {
        en.throwTimer -= dt;
        const dx = player.x + player.w / 2 - (en.x + en.w / 2);
        const dy = player.y + player.h / 2 - (en.y + en.h / 2);
        if (Math.abs(dx) > 6) en.dir = dx > 0 ? 1 : -1;
        if (en.throwAnim > 0) {
          en.throwAnim -= dt;
          if (en.throwAnim <= 0.16 && !en.thrown) {
            en.thrown = true;
            throwArcProjectile(en);
          }
          if (en.throwAnim < 0) en.throwAnim = 0;
        } else if (en.throwTimer <= 0 && Math.abs(dx) < 460 && Math.abs(dy) < 220) {
          en.throwTimer = 2.4 + Math.random() * 0.6;
          en.throwAnim = 0.44;
          en.thrown = false;
        }
      } else if (en.type === "frog") {
        // Sapo: caminha nas rampas, pula em piso reto e sobe para as plataformas flutuantes (=)
        updateFrog(en, dt);
      } else {
        // Pausa suave ao virar na borda/parede
        if (en.turnTimer > 0) {
          en.turnTimer -= dt;
          if (en.turnTimer < 0) en.turnTimer = 0;
          continue;
        }

        // Demais inimigos patrulham sobre os blocos e sobem/descem rampas suavemente
        const nextX = en.x + en.vx * en.dir * dt;
        const centerX = nextX + en.w / 2;
        const centerCol = Math.floor(centerX / TILE);
        const curRamp = ramps.get(centerCol);
        const leadX = en.dir > 0 ? nextX + en.w : nextX;
        const leadCol = Math.floor(leadX / TILE);
        const bodyRow = en.row;
        const groundRow = en.row + 1;

        const leadRamp = ramps.get(leadCol);
        const hasGroundAhead =
          isSolidTile(leadCol, groundRow) ||
          isOneWayTile(leadCol, groundRow) ||
          Boolean(leadRamp && (leadRamp.row === bodyRow || leadRamp.row === groundRow));
        const isRampStepWall =
          (curRamp && curRamp.type === "up" && curRamp.row === bodyRow && en.dir > 0) ||
          (curRamp && curRamp.type === "down" && curRamp.row === bodyRow && en.dir < 0);
        const hasWallAhead = isSolidTile(leadCol, bodyRow) && !isRampStepWall;
        const hasSpikeAhead = spikes.some(
          (sp) => Math.floor((sp.tileX + 4) / TILE) === leadCol && Math.floor(sp.tileY / TILE) === bodyRow
        );
        // Limites da rota própria do mob (se houver): vira ao chegar em minCol/maxCol
        const hitPatrolMin = en.patrolMinX != null && en.dir < 0 && nextX < en.patrolMinX;
        const hitPatrolMax = en.patrolMaxX != null && en.dir > 0 && nextX + en.w > en.patrolMaxX;

        if (leadX < 0 || leadCol >= mapCols || !hasGroundAhead || hasWallAhead || hasSpikeAhead || hitPatrolMin || hitPatrolMax) {
          en.dir *= -1;
          en.turnTimer = 0.22;
        } else {
          en.x = nextX;
          if (curRamp) {
            const t = Math.max(0, Math.min(1, (centerX - centerCol * TILE) / TILE));
            const rampY = curRamp.type === "up" ? (curRamp.row + 1 - t) * TILE : (curRamp.row + t) * TILE;
            en.y = rampY - en.h;
            en.row = Math.floor((en.y + en.h - 2) / TILE);
          } else {
            // Mantém alinhado no topo do chão sólido ou plataforma "="
            let floorRow = en.row + 1;
            if (!isSolidTile(centerCol, floorRow) && !isOneWayTile(centerCol, floorRow)) {
              if (isSolidTile(centerCol, floorRow + 1) || isOneWayTile(centerCol, floorRow + 1)) {
                floorRow += 1;
              } else if (isSolidTile(centerCol, floorRow - 1) || isOneWayTile(centerCol, floorRow - 1)) {
                floorRow -= 1;
              }
            }
            en.row = floorRow - 1;
            en.y = floorRow * TILE - en.h;
          }
        }
      }

      const enHitbox = insetRect(en, 1, 2);
      if (rectOverlap(playerMobHitbox, enHitbox)) {
        handleHazardHit(en.x + en.w / 2);
        if (gameState !== "playing") return;
      }
    }

    // 9b. Projéteis dos inimigos (retos ou em arco, com gravidade)
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      if (pr.grav) pr.vy += pr.grav * dt;
      pr.x += pr.vx * dt;
      pr.y += (pr.vy || 0) * dt;
      pr.life -= dt;
      if (pr.spin) pr.angle = (pr.angle || 0) + pr.spin * dt;
      const prCol = Math.floor((pr.x + pr.w / 2) / TILE);
      const prRow = Math.floor((pr.y + pr.h / 2) / TILE);
      if (pr.life <= 0 || pr.y > LOGICAL_HEIGHT + 60 || isSolidTile(prCol, prRow)) {
        projectiles.splice(i, 1);
        continue;
      }
      if (rectOverlap(playerHitbox, pr)) {
        projectiles.splice(i, 1);
        handleHazardHit(pr.x + pr.w / 2);
        if (gameState !== "playing") return;
      }
    }

    // 10. Bandeira de saída
    if (goal && rectOverlap(player, goal)) {
      Assets.playSound("win", 0.7);
      if (currentLevelIdx + 1 < LEVELS.length) {
        gameState = "clear";
        clearTitle.textContent = `${levelData.worldName} — ${levelData.name}`;
        clearStats.textContent = `Moedas: ${levelCoins}/${levelTotalCoins} • Tempo restante: ${Math.ceil(timeLeft)}s • Vidas: ${hp}/3`;
        showOverlay(screenClear);
      } else {
        gameState = "victory";
        victoryStats.textContent = `Você concluiu todas as 4 fases com ${hp} vida(s) e ${totalCoinsCollected} moedas coletadas!`;
        showOverlay(screenVictory);
      }
    }

    // 11. Partículas
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // 12. Câmera suave (independente de FPS)
    let targetCamX = player.x + player.w / 2 - logicalWidth * 0.4;
    const maxCamX = Math.max(0, mapCols * TILE - logicalWidth);
    const clampedTarget = Math.max(0, Math.min(maxCamX, targetCamX));
    cameraX += (clampedTarget - cameraX) * (1 - Math.exp(-10 * dt));
  }

  // ==================== RENDERIZAÇÃO ====================

  // Desenha uma fatia vertical de um tile de líquido, repetindo horizontalmente
  // quando a fatia cruza a borda da textura (scroll contínuo sem emendas).
  function drawLiquidSlice(img, srcX, srcW, destX, destY, destW, destH) {
    const iw = img.width;
    const scale = destW / srcW;
    let sx = ((srcX % iw) + iw) % iw;
    let remaining = srcW;
    let offset = 0;
    while (remaining > 0.001) {
      const part = Math.min(remaining, iw - sx);
      ctx.drawImage(
        img,
        sx, 0, part, img.height,
        destX + offset * scale, destY, part * scale + 0.35, destH
      );
      remaining -= part;
      offset += part;
      sx = 0;
    }
  }

  // Deslocamento vertical da onda (onda principal + ondulações secundárias viajando em direções diferentes)
  function liquidWaveOffset(worldX, t, phase, speedMul, ampMul) {
    return (
      Math.sin(worldX * 0.05 - t * 2.6 * speedMul + phase) * 3.6 +
      Math.sin(worldX * 0.115 + t * 3.2 * speedMul + 1.3 + phase * 1.4) * 1.6 +
      Math.sin(worldX * 0.021 - t * 1.15 * speedMul + 0.4 + phase * 0.6) * 1.5
    ) * ampMul;
  }

  let cachedSkyGrad = null;
  let cachedSkyTheme = "";
  let cachedSkyHeight = 0;

  function drawCloud(cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.arc(22, -8, 28, 0, Math.PI * 2);
    ctx.arc(48, -2, 24, 0, Math.PI * 2);
    ctx.arc(68, 6, 18, 0, Math.PI * 2);
    ctx.arc(-20, 6, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  let camX = 0;

  function drawHillsLayer(parallax, baseY, amp, freq, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, logicalHeight);
    const step = 36;
    for (let x = 0; x <= logicalWidth + step; x += step) {
      const wx = x + camX * parallax;
      const y =
        baseY +
        Math.sin(wx * freq) * amp +
        Math.cos(wx * freq * 0.45) * (amp * 0.55);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(logicalWidth + step, logicalHeight);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ==================== PLANO DE FUNDO EM CAMADAS ====================
  // Tudo é pré-composto uma vez por fase em faixas (canvas) e desenhado por quadro com parallax:
  //  1) céu + horizonte: silhuetas do pacote Mushroom (1024x512) + camadas fade/color do Kenney;
  //  2) morros grandes e sorridentes do pacote Base (tema grama);
  //  3) "chão falso" distante: terreno contínuo com morros, rampas, plantas e flores;
  //  4) "chão falso" intermediário: blocos de chão/plataformas flutuantes com enfeites;
  //  5) plataformas flutuantes de terra/nuvem com plantas em cima.
  // Usa tiles e enfeites do Kenney (grama, grama roxa, arbustos, cogumelos, cactos, pedras,
  // cercas, bastões verdes, flores) — é só paisagem: dá para ver, mas não dá para ir até lá.
  let bgCache = null;

  function bgRand(seed) {
    let s = (Math.floor(seed * 9973) + 12345) % 233280;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  // "Baralho" embaralhado: sorteia os tipos em ordem aleatória, mas sem deixar faltar
  // nenhum — garante que rampas e degraus fiquem sempre alternando ao longo do mapa.
  function bgMakeDeck(rng, types) {
    let pool = [];
    return () => {
      if (!pool.length) {
        pool = types.slice();
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          const tmp = pool[i];
          pool[i] = pool[j];
          pool[j] = tmp;
        }
      }
      return pool.pop();
    };
  }

  function bgPieces(isSand) {
    const imgs = Assets.images;
    if (isSand) {
      return {
        top: imgs.sand_top,
        top_l: imgs.bg_sand_top_l || imgs.sand_top,
        top_r: imgs.bg_sand_top_r || imgs.sand_top,
        left: imgs.sand_l,
        right: imgs.sand_r,
        center: imgs.sand_center,
        bottom: imgs.bg_sand_bottom || imgs.sand_center,
        bottom_l: imgs.bg_sand_bottom_l || imgs.sand_l,
        bottom_r: imgs.bg_sand_bottom_r || imgs.sand_r,
        crustFrac: 30 / 64,
        cloud_l: imgs.sand_cloud_l,
        cloud_m: imgs.sand_cloud_m,
        cloud_r: imgs.sand_cloud_r,
      };
    }
    return {
      top: imgs.grass_top,
      top_l: imgs.bg_grass_top_l || imgs.grass_top,
      top_r: imgs.bg_grass_top_r || imgs.grass_top,
      left: imgs.grass_l,
      right: imgs.grass_r,
      center: imgs.grass_center,
      bottom: imgs.bg_grass_bottom || imgs.grass_center,
      bottom_l: imgs.bg_grass_bottom_l || imgs.grass_l,
      bottom_r: imgs.bg_grass_bottom_r || imgs.grass_r,
      crustFrac: 28 / 64,
      cloud_l: imgs.cloud_l,
      cloud_m: imgs.cloud_m,
      cloud_r: imgs.cloud_r,
    };
  }

  // Desenha colunas de terreno falso. cols[i] = null ou { top, kind: "flat"|"rampUp"|"rampDown", depth, rowsToBottom }
  function bgDrawColumns(cctx, cols, pieces, x0, rowY, clipH) {
    const T = TILE;
    function colAt(i) {
      return i >= 0 && i < cols.length ? cols[i] : null;
    }
    function hasTileAt(i, r) {
      const c = colAt(i);
      if (!c) return false;
      if (c.rowsToBottom) return r >= c.top;
      return r >= c.top && r < c.top + c.depth;
    }
    function draw(img, x, y, flip) {
      if (!img) return;
      if (flip) {
        cctx.save();
        cctx.translate(x + T + 1, 0);
        cctx.scale(-1, 1);
        cctx.drawImage(img, 0, y, T + 1, T + 1);
        cctx.restore();
      } else {
        cctx.drawImage(img, x, y, T + 1, T + 1);
      }
    }
    // 1ª passada: blocos de terra/topo de todas as colunas (as colunas de rampa entram só
    // com o corpo a partir da linha de baixo; a rampa em si é pintada na 2ª passada).
    for (let ci = 0; ci < cols.length; ci++) {
      const c = cols[ci];
      if (!c) continue;
      const x = x0 + ci * T;
      const R = c.top;
      const maxRow = c.rowsToBottom ? 40 : R + c.depth - 1;
      const isRamp = c.kind === "rampUp" || c.kind === "rampDown";
      for (let r = isRamp ? R + 1 : R; r <= maxRow; r++) {
        const y = rowY(r);
        if (y > clipH + T) break;
        if (r === R) {
          const prev = colAt(ci - 1);
          const next = colAt(ci + 1);
          const connL =
            !!prev &&
            ((prev.kind === "flat" && prev.top === R) ||
              (prev.kind === "rampUp" && prev.top === R) ||
              (prev.kind === "rampDown" && prev.top + 1 === R));
          const connR =
            !!next &&
            ((next.kind === "flat" && next.top === R) ||
              (next.kind === "rampUp" && next.top + 1 === R) ||
              (next.kind === "rampDown" && next.top === R));
          const img =
            connL && connR ? pieces.top : !connL && connR ? pieces.top_l : connL && !connR ? pieces.top_r : pieces.top_l;
          draw(img, x, y, false);
          continue;
        }
        const l = hasTileAt(ci - 1, r);
        const rr = hasTileAt(ci + 1, r);
        const isBottom = !c.rowsToBottom && r === R + c.depth - 1;
        let img;
        if (isBottom) img = l && rr ? pieces.bottom : !l && rr ? pieces.bottom_l : l && !rr ? pieces.bottom_r : pieces.bottom_l;
        else img = l && rr ? pieces.center : !l && rr ? pieces.left : l && !rr ? pieces.right : pieces.left;
        draw(img, x, y, false);
      }
    }
    // 2ª passada: rampas por cima de tudo (igual ao cenário da frente, onde as rampas são
    // pintadas depois dos blocos). A curva de baixo da rampa avança sobre a linha de baixo
    // com a casca de grama/areia; se a rampa fosse pintada antes, o bloco de terra de baixo
    // cobriria essa curva e ela ficaria sem grama.
    for (let ci = 0; ci < cols.length; ci++) {
      const c = cols[ci];
      if (!c || (c.kind !== "rampUp" && c.kind !== "rampDown")) continue;
      const y = rowY(c.top);
      if (y > clipH + T) continue;
      paintRampColumn(cctx, x0 + ci * T, y, c.kind === "rampUp" ? "up" : "down", pieces.top, pieces.center, pieces.crustFrac);
    }
  }

  // Enfeites (plantas, cogumelos, cactos, pedras, cercas, bastões verdes...) em cima do chão falso
  function bgDrawProp(cctx, kind, x, baseY, height) {
    const imgs = Assets.images;
    const T = TILE;
    if (kind === "pillar" || kind === "pillar_smile") {
      const h = Math.max(1, Math.min(3, height || 1));
      const body = imgs.hill;
      const cap = kind === "pillar_smile" && imgs.hill_top_smile ? imgs.hill_top_smile : imgs.hill_top;
      for (let k = 1; k <= h; k++) {
        const img = k === h ? cap : body;
        if (img) cctx.drawImage(img, x, baseY - k * T, T + 1, T + 1);
      }
      return;
    }
    if (kind === "bricks2") {
      if (imgs.bricks_brown) {
        cctx.drawImage(imgs.bricks_brown, x, baseY - T, T + 1, T + 1);
        cctx.drawImage(imgs.bricks_brown, x, baseY - 2 * T, T + 1, T + 1);
      }
      return;
    }
    if (kind === "bush_big") {
      const img = imgs.bush_big;
      if (img) {
        const w = T * 2.25;
        const h = w * ((img.height || 72) / (img.width || 216));
        cctx.drawImage(img, x + T / 2 - w / 2, baseY - h, w, h);
      }
      return;
    }
    if (kind.indexOf("tall_shroom") === 0) {
      const img = imgs[kind];
      if (img) {
        const w = T * 1.15;
        cctx.drawImage(img, x + T / 2 - w / 2, baseY - w, w, w);
      }
      return;
    }
    if (kind.indexOf("tiny_shroom") === 0) {
      const img = imgs[kind];
      if (img) {
        const w = T * 0.8;
        cctx.drawImage(img, x + T / 2 - w / 2 + (height || 0), baseY - w, w, w);
      }
      return;
    }
    if (kind === "cactus_big" || kind === "cactus_small") {
      const img = imgs.cactus;
      if (img) {
        const w = T * (kind === "cactus_big" ? 1.4 : 0.82);
        const jitter = ((height || 0) % 5) * 3 - 6;
        cctx.drawImage(img, x + T / 2 - w / 2 + jitter, baseY - w, w, w);
      }
      return;
    }
    const img = imgs[kind];
    if (img) cctx.drawImage(img, x, baseY - T, T + 1, T + 1);
  }

  function bgPickProp(rng, isSand, allowTall) {
    const r = rng();
    if (isSand) {
      if (r < 0.18) return "cactus";
      if (r < 0.28) return "cactus_big";
      if (r < 0.36) return "cactus_small";
      if (r < 0.47) return "rock";
      if (r < 0.57) return "grass_purple";
      if (r < 0.64) return "fence_broken";
      if (r < 0.7) return "mushroom_brown";
      if (r < 0.74) return "mushroom_red";
      if (r < 0.79) return "bricks2";
      if (r < 0.84) return "tiny_shroom_tan";
      if (r < 0.88) return "tall_shroom_tan";
      if (r < 0.92) return "torch_on_a";
      if (r < 0.96) return "sign_left";
      return "grass_purple";
    }
    if (r < 0.15) return "grass_deco";
    if (r < 0.29) return "grass_purple";
    if (r < 0.39) return "bush";
    if (r < 0.46) return "bush_big";
    if (r < 0.56) return rng() < 0.5 ? "tiny_shroom_red" : rng() < 0.5 ? "tiny_shroom_brown" : "tiny_shroom_tan";
    if (r < 0.66) return rng() < 0.34 ? "tall_shroom_red" : rng() < 0.5 ? "tall_shroom_brown" : "tall_shroom_tan";
    if (r < 0.73) return "mushroom_red";
    if (r < 0.79) return "mushroom_brown";
    if (r < 0.85) return "rock";
    if (r < 0.89) return "fence";
    if (allowTall) return r < 0.95 ? "pillar" : "pillar_smile";
    return "hill_top_smile";
  }

  // Imagem do Kenney (com "céu" claro) repetida e espelhada numa faixa, sem emendas nem sobreposição
  function bgTileOn(sctx, img, stripW, drawH, bottomY, alpha, comp) {
    if (!img) return;
    const scale = drawH / img.height;
    const drawW = img.width * scale;
    const y0 = Math.round(bottomY - drawH);
    const y1 = Math.round(bottomY);
    const dh = y1 - y0;
    const n = Math.ceil(stripW / drawW) + 1;
    sctx.save();
    sctx.globalAlpha = alpha;
    sctx.globalCompositeOperation = comp;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    for (let k = 0; k < n; k++) {
      const xa = Math.round(k * drawW);
      const xb = Math.round((k + 1) * drawW);
      const dw = xb - xa;
      if (dw <= 0) continue;
      if (k % 2 !== 0) {
        sctx.save();
        sctx.translate(xb, 0);
        sctx.scale(-1, 1);
        sctx.drawImage(img, 0, y0, dw, dh);
        sctx.restore();
      } else {
        sctx.drawImage(img, xa, y0, dw, dh);
      }
    }
    sctx.restore();
  }

  function bgBuildCache(isSand, logicalWidth, logicalHeight, worldOffsetY, mapCols) {
    const T = TILE;
    const imgs = Assets.images;
    const levelId = (levelData && levelData.id) || 1;
    const key = [isSand ? "sand" : "grass", levelId, logicalWidth, logicalHeight, worldOffsetY, mapCols].join("|");
    if (bgCache && bgCache.key === key) return bgCache;

    const maxCamX = Math.max(0, mapCols * T - logicalWidth);
    const rowY = (r) => worldOffsetY + r * T;
    const hz = worldOffsetY + 470;

    // ---------- 1) Céu + horizonte pré-compostos numa faixa opaca ----------
    const skyPar = 0.07;
    const skyW = Math.ceil(logicalWidth + maxCamX * skyPar + T * 2 + 16);
    const skyC = document.createElement("canvas");
    skyC.width = skyW;
    skyC.height = logicalHeight;
    const kctx = skyC.getContext("2d");
    const sg = kctx.createLinearGradient(0, 0, 0, logicalHeight);
    if (isSand) {
      sg.addColorStop(0, "#5eb8ff");
      sg.addColorStop(0.55, "#b9e4ff");
      sg.addColorStop(1, "#ffefd6");
    } else {
      sg.addColorStop(0, "#5ab4ff");
      sg.addColorStop(0.55, "#b7e4ff");
      sg.addColorStop(1, "#e8f7ff");
    }
    kctx.fillStyle = sg;
    kctx.fillRect(0, 0, skyW, logicalHeight);
    // silhuetas grandes do pacote Mushroom (1024x512): pilares/cactos e morros bem ao longe
    // (mais claras e lavadas: são só horizonte, bem atrás de tudo)
    bgTileOn(kctx, isSand ? imgs.bg_shroom_desert : imgs.bg_shroom_grass, skyW, Math.max(380, logicalHeight * 0.64), hz + 4, 0.82, "multiply");
    if (isSand) {
      bgTileOn(kctx, imgs.bg_fade_desert, skyW, logicalHeight * 0.46, hz + 6, 0.76, "multiply");
      bgTileOn(kctx, imgs.bg_color_desert, skyW, logicalHeight * 0.4, hz + 10, 0.8, "darken");
    } else {
      bgTileOn(kctx, imgs.bg_fade_trees, skyW, logicalHeight * 0.46, hz + 6, 0.76, "multiply");
      bgTileOn(kctx, imgs.bg_color_hills, skyW, logicalHeight * 0.38, hz + 10, 0.8, "darken");
      bgTileOn(kctx, imgs.bg_color_trees, skyW, logicalHeight * 0.42, hz + 14, 0.8, "darken");
    }

    // ---------- 2) Morros grandes sorridentes do Kenney (pacote Base) — tema grama ----------
    let hills = null;
    if (!isSand) {
      const par = 0.13;
      const topY = Math.max(0, worldOffsetY + 80);
      const contentW = Math.ceil(logicalWidth + maxCamX * par + T * 6 + 40);
      const c = document.createElement("canvas");
      c.width = contentW;
      c.height = logicalHeight - topY;
      const hctx = c.getContext("2d");
      hctx.imageSmoothingEnabled = true;
      hctx.imageSmoothingQuality = "high";
      try {
        hctx.filter = "saturate(0.8) brightness(1.07) contrast(0.9)";
      } catch (_) {}
      const rngH = bgRand(levelId * 5.17 + 7.7);
      const imgsH = [imgs.hill_bg_large, imgs.hill_bg_large_alt, imgs.hill_bg_small, imgs.hill_bg_small_alt].filter(Boolean);
      if (imgsH.length) {
        const step = T * 6.5;
        let hx = -T * 2 + rngH() * step * 0.5;
        while (hx < contentW - T * 2) {
          const img = imgsH[Math.floor(rngH() * imgsH.length)];
          const scale = 1.2 + rngH() * 1.15;
          const dw = (img.width || 48) * scale;
          const dh = (img.height || 146) * scale;
          const baseY = worldOffsetY + 470 + rngH() * 10 - topY;
          if (rngH() < 0.88) hctx.drawImage(img, Math.round(hx), Math.round(baseY - dh), Math.round(dw), Math.round(dh));
          hx += step * (0.75 + rngH() * 0.6);
        }
      }
      hctx.filter = "none";
      try {
        hctx.globalCompositeOperation = "source-atop";
        hctx.fillStyle = "rgba(214, 240, 246, 0.34)";
        hctx.fillRect(0, 0, contentW, c.height);
        hctx.globalCompositeOperation = "source-over";
      } catch (_) {}
      hills = { canvas: c, parallax: par, alpha: 0.92, topY };
    } else {
      // Tema areia: dunas grandes em tons pastéis com pirâmides, palmeiras, árvores secas e
      // cactos (sprites do pacote Background Elements Remastered do Kenney), tudo lavado para
      // ficar no clima de paisagem ao longe — dá a mesma riqueza dos morros do tema grama.
      const par = 0.12;
      const topY = Math.max(0, worldOffsetY + 80);
      const contentW = Math.ceil(logicalWidth + maxCamX * par + T * 6 + 40);
      const c = document.createElement("canvas");
      c.width = contentW;
      c.height = logicalHeight - topY;
      const hctx = c.getContext("2d");
      hctx.imageSmoothingEnabled = true;
      hctx.imageSmoothingQuality = "high";
      const rngD = bgRand(levelId * 4.31 + 11.3);
      // crista da duna: ondulação suave e larga (y na coordenada da camada), oscilando entre
      // peakOff (pico mais alto) e troughOff (vale), em coordenadas de mundo
      const makeCrest = (peakOff, troughOff, phase, f1, f2) => {
        const yMid = worldOffsetY + (peakOff + troughOff) / 2 - topY;
        const amp = (troughOff - peakOff) / 2;
        return (x) => yMid - amp * (0.62 * Math.sin(x * f1 + phase) + 0.38 * Math.sin(x * f2 + phase * 1.7 + 1.3));
      };
      const drawBand = (crest, topCol, botCol, rimCol) => {
        const g = hctx.createLinearGradient(0, worldOffsetY + 190 - topY, 0, worldOffsetY + 480 - topY);
        g.addColorStop(0, topCol);
        g.addColorStop(1, botCol);
        hctx.beginPath();
        hctx.moveTo(-20, c.height);
        for (let x = -20; x <= contentW + 32; x += 12) hctx.lineTo(x, crest(x));
        hctx.lineTo(contentW + 32, c.height);
        hctx.closePath();
        hctx.fillStyle = g;
        hctx.fill();
        // brilho suave na crista (luz do sol)
        hctx.save();
        hctx.strokeStyle = rimCol;
        hctx.lineWidth = 4;
        hctx.lineJoin = "round";
        hctx.beginPath();
        for (let x = -20; x <= contentW + 32; x += 12) {
          const y = crest(x) + 2;
          if (x === -20) hctx.moveTo(x, y);
          else hctx.lineTo(x, y);
        }
        hctx.stroke();
        hctx.restore();
      };
      const putOnCrest = (img, x, baseY, hPx, flt) => {
        if (!img) return;
        const wPx = hPx * ((img.width || 100) / (img.height || 100));
        hctx.save();
        try {
          hctx.filter = flt || "saturate(0.74) brightness(1.06) contrast(0.9)";
        } catch (_) {}
        hctx.drawImage(img, Math.round(x - wPx / 2), Math.round(baseY - hPx), Math.round(wPx), Math.round(hPx));
        hctx.restore();
      };
      const duneBase = worldOffsetY - topY; // y=0 da camada em coordenada de mundo
      // Dunas altas (picos na faixa dos morros do tema grama) com ondas largas e suaves:
      // o topo fica sempre entre ~215 e ~470 de mundo, então aparece de verdade acima do
      // chão falso (linhas 7-9), como os morros sorridentes do tema grama.
      const crestBack = makeCrest(215, 395, 0.7, 0.0072, 0.0155);
      const crestMid = makeCrest(262, 420, 2.3, 0.0086, 0.018);
      const crestFront = makeCrest(332, 470, 4.4, 0.0105, 0.021);
      // só coloca enfeites nas partes que aparecem acima do chão falso
      const visibleCrest = (y) => y < duneBase + 430;

      // 1) duna de trás (mais clara) — picos bem altos para aparecerem acima do chão falso
      drawBand(crestBack, "#fdeacb", "#f8d9a8", "rgba(255,250,238,0.72)");
      // 2) pirâmides e cactos distantes no topo da duna de trás
      {
        let x = T * 4 + rngD() * T * 7;
        while (x < contentW - T * 2) {
          const pick = rngD();
          const cy = crestBack(x);
          if (visibleCrest(cy)) {
            if (pick < 0.55) {
              putOnCrest(imgs.bg_pyramid, x, cy + 16, T * (2.2 + rngD() * 1.3), "saturate(0.8) brightness(1.06) contrast(0.92)");
            } else {
              const cimg = [imgs.bg_cactus1, imgs.bg_cactus2, imgs.bg_cactus3][Math.floor(rngD() * 3)];
              putOnCrest(cimg, x, cy + 12, T * (0.95 + rngD() * 0.65), "saturate(0.64) brightness(1.12) contrast(0.86)");
            }
          }
          x += T * (4.5 + rngD() * 7.5);
        }
      }
      // 3) duna do meio
      drawBand(crestMid, "#f9d39a", "#f2bf7d", "rgba(255,245,224,0.72)");
      // 4) palmeiras, árvores secas e cactos na crista do meio
      {
        let x = T * 2.5 + rngD() * T * 5;
        while (x < contentW - T) {
          const pick = rngD();
          const cy = crestMid(x);
          if (visibleCrest(cy)) {
            if (pick < 0.44) {
              putOnCrest(imgs.bg_palm, x, cy + 16, T * (1.8 + rngD() * 1.1), "saturate(0.68) brightness(1.08) contrast(0.86)");
            } else if (pick < 0.64) {
              putOnCrest(imgs.bg_tree_dead, x, cy + 16, T * (1.2 + rngD() * 0.6), "saturate(0.64) brightness(1.12) contrast(0.84)");
            } else {
              const cr = rngD();
              const cimg = cr < 0.4 ? imgs.bg_cactus1 : cr < 0.7 ? imgs.bg_cactus2 : imgs.bg_cactus3;
              putOnCrest(cimg, x, cy + 16, T * (0.9 + rngD() * 0.6), "saturate(0.7) brightness(1.08) contrast(0.88)");
            }
          }
          x += T * (4 + rngD() * 7);
        }
      }
      // 5) duna da frente (mais baixa e quente) para dar profundidade
      drawBand(crestFront, "#f6c88a", "#eeb46e", "rgba(255,242,218,0.55)");

      // 6) lavagem geral para ficar "apagado" como as demais camadas do fundo
      try {
        hctx.filter = "none";
        hctx.globalCompositeOperation = "source-atop";
        hctx.fillStyle = "rgba(255, 240, 214, 0.34)";
        hctx.fillRect(0, 0, contentW, c.height);
        hctx.globalCompositeOperation = "source-over";
      } catch (_) {}
      hills = { canvas: c, parallax: par, alpha: 0.96, topY };
    }

    // ---------- 3 e 4) "Chão falso" distante e intermediário ----------
    const pieces = bgPieces(isSand);
    const makeLayer = (par, opts) => {
      const topY = Math.max(0, worldOffsetY + opts.topOff);
      const clipH = logicalHeight - topY;
      const rowYL = (r) => worldOffsetY + r * T - topY;
      const contentW = Math.ceil(logicalWidth + maxCamX * par + T * 4 + 40);
      const colCount = Math.ceil(contentW / T) + 4;
      const cols = new Array(colCount).fill(null);
      const clouds = [];
      const rng = bgRand(levelId * (par < 0.3 ? 1.37 : 2.91) + par * 100);
      if (opts.continuous) {
        // Terreno contínuo (linhas 7 a 9) com mistura equilibrada de RAMPA e DEGRAU:
        //  - "ramp":  rampa suave (1 coluna por bloco de altura);
        //  - "step":  degrau(s) reto(s) — 1 bloco = parede reta; 2 blocos = escadinha de 1 em 1;
        //  - "mixed": 1 degrau + 1 rampa (nos desníveis de 2 blocos).
        // O "baralho" embaralhado garante que rampas e degraus fiquem alternando no mapa todo.
        const nextStyle = bgMakeDeck(rng, ["ramp", "step", "mixed", "ramp", "step", "mixed"]);
        let ci = 1;
        let cur = 9;
        while (ci < colCount - 1) {
          const pw = opts.minW + Math.floor(rng() * (opts.maxW - opts.minW + 1));
          for (let k = 0; k < pw && ci < colCount - 1; k++, ci++) {
            cols[ci] = { top: cur, kind: "flat", rowsToBottom: true };
          }
          let next = cur;
          let guard = 0;
          while (next === cur && guard++ < 10) next = opts.minTop + Math.floor(rng() * (opts.maxTop - opts.minTop + 1));
          const diff = next - cur;
          const steps = Math.abs(diff);
          let style = nextStyle();
          if (steps === 1) {
            // desnível de 1 bloco: ou rampa, ou degrau reto (o "mixed" vira um dos dois)
            if (style === "mixed") style = rng() < 0.5 ? "ramp" : "step";
            if (style === "ramp" && ci < colCount - 1) {
              cols[ci++] = { top: diff < 0 ? cur - 1 : cur, kind: diff < 0 ? "rampUp" : "rampDown", rowsToBottom: true };
            }
            // style === "step": o próximo platô já começa no novo nível = degrau de 1 bloco
          } else if (style === "ramp") {
            for (let s = 0; s < steps && ci < colCount - 1; s++, ci++) {
              if (diff < 0) cols[ci] = { top: cur - 1 - s, kind: "rampUp", rowsToBottom: true };
              else cols[ci] = { top: cur + s, kind: "rampDown", rowsToBottom: true };
            }
          } else if (style === "step") {
            // escadinha: um patamar intermediário de 1-2 colunas entre dois degraus retos
            const sw = 1 + Math.floor(rng() * 2);
            for (let k = 0; k < sw && ci < colCount - 1; k++, ci++) {
              cols[ci] = { top: diff < 0 ? cur - 1 : cur + 1, kind: "flat", rowsToBottom: true };
            }
          } else {
            // "mixed": um degrau reto + uma rampa
            if (diff < 0) {
              if (ci < colCount - 1) cols[ci++] = { top: cur - 1, kind: "flat", rowsToBottom: true };
              for (let s = 0; s < steps - 1 && ci < colCount - 1; s++, ci++) {
                cols[ci] = { top: cur - 2 - s, kind: "rampUp", rowsToBottom: true };
              }
            } else {
              for (let s = 0; s < steps - 1 && ci < colCount - 1; s++, ci++) {
                cols[ci] = { top: cur + s, kind: "rampDown", rowsToBottom: true };
              }
              if (ci < colCount - 1) cols[ci++] = { top: cur + steps - 1, kind: "flat", rowsToBottom: true };
            }
          }
          cur = next;
        }
      } else {
        // Blocos de chão/plataformas soltas, como um caminho alto ao fundo. Para o fundo
        // ficar limpo (sem "linhas soltas" de degrauzinhos parciais), cada bloco é uma
        // silhueta fechada e simples: platô reto + rampa suave opcional em cada ponta
        // (a rampa desce 1 bloco e termina na própria borda do bloco). Os degraus ficam
        // por conta do terreno contínuo da camada distante, cuja silhueta é uma escadinha
        // única (sem linhas internas).
        const nextSide = bgMakeDeck(rng, ["ramp", "ramp", "cliff", "ramp", "ramp", "cliff", "ramp"]);
        let ci = 1 + Math.floor(rng() * 3);
        while (ci < colCount - 3) {
          const r = rng();
          const top = r < 0.42 ? 8 : r < 0.82 ? 7 : 6;
          const depth = 2 + (rng() < 0.45 ? 1 : 0);
          const w = opts.minW + Math.floor(rng() * (opts.maxW - opts.minW + 1));
          const leftKind = ci > 3 ? nextSide() : "cliff";
          const rightKind = nextSide();
          if (leftKind === "ramp" && ci < colCount - 3) cols[ci++] = { top, kind: "rampUp", depth };
          const plateauStart = ci;
          for (let k = 0; k < w && ci < colCount - 2; k++, ci++) {
            cols[ci] = { top, kind: "flat", depth };
          }
          if (rightKind === "ramp" && ci < colCount - 2) cols[ci++] = { top, kind: "rampDown", depth };
          if (rng() < (opts.cloudChance != null ? opts.cloudChance : 0.6)) {
            const cw = 2 + Math.floor(rng() * (opts.cloudVar || 3));
            const crow = 4 + (rng() < 0.5 ? 0 : 1);
            const ccol = Math.max(1, Math.min(colCount - cw - 2, plateauStart + Math.floor(rng() * Math.max(1, w)) - 1));
            clouds.push({ col: ccol, row: crow, w: cw });
          }
          ci += opts.minGap + Math.floor(rng() * (opts.maxGap - opts.minGap + 1));
        }
      }
      // flutuantes também na camada contínua (bem no alto, como ilhas/plataformas ao longe)
      if (opts.continuous) {
        const nClouds = Math.max(1, Math.round(contentW / (T * (opts.cloudStep || 22))));
        for (let k = 0; k < nClouds; k++) {
          const cw = 2 + Math.floor(rng() * (opts.cloudVar || 3));
          const crow = 4 + (rng() < 0.55 ? 0 : 1);
          const ccol = 2 + Math.floor(rng() * (colCount - cw - 4));
          clouds.push({ col: ccol, row: crow, w: cw });
        }
      }

      // 1) Pinta a camada "crua" (nítida, com as cores originais dos tiles e das rampas).
      const raw = document.createElement("canvas");
      raw.width = contentW;
      raw.height = clipH;
      const sctx = raw.getContext("2d");
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = "high";
      const padX = 2;
      bgDrawColumns(sctx, cols, pieces, padX, rowYL, clipH);
      for (const cl of clouds) {
        const cx = padX + cl.col * T;
        const cy = rowYL(cl.row);
        if (cy < 6 || cy > clipH - T) continue;
        for (let i = 0; i < cl.w; i++) {
          const img = i === 0 ? pieces.cloud_l : i === cl.w - 1 ? pieces.cloud_r : pieces.cloud_m;
          if (img) sctx.drawImage(img, cx + i * T, cy, T + 1, T + 1);
        }
        if (rng() < 0.85) {
          const pr = bgPickProp(rng, isSand, false);
          bgDrawProp(sctx, pr, cx + Math.floor(cl.w / 2) * T, cy, 1);
        }
      }
      for (let ci = 0; ci < colCount; ci++) {
        const col = cols[ci];
        if (!col || col.kind !== "flat") continue;
        const prev = cols[ci - 1];
        const next = cols[ci + 1];
        const flatPrev = prev && prev.kind === "flat" && prev.top === col.top;
        const flatNext = next && next.kind === "flat" && next.top === col.top;
        if (!flatPrev && !flatNext) continue;
        if (rng() > opts.propChance) continue;
        if (rng() < 0.2) continue;
        const prop = bgPickProp(rng, isSand, true);
        let h = 1;
        if (prop === "pillar" || prop === "pillar_smile") h = 1 + Math.floor(rng() * (opts.continuous ? 2 : 3));
        bgDrawProp(sctx, prop, padX + ci * T, rowYL(col.top), h);
      }

      // 2) Tratamento atmosférico aplicado de UMA vez na camada inteira:
      //    leve desfoque + menos saturação/contraste (aspecto "apagado" de paisagem ao longe)
      //    e uma lavagem da cor do céu por cima (source-atop), que clareia também os contornos
      //    e o chão falso deixa de parecer um lugar sólido onde dá para subir. O formato das
      //    rampas/plataformas continua o mesmo da frente (mesma curva e mesmas bordas).
      const c = document.createElement("canvas");
      c.width = contentW;
      c.height = clipH;
      const octx = c.getContext("2d");
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";
      try {
        octx.filter = opts.filter;
      } catch (_) {}
      octx.drawImage(raw, 0, 0);
      octx.filter = "none";
      try {
        octx.globalCompositeOperation = "source-atop";
        octx.fillStyle = opts.haze;
        octx.fillRect(0, 0, contentW, clipH);
        octx.globalCompositeOperation = "source-over";
      } catch (_) {}
      return { canvas: c, parallax: par, alpha: opts.alpha, topY };
    };

    // Camada distante: bem lavada, quase da cor do horizonte (só sugestão de paisagem)
    const far = makeLayer(0.22, {
      continuous: true,
      topOff: 90,
      minTop: 7,
      maxTop: 9,
      minW: 4,
      maxW: 8,
      propChance: isSand ? 0.52 : 0.46,
      cloudStep: isSand ? 32 : 22,
      cloudVar: isSand ? 2 : 3,
      // sem desfoque: o contorno (traço) fica com a mesma espessura nítida do chão da frente;
      // o "apagado" vem só da saturação/contraste menores + lavagem de cor por cima
      filter: isSand
        ? "saturate(0.5) brightness(1.1) contrast(0.84)"
        : "saturate(0.58) brightness(1.08) contrast(0.84)",
      haze: isSand ? "rgba(206, 230, 250, 0.44)" : "rgba(210, 236, 250, 0.38)",
      alpha: isSand ? 0.86 : 0.9,
    });
    // Camada intermediária: ainda dá para ver bichinhos/plantas, mas claramente "apagada"
    const mid = makeLayer(0.46, {
      continuous: false,
      topOff: 75,
      minTop: 6,
      maxTop: 8,
      minW: 3,
      maxW: 6,
      minGap: 2,
      maxGap: 4,
      propChance: isSand ? 0.58 : 0.52,
      cloudChance: isSand ? 0.4 : 0.6,
      cloudVar: isSand ? 2 : 3,
      // sem desfoque aqui também: contornos com a mesma grossura dos da frente
      filter: isSand
        ? "saturate(0.78) brightness(1.06) contrast(0.9)"
        : "saturate(0.68) brightness(1.07) contrast(0.88)",
      haze: isSand ? "rgba(255, 238, 208, 0.18)" : "rgba(210, 236, 250, 0.24)",
      alpha: isSand ? 0.96 : 0.94,
    });

    bgCache = { key, sky: skyC, skyParallax: skyPar, hills, far, mid };
    return bgCache;
  }

  function drawBackground() {
    const isSand = levelData && levelData.theme === "sand";
    if (!levelData) {
      ctx.fillStyle = isSand ? "#8fd3ff" : "#8fd3ff";
      ctx.fillRect(0, 0, logicalWidth, logicalHeight);
      return;
    }
    const bgc = bgBuildCache(isSand, logicalWidth, logicalHeight, worldOffsetY, mapCols);

    // Céu + horizonte (silhuetas já compostas)
    ctx.drawImage(bgc.sky, -Math.round(camX * bgc.skyParallax), 0);

    // Sol: halo suave em camadas + raios arredondados girando devagar + disco com gradiente quente
    const sunX = Math.round(logicalWidth * 0.82 - camX * 0.03);
    const sunY = Math.round(Math.max(76, worldOffsetY * 0.45 + 64));
    const sunPulse = 1 + Math.sin(animTime * 1.5) * 0.028;
    ctx.save();
    ctx.translate(sunX, sunY);
    // 1) Luz espalhada no céu (halo externo bem suave)
    const sunHalo = ctx.createRadialGradient(0, 0, 16, 0, 0, 122 * sunPulse);
    if (isSand) {
      sunHalo.addColorStop(0, "rgba(255, 240, 165, 0.58)");
      sunHalo.addColorStop(0.38, "rgba(255, 220, 120, 0.24)");
      sunHalo.addColorStop(1, "rgba(255, 205, 95, 0)");
    } else {
      sunHalo.addColorStop(0, "rgba(255, 247, 180, 0.56)");
      sunHalo.addColorStop(0.38, "rgba(255, 238, 140, 0.22)");
      sunHalo.addColorStop(1, "rgba(255, 230, 115, 0)");
    }
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(0, 0, 124, 0, Math.PI * 2);
    ctx.fill();
    // 2) Raios arredondados em duas camadas girando bem devagar
    const drawSunRays = (count, inner, outer, width, color, rot, offset, alternate) => {
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.lineWidth = width;
      for (let i = 0; i < count; i++) {
        const a = offset + (i * Math.PI * 2) / count;
        const len = alternate && i % 2 === 1 ? outer * 0.74 : outer;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawSunRays(
      12,
      35,
      63 * sunPulse,
      7,
      isSand ? "rgba(255, 240, 185, 0.4)" : "rgba(255, 246, 200, 0.4)",
      animTime * 0.1,
      0,
      true
    );
    drawSunRays(
      12,
      36,
      55 * sunPulse,
      4.6,
      isSand ? "rgba(255, 205, 82, 0.86)" : "rgba(255, 220, 96, 0.86)",
      animTime * 0.1,
      Math.PI / 12,
      true
    );
    // 3) Disco do sol com gradiente (mais claro em cima à esquerda, mais quente na borda)
    ctx.save();
    ctx.scale(sunPulse, sunPulse);
    const sunR = 28;
    const sunDisc = ctx.createRadialGradient(-8, -9, 3, 0, 0, sunR + 2);
    if (isSand) {
      sunDisc.addColorStop(0, "#fffbe0");
      sunDisc.addColorStop(0.38, "#fde68a");
      sunDisc.addColorStop(0.76, "#fbbf24");
      sunDisc.addColorStop(1, "#f59e0b");
    } else {
      sunDisc.addColorStop(0, "#fffdf0");
      sunDisc.addColorStop(0.4, "#fef08a");
      sunDisc.addColorStop(0.78, "#fde047");
      sunDisc.addColorStop(1, "#facc15");
    }
    ctx.fillStyle = sunDisc;
    ctx.beginPath();
    ctx.arc(0, 0, sunR, 0, Math.PI * 2);
    ctx.fill();
    // Aro de luz suave contornando o disco
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.beginPath();
    ctx.arc(0, 0, sunR - 1.3, 0, Math.PI * 2);
    ctx.stroke();
    // Reflexo principal + brilho pequeno
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.ellipse(-9, -10, 9.5, 6.2, -0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(-1, -16.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // Nuvens fofas em movimento contínuo
    const cloudSpan = 1400;
    const cloudSeeds = [
      { x: 60, y: 68, s: 1.05 },
      { x: 230, y: 128, s: 0.78 },
      { x: 410, y: 58, s: 0.92 },
      { x: 580, y: 112, s: 1.15 },
      { x: 770, y: 74, s: 0.85 },
      { x: 960, y: 138, s: 0.95 },
      { x: 1140, y: 66, s: 1.08 },
      { x: 1310, y: 118, s: 0.82 },
    ];
    const drift = animTime * 10 + camX * 0.14;
    for (const cl of cloudSeeds) {
      let cx = ((cl.x - drift) % cloudSpan + cloudSpan) % cloudSpan - 120;
      while (cx < logicalWidth + 120) {
        drawCloud(cx, cl.y + worldOffsetY * 0.2, cl.s);
        cx += cloudSpan;
      }
    }

    // Morros grandes sorridentes atrás do chão falso
    if (bgc.hills) {
      ctx.save();
      ctx.globalAlpha = bgc.hills.alpha;
      ctx.drawImage(bgc.hills.canvas, -Math.round(camX * bgc.hills.parallax), bgc.hills.topY);
      ctx.restore();
    }

    // Névoa + camada distante
    const hazeY = worldOffsetY + 340;
    let hz = ctx.createLinearGradient(0, hazeY - 70, 0, hazeY + 90);
    hz.addColorStop(0, "rgba(255,255,255,0)");
    hz.addColorStop(0.5, isSand ? "rgba(214,234,250,0.32)" : "rgba(210,236,250,0.32)");
    hz.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hz;
    ctx.fillRect(0, hazeY - 70, logicalWidth, 160);

    ctx.save();
    ctx.globalAlpha = bgc.far.alpha;
    ctx.drawImage(bgc.far.canvas, -Math.round(camX * bgc.far.parallax), bgc.far.topY);
    ctx.restore();

    // Névoa entre as camadas + camada intermediária
    hz = ctx.createLinearGradient(0, hazeY - 40, 0, hazeY + 110);
    hz.addColorStop(0, "rgba(255,255,255,0)");
    hz.addColorStop(0.55, isSand ? "rgba(214,234,250,0.22)" : "rgba(210,236,250,0.22)");
    hz.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hz;
    ctx.fillRect(0, hazeY - 40, logicalWidth, 150);

    ctx.save();
    ctx.globalAlpha = bgc.mid.alpha;
    ctx.drawImage(bgc.mid.canvas, -Math.round(camX * bgc.mid.parallax), bgc.mid.topY);
    ctx.restore();
  }

  // ==================== REALCE DOS BLOCOS DE TERRENO ====================
  const terrainTileCache = new Map();

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function hue2rgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function hslToRgb(h, s, l) {
    if (s <= 0) return [l, l, l];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
  }

  // Deixa as cores do tile mais vivas (saturação/contraste) preservando o contorno escuro
  function getVibrantTile(img) {
    if (!img) return img;
    const key = img.src || img;
    const cached = terrainTileCache.get(key);
    if (cached) return cached;

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return img;

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d");
    cx.drawImage(img, 0, 0);

    try {
      const imageData = cx.getImageData(0, 0, w, h);
      const data = imageData.data;
      const satMul = 1.45;
      const conMul = 1.08;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 8) continue;
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const b = data[i + 2] / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const l = (max + min) / 2;
        // Contornos escuros ficam intactos
        if (l < 0.27) continue;

        let hue = 0;
        let sat = 0;
        const delta = max - min;
        if (delta > 0.0001) {
          sat = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
          if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0);
          else if (max === g) hue = (b - r) / delta + 2;
          else hue = (r - g) / delta + 4;
          hue /= 6;
        }
        sat = Math.min(1, sat * satMul);
        let nl = Math.max(0, Math.min(1, (l - 0.5) * conMul + 0.5));
        // Comprime os tons muito claros para não ficarem esbranquiçados
        if (nl > 0.7) nl = 0.7 + (nl - 0.7) * 0.68;

        const [nr, ng, nb] = hslToRgb(hue, sat, nl);
        data[i] = Math.round(nr * 255);
        data[i + 1] = Math.round(ng * 255);
        data[i + 2] = Math.round(nb * 255);
      }
      cx.putImageData(imageData, 0, 0);
    } catch (_) {
      // Canvas "tainted" (ex.: jogo aberto direto pelo arquivo, sem servidor):
      // aplica o mesmo realce via filtro CSS do canvas, mantendo as cores vivas
      try {
        cx.clearRect(0, 0, w, h);
        cx.filter = "saturate(1.45) contrast(1.08)";
        cx.drawImage(img, 0, 0);
        cx.filter = "none";
      } catch (_) {}
    }

    terrainTileCache.set(key, c);
    return c;
  }

  // ==================== PLANTINHAS E DETALHES NÍTIDOS ====================
  // Sprites desenhados em 2x e reduzidos com suavização para ficarem limpos
  const DETAIL_SS = 2;
  const detailSpriteCache = new Map();
  const OUTLINE_COLOR = "#353541";

  function drawLeafBlade(cx, baseX, baseY, tipX, tipY, baseW, fill) {
    const ctrlY = baseY + (tipY - baseY) * 0.48;
    cx.beginPath();
    cx.moveTo(baseX - baseW / 2, baseY);
    cx.quadraticCurveTo(baseX - baseW * 0.42, ctrlY, tipX, tipY);
    cx.quadraticCurveTo(baseX + baseW * 0.42, ctrlY, baseX + baseW / 2, baseY);
    cx.closePath();
    cx.fillStyle = fill;
    cx.fill();
    cx.lineWidth = 1.5;
    cx.strokeStyle = OUTLINE_COLOR;
    cx.stroke();
  }

  function createDetailSprite(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * DETAIL_SS);
    c.height = Math.ceil(h * DETAIL_SS);
    const cx = c.getContext("2d");
    cx.scale(DETAIL_SS, DETAIL_SS);
    cx.lineJoin = "round";
    cx.lineCap = "round";
    drawFn(cx);
    return { canvas: c, w, h };
  }

  function getDetailSprite(kind) {
    const cached = detailSpriteCache.get(kind);
    if (cached) return cached;
    let sprite;
    if (kind === "tuft") {
      sprite = createDetailSprite(26, 23, (cx) => {
        drawLeafBlade(cx, 8.5, 20.5, 2.5, 6, 5.5, "#2ecf75");
        drawLeafBlade(cx, 17.5, 20.5, 23.5, 7, 5.5, "#2ecf75");
        drawLeafBlade(cx, 13, 20.5, 13.5, 3, 6.5, "#5cea8f");
      });
    } else if (kind === "sprout") {
      sprite = createDetailSprite(18, 16, (cx) => {
        drawLeafBlade(cx, 5, 13.5, 1.5, 4.5, 4.5, "#2ecf75");
        drawLeafBlade(cx, 13, 13.5, 16.5, 4.5, 4.5, "#5cea8f");
      });
    } else if (kind === "flower_white" || kind === "flower_pink") {
      const petalColor = kind === "flower_white" ? "#fff4d6" : "#ffc0de";
      sprite = createDetailSprite(26, 28, (cx) => {
        // Caule
        cx.beginPath();
        cx.moveTo(13, 26);
        cx.lineTo(13, 12);
        cx.lineWidth = 4;
        cx.strokeStyle = OUTLINE_COLOR;
        cx.stroke();
        cx.beginPath();
        cx.moveTo(13, 25);
        cx.lineTo(13, 13);
        cx.lineWidth = 1.8;
        cx.strokeStyle = "#2ecf75";
        cx.stroke();
        // Folhinhas
        for (const [lx, ly, rot] of [[7.5, 21, -0.55], [18.5, 19.5, 0.55]]) {
          cx.beginPath();
          cx.ellipse(lx, ly, 4.5, 2.2, rot, 0, Math.PI * 2);
          cx.fillStyle = "#4be288";
          cx.fill();
          cx.lineWidth = 1.5;
          cx.strokeStyle = OUTLINE_COLOR;
          cx.stroke();
        }
        // Pétalas
        const cxf = 13;
        const cyf = 8.5;
        for (let i = 0; i < 5; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
          cx.beginPath();
          cx.arc(cxf + Math.cos(ang) * 4.1, cyf + Math.sin(ang) * 4.1, 3.1, 0, Math.PI * 2);
          cx.fillStyle = petalColor;
          cx.fill();
          cx.lineWidth = 1.5;
          cx.strokeStyle = OUTLINE_COLOR;
          cx.stroke();
        }
        // Miolo
        cx.beginPath();
        cx.arc(cxf, cyf, 2.7, 0, Math.PI * 2);
        cx.fillStyle = "#ffd23f";
        cx.fill();
        cx.lineWidth = 1.4;
        cx.strokeStyle = OUTLINE_COLOR;
        cx.stroke();
      });
    } else if (kind === "sand_ripple") {
      sprite = createDetailSprite(24, 14, (cx) => {
        cx.strokeStyle = "rgba(150, 74, 38, 0.5)";
        cx.lineWidth = 2;
        cx.beginPath();
        cx.arc(12, 13, 8, Math.PI * 1.15, Math.PI * 1.85);
        cx.stroke();
        cx.strokeStyle = "rgba(255, 224, 160, 0.75)";
        cx.lineWidth = 1.6;
        cx.beginPath();
        cx.arc(12, 11, 7, Math.PI * 1.2, Math.PI * 1.8);
        cx.stroke();
      });
    } else {
      // sand_pebble
      sprite = createDetailSprite(10, 8, (cx) => {
        cx.beginPath();
        cx.ellipse(5, 4.5, 3.2, 2.2, 0, 0, Math.PI * 2);
        cx.fillStyle = "#ffd486";
        cx.fill();
        cx.lineWidth = 1.2;
        cx.strokeStyle = "rgba(160, 82, 42, 0.75)";
        cx.stroke();
      });
    }
    detailSpriteCache.set(kind, sprite);
    return sprite;
  }

  // ==================== CANTOS ARREDONDADOS NOS DEGRAUS ====================
  // Monta um tile de superfície em que a grama/areia faz uma curvatura para cima
  // (canto arredondado) nos lados que encostam em uma parede mais alta, sem linha
  // de separação descendo pelo barro.
  // leftMode / rightMode: "flat" (mesmo nível) | "free" (borda solta) | "tuck" (parede mais alta)
  const cornerTileCache = new Map();

  function getCornerTile(prefix, leftMode, rightMode) {
    const key = `${prefix}:${leftMode}:${rightMode}`;
    const cached = cornerTileCache.get(key);
    if (cached) return cached;

    const imgs = Assets.images;
    const top = imgs[`${prefix}_top`];
    const topL = imgs[`${prefix}_top_l`];
    const topR = imgs[`${prefix}_top_r`];
    if (!top || !topL || !topR) return null;

    const w = top.naturalWidth || top.width;
    const h = top.naturalHeight || top.height;
    if (!w || !h) return null;

    // Raio da curva e largura do canto arredondado original (proporcionais ao tile de 64 px)
    const R = Math.round((Math.min(w, h) * 22) / 64);
    const capW = Math.round((w * 12) / 64);

    // Base: topo reto, ou o tile original com canto arredondado quando o lado oposto é borda solta
    const base = leftMode === "free" ? topL : rightMode === "free" ? topR : top;

    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h + R;
    const g = cv.getContext("2d");
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(base, 0, 0, w, h, 0, R, w, h);
    if (leftMode === "free" && rightMode === "free") {
      g.drawImage(topR, w - capW, 0, capW, h, w - capW, R, capW, h);
    }

    // Curva do canto: as colunas perto da parede mais alta são levantadas e esticadas
    // até ela usando a própria textura do tile (contorno, faixa clara, grama/areia e barro
    // acompanham a curva juntos), então a curva emenda naturalmente no topo reto.
    const liftSide = (isRight) => {
      for (let i = 0; i < R; i++) {
        const x = isRight ? w - R + i : R - 1 - i;
        const dx = i + 0.5;                                   // distância até o eixo da curva
        const yc = Math.sqrt(Math.max(0, R * R - dx * dx));   // altura da superfície nesta coluna
        const destH = h + R - yc;                             // estica até a base do canvas
        g.drawImage(base, x, 0, 1, h, x, yc, 1, destH);
      }
    };
    if (leftMode === "tuck") liftSide(false);
    if (rightMode === "tuck") liftSide(true);

    const tile = { canvas: cv, pad: R, h };
    cornerTileCache.set(key, tile);
    return tile;
  }

  function drawSurfaceDetails(cctx, dx, dy, col, isSand) {
    const h1 = hash01(col * 3.7 + 1.3);
    const h2 = hash01(col * 8.3 + 4.9);
    const h3 = hash01(col * 5.1 + 7.7);

    if (isSand) {
      if (h1 < 0.42) {
        const sp = getDetailSprite("sand_ripple");
        const x = dx + Math.round(TILE * (0.18 + h2 * 0.48));
        cctx.drawImage(sp.canvas, x, dy + 9, sp.w, sp.h);
      } else if (h2 < 0.55) {
        const sp = getDetailSprite("sand_pebble");
        const x = dx + Math.round(TILE * (0.15 + h3 * 0.62));
        cctx.drawImage(sp.canvas, x, dy + 8, sp.w, sp.h);
      }
      return;
    }

    if (h1 >= 0.55) return;
    let kind;
    if (h3 > 0.74) {
      kind = h2 > 0.5 ? "flower_white" : "flower_pink";
    } else {
      kind = h2 < 0.5 ? "tuft" : "sprout";
    }
    const sp = getDetailSprite(kind);
    const x = dx + Math.round(5 + h2 * Math.max(1, TILE - sp.w - 10));
    const y = Math.round(dy + 11 - (sp.h - 2));
    cctx.drawImage(sp.canvas, x, y, sp.w, sp.h);
  }

  // ==================== RAMPAS SUAVES (FRENTE E FUNDO) ====================
  // Curva da rampa: u=0 no pé (embaixo) e u=1 no topo (em cima), com suavização nas pontas.
  // É usada tanto nas rampas do terreno de verdade quanto nas rampas do "chão falso" do fundo,
  // para que todas tenham exatamente o mesmo formato (curva contínua, sem cunha reta).
  const RAMP_BEND = 0.22;
  function rampCurveAt(u) {
    if (u <= RAMP_BEND) return 1 - (u * u) / (2 * RAMP_BEND * (1 - RAMP_BEND));
    if (u >= 1 - RAMP_BEND) {
      const v = 1 - u;
      return (v * v) / (2 * RAMP_BEND * (1 - RAMP_BEND));
    }
    return 1 - (u - RAMP_BEND / 2) / (1 - RAMP_BEND);
  }
  function rampSlopeAt(u) {
    if (u <= RAMP_BEND) return -u / (RAMP_BEND * (1 - RAMP_BEND));
    if (u >= 1 - RAMP_BEND) return -(1 - u) / (RAMP_BEND * (1 - RAMP_BEND));
    return -1 / (1 - RAMP_BEND);
  }

  // Desenha uma coluna de rampa suave (curva contínua embaixo e em cima, sem emendas) a partir
  // da textura oficial do terreno. dx,dy = canto superior esquerdo da célula da rampa.
  // type: "up" sobe da esquerda para a direita; "down" desce (é o espelho exato da "up").
  // crustFrac = espessura da casca (contorno + grama/areia) em fração da altura do tile.
  function paintRampColumn(cctx, dx, dy, type, capImg, fillImg, crustFrac) {
    if (!capImg || !fillImg) return;
    const cw = capImg.width;
    const ch = capImg.height;
    const fw = fillImg.width;
    const fh = fillImg.height;
    if (!cw || !ch || !fw || !fh) return;
    const crustSrcH = Math.max(1, Math.round(ch * crustFrac));
    const crustBasePx = TILE * (crustSrcH / ch);
    for (let i = 0; i < TILE; i++) {
      // j = posição espelhada: a rampa "down" usa exatamente o espelho da "up"
      const j = type === "up" ? i : TILE - 1 - i;
      const u = (j + 0.5) / TILE;
      const surfY = rampCurveAt(u) * TILE;
      const slope = Math.abs(rampSlopeAt(u));
      const thickMul = Math.sqrt(1 + slope * slope);
      const sx = Math.min(cw - 1, (j / TILE) * cw);
      const fsx = Math.min(fw - 1, Math.floor((j / TILE) * fw));

      // 1) Preenche a terra ondulada abaixo da rampa SEM esticar (alinhada à grade do tile)
      const bandH = crustBasePx * thickMul;
      const dirtTop = Math.floor(surfY + bandH * 0.65);
      if (dirtTop < TILE) {
        const fsy = Math.min(fh - 1, Math.floor((dirtTop / TILE) * fh));
        cctx.drawImage(fillImg, fsx, fsy, 1, fh - fsy, dx + i, dy + dirtTop, 1, TILE - dirtTop);
      }
      // Linha de baixo (row + 1) permanece 100% alinhada sem deslocamento
      cctx.drawImage(fillImg, fsx, 0, 1, fh, dx + i, dy + TILE, 1, TILE);

      // 2) Desenha a borda + camada de areia/grama acompanhando a curva, com a mesma
      // espessura perpendicular do chão reto e terminando já na faixa laranja
      cctx.drawImage(capImg, sx, 0, 1, crustSrcH, dx + i, dy + surfY, 1, bandH);
    }
  }

  function buildLevelCache(extraRows) {
    const imgs = Assets.images;
    const isSand = levelData.theme === "sand";
    const prefix = isSand ? "sand" : "grass";
    const topImg = imgs[`${prefix}_top`];
    const topLImg = imgs[`${prefix}_top_l`];
    const topRImg = imgs[`${prefix}_top_r`];
    const leftImg = imgs[`${prefix}_l`];
    const rightImg = imgs[`${prefix}_r`];
    const centerImg = imgs[`${prefix}_center`];
    const platL = imgs[`${prefix}_plat_l`];
    const platM = imgs[`${prefix}_plat_m`];
    const platR = imgs[`${prefix}_plat_r`];

    const c = document.createElement("canvas");
    c.width = mapCols * TILE;
    c.height = (ROWS + extraRows) * TILE;
    const cctx = c.getContext("2d");
    cctx.imageSmoothingEnabled = true;
    cctx.imageSmoothingQuality = "high";

    // Colunas com espinhos/saída: evita detalhes decorativos em cima
    const surfaceBlocked = new Set();
    for (const sp of spikes) surfaceBlocked.add(Math.round(sp.tileX / TILE));
    if (goal) {
      const gCol = Math.round(goal.tileX / TILE);
      surfaceBlocked.add(gCol);
      surfaceBlocked.add(gCol + 1);
    }

    // Linha do topo de cada coluna de terreno ("#"): 99 = coluna sem chão
    const colTop = new Array(mapCols).fill(99);
    for (let col = 0; col < mapCols; col++) {
      for (let rr = 0; rr < ROWS; rr++) {
        if (grid[rr][col] === "#") {
          colTop[col] = rr;
          break;
        }
      }
    }

    // Decorações estáticas no fundo da fase
    for (const deco of decorations) {
      if (deco.type === "torch") continue;
      const img = imgs[deco.type];
      if (img) {
        cctx.drawImage(img, deco.x, deco.y, TILE, TILE);
      }
    }

    // Sombra suave embaixo de cada plataforma flutuante
    cctx.save();
    cctx.fillStyle = "rgba(15, 35, 45, 0.14)";
    for (let r = 0; r < ROWS; r++) {
      let pcol = 0;
      while (pcol < mapCols) {
        if (grid[r][pcol] === "=") {
          const start = pcol;
          while (pcol < mapCols && grid[r][pcol] === "=") pcol++;
          const runW = (pcol - start) * TILE;
          cctx.beginPath();
          cctx.ellipse(start * TILE + runW / 2, r * TILE + TILE + 2, runW * 0.46, 5, 0, 0, Math.PI * 2);
          cctx.fill();
        } else {
          pcol++;
        }
      }
    }
    cctx.restore();

    // Todos os blocos sólidos e plataformas flutuantes
    for (let r = 0; r < ROWS + extraRows; r++) {
      const sampleRow = r < ROWS ? r : ROWS - 1;
      for (let col = 0; col < mapCols; col++) {
        const ch = grid[sampleRow][col];
        if (ch === "." || (r >= ROWS && ch !== "#")) continue;
        const dx = col * TILE;
        const dy = r * TILE;

        if (ch === "#") {
          const top = colTop[col];
          const topL = col > 0 ? colTop[col - 1] : 99;
          const topR = col + 1 < mapCols ? colTop[col + 1] : 99;
          const colRamp = ramps.get(col);
          const leftRamp = ramps.get(col - 1);
          const rightRamp = ramps.get(col + 1);
          const isSurface = r === top && !colRamp;
          let tile = null;
          let img = centerImg;
          if (isSurface) {
            // flat = mesmo nível (ou conectado a rampa); free = borda solta; tuck = curva interna
            const leftConnected = leftRamp && leftRamp.type === "up" && leftRamp.row === top;
            const rightConnected = rightRamp && rightRamp.type === "down" && rightRamp.row === top;
            const leftMode = leftConnected ? "flat" : col === 0 || topL > top ? "free" : topL < top ? "tuck" : "flat";
            const rightMode = rightConnected ? "flat" : col === mapCols - 1 || topR > top ? "free" : topR < top ? "tuck" : "flat";
            if (leftMode !== "tuck" && rightMode !== "tuck") {
              if (leftMode === "free" && rightMode === "free") img = topLImg || topImg;
              else if (leftMode === "free") img = topLImg || topImg;
              else if (rightMode === "free") img = topRImg || topImg;
              else img = topImg;
            } else {
              tile = getCornerTile(prefix, leftMode, rightMode);
              if (!tile) {
                if (leftMode === "tuck" && rightMode === "tuck") img = topImg;
                else if (leftMode === "tuck") img = topRImg || topImg;
                else img = topLImg || topImg;
              }
            }
          } else if (colRamp && r === top) {
            // Debaixo de rampa: sempre preenchimento sólido sem borda lateral vertical
            img = centerImg;
          } else {
            // Parede: contorno lateral só enquanto o lado está exposto (vazio/ar)
            const hasLeft = col > 0 && grid[sampleRow][col - 1] === "#";
            const hasRight = col < mapCols - 1 && grid[sampleRow][col + 1] === "#";
            if (!hasLeft && hasRight) img = leftImg || centerImg;
            else if (hasLeft && !hasRight) img = rightImg || centerImg;
            else img = centerImg;
          }

          if (tile) {
            // Tile com curvatura para cima: a "aba" do canto invade a célula de cima
            const litTile = getVibrantTile(tile.canvas);
            if (litTile) {
              const padPx = (tile.pad * TILE) / tile.h;
              cctx.drawImage(litTile, dx, dy - padPx, TILE + 1, TILE + padPx);
            }
          } else {
            // Blocos desenhados sem faixas de sombra por linha, para o terreno ficar contínuo
            const litImg = getVibrantTile(img);
            if (litImg) cctx.drawImage(litImg, dx, dy, TILE + 1, TILE + 1);
          }

          if (isSurface && !surfaceBlocked.has(col)) {
            drawSurfaceDetails(cctx, dx, dy, col, isSand);
          }
        } else if (ch === "=") {
          const leftSame = col > 0 && grid[sampleRow][col - 1] === "=";
          const rightSame = col < mapCols - 1 && grid[sampleRow][col + 1] === "=";
          let img = platM;
          if (!leftSame && rightSame) img = platL;
          else if (leftSame && !rightSame) img = platR;
          const litImg = getVibrantTile(img);
          if (litImg) cctx.drawImage(litImg, dx, dy, TILE + 1, TILE);
        }
      }
    }

    // Rampas suaves geradas diretamente da textura oficial (curva contínua embaixo e em cima, sem emendas).
    // A "casca" (contorno + camada clara + sombra + começo do corpo) vai até a primeira linha 100%
    // laranja do tile (areia: linha 30; grama: linha 28, em 64 px), então a borda de baixo da casca
    // termina em laranja e se mistura ao corpo ondulado, sem bico/corte na sombra clara.
    const capImg = getVibrantTile(topImg);
    const fillImg = getVibrantTile(centerImg);
    const rampCrustFrac = (isSand ? 30 : 28) / 64;
    for (const [col, ramp] of ramps.entries()) {
      paintRampColumn(cctx, col * TILE, ramp.row * TILE, ramp.type, capImg, fillImg, rampCrustFrac);
    }

    levelCacheCanvas = c;
    levelCacheExtraRows = extraRows;
  }

  function drawTiles() {
    const imgs = Assets.images;
    const isSand = levelData.theme === "sand";
    const hazardLiquid = imgs[isSand ? "lava_top" : "water_top"];
    const deepLiquid = imgs[isSand ? "lava" : "water"];

    const startCol = Math.max(0, Math.floor(camX / TILE));
    const endCol = Math.min(mapCols - 1, Math.ceil((camX + logicalWidth) / TILE));
    const extraBottomPx = Math.max(0, logicalHeight - worldOffsetY - LOGICAL_HEIGHT);
    const extraRows = Math.ceil(extraBottomPx / TILE);

    // 1º: Água (Mundo 1) ou lava (Mundo 2) com ondas animadas por buraco
    if (hazardLiquid) {
      const isLava = isSand;
      const baseTopY = (ROWS - 2) * TILE + 22;
      const bottomY = (ROWS + extraRows) * TILE + TILE;
      const liqScale = TILE / hazardLiquid.width;
      const speedMul = isLava ? 0.55 : 1;
      const ampMul = isLava ? 0.85 : 1;
      // O scroll precisa fechar no período do tile (TILE px) para nunca "reiniciar"
      const frontScroll = (animTime * (isLava ? 9 : 26)) % TILE;
      const backScroll = (animTime * (isLava ? 5 : 16)) % TILE;
      const SLICE = 2;

      // Coleta os buracos visíveis na última linha do mapa (ignorando os secos)
      const dryGaps = levelData.dryGaps || [];
      const spans = [];
      let c = startCol;
      while (c <= endCol) {
        if (grid[ROWS - 1][c] === "." || grid[ROWS - 1][c] === "~") {
          const spanStart = c;
          while (c <= endCol && (grid[ROWS - 1][c] === "." || grid[ROWS - 1][c] === "~")) c++;
          let gapStart = spanStart;
          while (gapStart > 0 && (grid[ROWS - 1][gapStart - 1] === "." || grid[ROWS - 1][gapStart - 1] === "~")) gapStart--;
          if (dryGaps.includes(gapStart)) continue;
          spans.push([spanStart, c]);
        } else {
          c++;
        }
      }

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      for (const [spanStart, spanEnd] of spans) {
        const wx0 = spanStart * TILE;
        const wx1 = spanEnd * TILE;
        const spanW = wx1 - wx0;

        // Camada de trás (mais alta e defasada): dá profundidade às ondas
        ctx.globalAlpha = 0.85;
        for (let dx = 0; dx < spanW; dx += SLICE) {
          const dw = Math.min(SLICE, spanW - dx);
          const sw = dw / liqScale;
          const wx = wx0 + dx;
          const wave = liquidWaveOffset(wx + dw / 2, animTime, 2.1, speedMul, ampMul);
          const dy = baseTopY - 5 + wave;
          const srcX = (wx + backScroll) / liqScale;
          drawLiquidSlice(hazardLiquid, srcX, sw, wx - camX, dy, dw, TILE);
        }
        ctx.globalAlpha = 1;

        // Camada da frente: crista (espuma/contorno) + corpo do líquido descendo
        for (let dx = 0; dx < spanW; dx += SLICE) {
          const dw = Math.min(SLICE, spanW - dx);
          const sw = dw / liqScale;
          const wx = wx0 + dx;
          const wave = liquidWaveOffset(wx + dw / 2, animTime, 0, speedMul, ampMul);
          const dy = baseTopY + wave;
          const destX = wx - camX;
          const srcX = (wx + frontScroll) / liqScale;

          // Corpo (água/lava profunda) repetido para baixo, alinhado com a crista
          if (deepLiquid) {
            let ty = dy + TILE;
            while (ty < bottomY) {
              drawLiquidSlice(deepLiquid, srcX, sw, destX, ty, dw, TILE);
              ty += TILE;
            }
          }
          // Crista por cima
          drawLiquidSlice(hazardLiquid, srcX, sw, destX, dy, dw, TILE);
        }
      }
      ctx.restore();
    }

    // 2º: Desenha o mapa inteiro em cache com UMA única chamada drawImage
    if (!levelCacheCanvas || levelCacheExtraRows !== extraRows) {
      buildLevelCache(extraRows);
    }
    const srcX = Math.max(0, camX);
    const srcW = Math.min(levelCacheCanvas.width - srcX, logicalWidth + 2);
    if (srcW > 0) {
      ctx.drawImage(
        levelCacheCanvas,
        srcX,
        0,
        srcW,
        levelCacheCanvas.height,
        srcX - camX,
        0,
        srcW,
        levelCacheCanvas.height
      );
    }
  }

  // Texto do HUD com sombra suave (sem contorno/fundo escuro)
  function drawHudText(text, x, y, fill, align = "left", font = "bold 20px Segoe UI, sans-serif") {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(15, 23, 42, 0.5)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // ==================== HUD ====================
  // Ícones e textos soltos sobre o cenário, com sombra suave (sem cápsulas, fundos ou contornos escuros)
  // Relógio desenhado em branco com sombra suave (sem anel escuro)
  function drawHudClock(cx, cy, r, color) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = color;
    ctx.shadowColor = "rgba(15, 23, 42, 0.5)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.55);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + r * 0.42, cy + r * 0.22);
    ctx.stroke();
    ctx.restore();
  }

  function drawHUD() {
    const imgs = Assets.images;
    const W = logicalWidth;

    // ----- Esquerda: moedas (ícone + número, sem fundo) -----
    if (imgs.coin_a) ctx.drawImage(imgs.coin_a, 14, 8, 46, 46);
    drawHudText(`${levelCoins}/${levelTotalCoins}`, 65, 41, "#ffffff", "left", "900 25px 'Segoe UI', sans-serif");

    if (player.hasShield) {
      if (imgs.star) ctx.drawImage(imgs.star, 16, 56, 30, 30);
      drawHudText("ESCUDO", 52, 79, "#7dd3fc", "left", "800 15px 'Segoe UI', sans-serif");
    }

    // ----- Direita: corações (sem fundo) -----
    for (let i = 0; i < 3; i++) {
      if (imgs.heart) {
        ctx.save();
        ctx.globalAlpha = i < hp ? 1 : 0.28;
        ctx.drawImage(imgs.heart, W - 140 + i * 42, 10, 40, 40);
        ctx.restore();
      }
    }

    // ----- Centro: relógio + tempo (sem cápsula escura e sem barra de progresso) -----
    const cx = W / 2;
    const secs = Math.max(0, Math.ceil(timeLeft));
    const urgent = secs <= 15;
    const pulse = urgent ? 0.5 + 0.5 * Math.sin(animTime * 9) : 0;
    const tY = 56;
    const label = `${secs}s`;
    ctx.save();
    ctx.font = "900 23px 'Segoe UI', sans-serif";
    const tw = ctx.measureText(label).width;
    ctx.restore();
    const totalW = 24 + 8 + tw;
    const tx = cx - totalW / 2;
    drawHudClock(tx + 12, tY + 17, 9.5, urgent ? "#fecaca" : "#ffffff");
    drawHudText(
      label,
      tx + 32,
      tY + 25,
      urgent ? (pulse > 0.55 ? "#ff9a9a" : "#fecaca") : "#ffffff",
      "left",
      "900 23px 'Segoe UI', sans-serif"
    );
  }

  // Projétil arremessado pelo barnacle: a "bolinha" original dele (a mesma bola
  // amarela/laranja que aparece na boca do mob nos sprites do Kenney), redonda,
  // com contorno e brilho — nada de espinhos.
  let thrownSprite = null;
  function getThrownSprite() {
    if (thrownSprite) return thrownSprite;
    const size = 28;
    const ss = 4; // supersampling para a bolinha ficar bem lisa
    const c = document.createElement("canvas");
    c.width = size * ss;
    c.height = size * ss;
    const g = c.getContext("2d");
    g.scale(ss, ss);
    const cx = 14;
    const cy = 14;
    const r = 9.6;
    // Corpo da bolinha: gradiente amarelo -> laranja (mesmas cores do sprite original)
    const grad = g.createRadialGradient(cx - 3.2, cy - 3.6, 1.2, cx, cy, r + 1.5);
    grad.addColorStop(0, "#fff0a8");
    grad.addColorStop(0.32, "#fdd13a");
    grad.addColorStop(0.72, "#faba2d");
    grad.addColorStop(1, "#e6951a");
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();
    // Contorno escuro no mesmo estilo dos sprites do jogo
    g.lineWidth = 2.6;
    g.strokeStyle = OUTLINE_COLOR;
    g.lineJoin = "round";
    g.stroke();
    // Brilho branco (upper-left) + reflexo menor
    g.fillStyle = "rgba(255, 255, 255, 0.96)";
    g.beginPath();
    g.ellipse(cx - 3.1, cy - 3.4, 2.6, 1.9, -0.7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255, 255, 255, 0.6)";
    g.beginPath();
    g.arc(cx - 0.4, cy - 5.6, 1.05, 0, Math.PI * 2);
    g.fill();
    thrownSprite = c;
    return c;
  }

  // Portal: junta door_open_top + door_open num único canvas (sem emenda)
  let portalSprite = null;
  function getPortalSprite() {
    if (portalSprite) return portalSprite;
    const imgs = Assets.images;
    const topImg = imgs.door_open_top;
    const botImg = imgs.door_open;
    if (!topImg || !botImg) return null;
    const w = Math.max(topImg.naturalWidth || topImg.width, botImg.naturalWidth || botImg.width);
    const hTop = topImg.naturalHeight || topImg.height;
    const hBot = botImg.naturalHeight || botImg.height;
    if (!w || !hTop || !hBot) return null;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = hTop + hBot;
    const cx = c.getContext("2d");
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = "high";
    cx.drawImage(topImg, 0, 0, topImg.naturalWidth || topImg.width, hTop, 0, 0, w, hTop);
    cx.drawImage(botImg, 0, 0, botImg.naturalWidth || botImg.width, hBot, 0, hTop, w, hBot);
    portalSprite = { canvas: c, w, h: TILE * 2 };
    return portalSprite;
  }

  function render() {
    if (!levelData) return;

    camX = cameraX;
    ctx.save();
    ctx.scale(viewScale, viewScale);

    drawBackground();

    ctx.save();
    ctx.translate(0, worldOffsetY);

    const imgs = Assets.images;

    drawTiles();

    // Apenas tochas animadas (decorações estáticas já estão no cache!)
    for (const deco of decorations) {
      if (deco.type !== "torch") continue;
      const img = Math.floor(animTime * 6) % 2 === 0 ? imgs.torch_on_a : imgs.torch_on_b;
      if (img) {
        ctx.drawImage(img, deco.x - camX, deco.y, TILE, TILE);
      }
    }

    // Plataformas móveis (desenhadas com blocos inteiros sem esticar)
    const isSandTheme = levelData.theme === "sand";
    const pPrefix = isSandTheme ? "sand" : "grass";
    const mPlatL = imgs[`${pPrefix}_plat_l`];
    const mPlatM = imgs[`${pPrefix}_plat_m`];
    const mPlatR = imgs[`${pPrefix}_plat_r`];
    for (const plat of movingPlatforms) {
      const dx = Math.round(plat.x - camX);
      const dy = Math.round(plat.y);
      const count = plat.tiles || 3;
      // Sombra suave embaixo da plataforma
      ctx.save();
      ctx.fillStyle = "rgba(15, 35, 45, 0.14)";
      ctx.beginPath();
      ctx.ellipse(dx + (count * TILE) / 2, dy + TILE + 2, count * TILE * 0.46, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      for (let i = 0; i < count; i++) {
        const img = i === 0 ? mPlatL : i === count - 1 ? mPlatR : mPlatM;
        const litImg = getVibrantTile(img);
        if (litImg) {
          ctx.drawImage(litImg, dx + i * TILE, dy, i < count - 1 ? TILE + 1 : TILE, TILE);
        }
      }
    }

    // Molas (esticada quando acabou de impulsionar)
    for (const sp of springs) {
      const img = sp.anim > 0.12 ? imgs.spring_out : imgs.spring;
      if (img) ctx.drawImage(img, Math.round(sp.x - camX), sp.y, TILE, TILE);
    }

    // Alavancas (esquerda = desligada, direita = ligada)
    for (const lv of levers) {
      const img = lv.on ? imgs.lever_right : imgs.lever_left;
      if (img) ctx.drawImage(img, Math.round(lv.x - camX), lv.y, TILE, TILE);
    }

    // Espinhos
    for (const sp of spikes) {
      if (imgs.spikes) {
        ctx.drawImage(imgs.spikes, Math.round(sp.tileX - camX), sp.tileY, TILE, TILE);
      }
    }

    // Moedas (rotação mais lenta e suave)
    const coinFrame = Math.floor(animTime * 2.2) % 2 === 0 ? imgs.coin_a : imgs.coin_b;
    for (const coin of coins) {
      if (coin.collected) continue;
      const bob = Math.sin(animTime * 4 + coin.x * 0.05) * 3;
      if (coinFrame) {
        ctx.drawImage(coinFrame, Math.round(coin.x - camX - 18), Math.round(coin.y - 18 + bob), 36, 36);
      }
    }

    // Escudos (Estrela)
    for (const sh of shields) {
      if (sh.collected) continue;
      const bob = Math.sin(animTime * 5 + sh.x) * 4;
      if (imgs.star) {
        ctx.drawImage(imgs.star, Math.round(sh.x - camX - 20), Math.round(sh.y - 20 + bob), 40, 40);
      }
    }

    // Bandeira de saída original da Kenney + Porta de pedra após a bandeira
    if (goal) {
      const flagPrefix = levelData.theme === "sand" ? "flag_yellow" : "flag_green";
      const flagImg = Math.floor(animTime * 4) % 2 === 0 ? imgs[`${flagPrefix}_a`] : imgs[`${flagPrefix}_b`];
      const flagX = Math.round(goal.tileX - camX);
      if (flagImg) {
        ctx.drawImage(flagImg, flagX, goal.tileY - 12, TILE, TILE + 12);
      }

      // Portal: bloco de cima + bloco de baixo grudados em um único sprite,
      // desenhado com um só drawImage para não aparecer linha de emenda entre eles
      const portal = getPortalSprite();
      if (portal) {
        const doorX = Math.round(goal.tileX + TILE * 1.35 - camX);
        ctx.drawImage(portal.canvas, doorX, goal.tileY - TILE, TILE, portal.h);
      }
    }

    // Inimigos
    const enemyFrame = Math.floor(animTime * 6) % 2 === 0 ? "a" : "b";
    for (const en of enemies) {
      let img = null;
      if (en.type === "barnacle") {
        // Olho aberto enquanto mira/antes de atirar; fecha o olho ao atirar
        if (en.throwAnim > 0 && en.throwAnim <= 0.18) img = imgs.barnacle_rest;
        else if (en.throwAnim > 0.18) img = imgs.barnacle_b;
        else img = imgs.barnacle_a;
      } else if (en.type === "frog") {
        if (!en.onGround) img = en.jumping ? imgs.frog_jump : imgs.frog_idle;
        else if (en.hopTimer < 0.14) img = imgs.frog_rest;
        else img = imgs.frog_idle;
      } else {
        img = imgs[`${en.type}_${enemyFrame}`];
      }
      const dx = Math.round(en.x - camX);
      const dy = Math.round(en.y);
      if (img) {
        ctx.save();
        let sx = 1;
        let sy = 1;
        if (en.type === "frog") {
          if (!en.onGround && en.jumping) {
            sx = 0.94;
            sy = 1.08;
          }
        } else if (en.type === "barnacle") {
          if (en.throwAnim > 0.16) {
            sx = 1.08;
            sy = 0.9;
          }
        } else if (en.turnTimer > 0) {
          sx = 0.95;
          sy = 1.04;
        }
        ctx.translate(dx + en.w / 2, dy + en.h / 2);
        // Inclina o sprite na mesma inclinação da rampa (antes do espelhamento de direção)
        if (en.tilt) ctx.rotate(en.tilt);
        // Sprites da Kenney olham para a esquerda por padrão (barnacle é simétrico)
        if (en.type !== "barnacle" && en.dir > 0) {
          ctx.scale(-sx, sy);
        } else {
          ctx.scale(sx, sy);
        }
        // O sprite (44px) é desenhado 2px mais para baixo (-27 em vez de -29) para o contorno
        // de baixo do mob encostar/sobrepor levemente a linha do chão, sem espaço visível.
        ctx.drawImage(img, -22, -27, 44, 44);
        ctx.restore();
      }
    }

    // Projéteis dos inimigos (arremessados em arco)
    for (const pr of projectiles) {
      const px = Math.round(pr.x - camX);
      const py = Math.round(pr.y);
      const sprite = pr.kind === "fireball" && imgs.fireball ? imgs.fireball : getThrownSprite();
      ctx.save();
      ctx.translate(px + pr.w / 2, py + pr.h / 2);
      ctx.rotate(pr.angle || 0);
      ctx.drawImage(sprite, -13, -13, 26, 26);
      ctx.restore();
    }

    // Jogador
    if (!(player.invulnTimer > 0 && Math.floor(animTime * 16) % 2 === 0)) {
      let state = "front";
      if (!player.onGround) state = "jump";
      else if (Math.abs(player.vx) > 10) state = Math.floor(player.walkTimer) % 2 === 0 ? "walk_a" : "walk_b";

      // Fallback: se a imagem do estado (ex.: pulo) não tiver carregado, usa outra do
      // personagem para o jogador nunca ficar invisível.
      let pImg =
        imgs[`char_${selectedChar}_${state}`] ||
        imgs[`char_${selectedChar}_walk_a`] ||
        imgs[`char_${selectedChar}_front`] ||
        imgs[`char_${selectedChar}_idle`];
      if (!pImg) {
        for (const color of ["green", "pink", "purple", "yellow", "beige"]) {
          pImg = imgs[`char_${color}_${state}`] || imgs[`char_${color}_front`] || imgs[`char_${color}_idle`];
          if (pImg) break;
        }
      }
      const px = Math.round(player.x - camX);
      const py = Math.round(player.y);

      if (player.hasShield) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px + player.w / 2, py + player.h / 2, 26, 0, Math.PI * 2);
        ctx.stroke();
        if (imgs.star) {
          const sx = px + player.w / 2 + Math.cos(animTime * 4) * 24 - 9;
          const sy = py + player.h / 2 + Math.sin(animTime * 4) * 24 - 9;
          ctx.drawImage(imgs.star, sx, sy, 18, 18);
        }
        ctx.restore();
      }

      if (pImg) {
        ctx.save();
        ctx.translate(px + player.w / 2, py + player.h / 2);
        if (player.facing < 0) ctx.scale(-1, 1);
        ctx.drawImage(pImg, -31, -40, 62, 62);
        ctx.restore();
      } else {
        // Último recurso (se nenhuma imagem de personagem carregou): desenha um capacete simples
        ctx.save();
        ctx.translate(px + player.w / 2, py + player.h / 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#1e293b";
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.arc(0, -1, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = player.hasShield ? "#34d399" : "#22c55e";
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-3.5, 0, 2, 0, Math.PI * 2);
        ctx.arc(3.5, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Partículas
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // Fim do worldOffsetY

    drawHUD();
    ctx.restore();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min(0.033, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Inicializa assets e carrega a primeira fase como prévia ao fundo do menu
  updateSoundUI();
  Assets.loadAll().then(() => {
    loadLevel(0);
    requestAnimationFrame(loop);
  });
})();
