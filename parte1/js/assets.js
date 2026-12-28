const Assets = (() => {
  const images = {};
  const sounds = {};
  let muted = true;
  let masterVolume = 1.0;

  const CHAR_COLORS = ["green", "pink", "purple", "yellow", "beige"];
  const CHAR_STATES = ["idle", "front", "walk_a", "walk_b", "jump", "hit"];

  const imageManifest = {
    // Backgrounds
    bg_sky: "assets/backgrounds/background_solid_sky.png",
    bg_clouds: "assets/backgrounds/background_clouds.png",
    bg_fade_hills: "assets/backgrounds/background_fade_hills.png",
    bg_fade_trees: "assets/backgrounds/background_fade_trees.png",
    bg_fade_desert: "assets/backgrounds/background_fade_desert.png",
    bg_color_hills: "assets/backgrounds/background_color_hills.png",
    bg_color_trees: "assets/backgrounds/background_color_trees.png",
    bg_color_desert: "assets/backgrounds/background_color_desert.png",
    bg_shroom_grass: "assets/backgrounds/shroom_bg_grass.png",
    bg_shroom_desert: "assets/backgrounds/shroom_bg_desert.png",
    // Elementos de cenário (pacote Background Elements Remastered, do Kenney) para as dunas do deserto
    bg_pyramid: "assets/backgrounds/bg_pyramid.png",
    bg_palm: "assets/backgrounds/bg_palm.png",
    bg_tree_dead: "assets/backgrounds/bg_tree_dead.png",
    bg_cactus1: "assets/backgrounds/bg_cactus1.png",
    bg_cactus2: "assets/backgrounds/bg_cactus2.png",
    bg_cactus3: "assets/backgrounds/bg_cactus3.png",

    // Grass terrain
    grass_top: "assets/tiles/terrain_grass_block_top.png",
    grass_top_l: "assets/tiles/terrain_grass_block_top_left.png",
    grass_top_r: "assets/tiles/terrain_grass_block_top_right.png",
    grass_l: "assets/tiles/terrain_grass_block_left.png",
    grass_r: "assets/tiles/terrain_grass_block_right.png",
    grass_center: "assets/tiles/terrain_grass_block_center.png",
    grass_block: "assets/tiles/terrain_grass_block.png",
    grass_plat_l: "assets/tiles/terrain_grass_horizontal_left.png",
    grass_plat_m: "assets/tiles/terrain_grass_horizontal_middle.png",
    grass_plat_r: "assets/tiles/terrain_grass_horizontal_right.png",
    grass_ramp: "assets/tiles/terrain_grass_ramp_short_b.png",

    // Sand terrain
    sand_top: "assets/tiles/terrain_sand_block_top.png",
    sand_top_l: "assets/tiles/terrain_sand_block_top_left.png",
    sand_top_r: "assets/tiles/terrain_sand_block_top_right.png",
    sand_l: "assets/tiles/terrain_sand_block_left.png",
    sand_r: "assets/tiles/terrain_sand_block_right.png",
    sand_center: "assets/tiles/terrain_sand_block_center.png",
    sand_block: "assets/tiles/terrain_sand_block.png",
    sand_plat_l: "assets/tiles/terrain_sand_horizontal_left.png",
    sand_plat_m: "assets/tiles/terrain_sand_horizontal_middle.png",
    sand_plat_r: "assets/tiles/terrain_sand_horizontal_right.png",
    sand_ramp: "assets/tiles/terrain_sand_ramp_short_b.png",

    // Water & Lava (para os buracos, estilo Sample A / Sample B)
    water_top: "assets/tiles/water_top.png",
    water: "assets/tiles/water.png",
    lava_top: "assets/tiles/lava_top.png",
    lava: "assets/tiles/lava.png",

    // Porta / Projéteis
    door_open: "assets/tiles/door_open.png",
    door_open_top: "assets/tiles/door_open_top.png",
    fireball: "assets/tiles/fireball.png",
    bomb: "assets/tiles/bomb.png",

    // Moving platform & props
    bridge: "assets/tiles/bridge.png",
    plank: "assets/tiles/block_plank.png",
    bush: "assets/tiles/bush.png",
    cactus: "assets/tiles/cactus.png",
    rock: "assets/tiles/rock.png",
    grass_deco: "assets/tiles/grass.png",
    grass_purple: "assets/tiles/grass_purple.png",
    sign_left: "assets/tiles/sign_left.png",
    mushroom_red: "assets/tiles/mushroom_red.png",
    mushroom_brown: "assets/tiles/mushroom_brown.png",
    fence: "assets/tiles/fence.png",
    fence_broken: "assets/tiles/fence_broken.png",
    bricks_brown: "assets/tiles/bricks_brown.png",
    torch_on_a: "assets/tiles/torch_on_a.png",
    torch_on_b: "assets/tiles/torch_on_b.png",
    hill: "assets/tiles/hill.png",
    hill_top: "assets/tiles/hill_top.png",
    hill_top_smile: "assets/tiles/hill_top_smile.png",
    spring: "assets/tiles/spring.png",
    spring_out: "assets/tiles/spring_out.png",
    lever_left: "assets/tiles/lever_left.png",
    lever_right: "assets/tiles/lever_right.png",
    sign_exit: "assets/tiles/sign_exit.png",
    sign_right: "assets/tiles/sign_right.png",

    // Fundo em camadas (chão falso montado com tiles do Kenney)
    bg_grass_top_l: "assets/tiles/terrain_grass_block_top_left.png",
    bg_grass_top_r: "assets/tiles/terrain_grass_block_top_right.png",
    bg_grass_bottom: "assets/tiles/terrain_grass_block_bottom.png",
    bg_grass_bottom_l: "assets/tiles/terrain_grass_block_bottom_left.png",
    bg_grass_bottom_r: "assets/tiles/terrain_grass_block_bottom_right.png",
    bg_sand_top_l: "assets/tiles/terrain_sand_block_top_left.png",
    bg_sand_top_r: "assets/tiles/terrain_sand_block_top_right.png",
    bg_sand_bottom: "assets/tiles/terrain_sand_block_bottom.png",
    bg_sand_bottom_l: "assets/tiles/terrain_sand_block_bottom_left.png",
    bg_sand_bottom_r: "assets/tiles/terrain_sand_block_bottom_right.png",
    cloud_l: "assets/tiles/terrain_grass_cloud_left.png",
    cloud_m: "assets/tiles/terrain_grass_cloud_middle.png",
    cloud_r: "assets/tiles/terrain_grass_cloud_right.png",
    sand_cloud_l: "assets/tiles/terrain_sand_cloud_left.png",
    sand_cloud_m: "assets/tiles/terrain_sand_cloud_middle.png",
    sand_cloud_r: "assets/tiles/terrain_sand_cloud_right.png",
    hill_bg_large: "assets/tiles/hill_bg_large.png",
    hill_bg_small: "assets/tiles/hill_bg_small.png",
    hill_bg_large_alt: "assets/tiles/hill_bg_large_alt.png",
    hill_bg_small_alt: "assets/tiles/hill_bg_small_alt.png",
    tall_shroom_red: "assets/tiles/tall_shroom_red.png",
    tall_shroom_brown: "assets/tiles/tall_shroom_brown.png",
    tall_shroom_tan: "assets/tiles/tall_shroom_tan.png",
    tiny_shroom_red: "assets/tiles/tiny_shroom_red.png",
    tiny_shroom_brown: "assets/tiles/tiny_shroom_brown.png",
    tiny_shroom_tan: "assets/tiles/tiny_shroom_tan.png",
    bush_big: "assets/tiles/bush_big.png",

    // Collectibles, hazards, goals
    coin_a: "assets/tiles/coin_gold.png",
    coin_b: "assets/tiles/coin_gold_side.png",
    star: "assets/tiles/star.png",
    spikes: "assets/tiles/spikes.png",
    flag_green_a: "assets/tiles/flag_green_a.png",
    flag_green_b: "assets/tiles/flag_green_b.png",
    flag_yellow_a: "assets/tiles/flag_yellow_a.png",
    flag_yellow_b: "assets/tiles/flag_yellow_b.png",

    // HUD (sem borda branca)
    heart: "assets/tiles/heart.png",
    hud_heart: "assets/tiles/hud_heart.png",
    hud_heart_empty: "assets/tiles/hud_heart_empty.png",
    hud_coin: "assets/tiles/hud_coin.png",

    // Enemies
    slime_normal_a: "assets/enemies/slime_normal_walk_a.png",
    slime_normal_b: "assets/enemies/slime_normal_walk_b.png",
    slime_fire_a: "assets/enemies/slime_fire_walk_a.png",
    slime_fire_b: "assets/enemies/slime_fire_walk_b.png",
    slime_spike_a: "assets/enemies/slime_spike_walk_a.png",
    slime_spike_b: "assets/enemies/slime_spike_walk_b.png",
    slime_block_a: "assets/enemies/slime_block_walk_a.png",
    slime_block_b: "assets/enemies/slime_block_walk_b.png",
    snail_a: "assets/enemies/snail_walk_a.png",
    snail_b: "assets/enemies/snail_walk_b.png",
    mouse_a: "assets/enemies/mouse_walk_a.png",
    mouse_b: "assets/enemies/mouse_walk_b.png",
    ladybug_a: "assets/enemies/ladybug_walk_a.png",
    ladybug_b: "assets/enemies/ladybug_walk_b.png",
    worm_normal_a: "assets/enemies/worm_normal_move_a.png",
    worm_normal_b: "assets/enemies/worm_normal_move_b.png",
    worm_ring_a: "assets/enemies/worm_ring_move_a.png",
    worm_ring_b: "assets/enemies/worm_ring_move_b.png",
    bee_a: "assets/enemies/bee_a.png",
    bee_b: "assets/enemies/bee_b.png",
    frog_rest: "assets/enemies/frog_rest.png",
    frog_idle: "assets/enemies/frog_idle.png",
    frog_jump: "assets/enemies/frog_jump.png",
    barnacle_rest: "assets/enemies/barnacle_attack_rest.png",
    barnacle_a: "assets/enemies/barnacle_attack_a.png",
    barnacle_b: "assets/enemies/barnacle_attack_b.png",
  };

  for (const color of CHAR_COLORS) {
    for (const state of CHAR_STATES) {
      imageManifest[`char_${color}_${state}`] = `assets/characters/character_${color}_${state}.png`;
    }
    imageManifest[`hud_char_${color}`] = `assets/tiles/hud_player_helmet_${color}.png`;
  }

  const soundManifest = {
    jump: "assets/sounds/sfx_jump.ogg",
    coin: "assets/sounds/sfx_coin.ogg",
    shield: "assets/sounds/sfx_gem.ogg",
    hurt: "assets/sounds/sfx_hurt.ogg",
    shieldBreak: "assets/sounds/sfx_disappear.ogg",
    win: "assets/sounds/sfx_magic.ogg",
    select: "assets/sounds/sfx_select.ogg",
    bump: "assets/sounds/sfx_bump.ogg",
  };

  // Carrega uma imagem com novas tentativas: no preview do app algumas requisições
  // falham de forma intermitente (ERR_UNKNOWN_URL_SCHEME/ERR_FAILED) quando muitas
  // imagens são pedidas de uma vez. Tentar de novo com um pequeno intervalo resolve.
  function loadImageWithRetry(key, src, attempts = 7) {
    return new Promise((resolve) => {
      let attempt = 0;
      const tryLoad = () => {
        attempt++;
        const img = new Image();
        img.onload = () => {
          images[key] = img;
          resolve(true);
        };
        img.onerror = () => {
          if (attempt >= attempts) {
            console.warn("Falha ao carregar imagem:", src);
            resolve(false);
            return;
          }
          setTimeout(tryLoad, 50 * attempt + Math.floor(Math.random() * 40));
        };
        img.src = attempt === 1 ? src : `${src}?retry=${attempt}`;
      };
      tryLoad();
    });
  }

  function loadAll() {
    // Carrega em pequenos lotes (em vez de disparar ~110 requisições de uma vez)
    const entries = Object.entries(imageManifest);
    const CONCURRENCY = 6;
    let next = 0;
    const runWorker = () => {
      if (next >= entries.length) return Promise.resolve();
      const [key, src] = entries[next++];
      return loadImageWithRetry(key, src).then(runWorker);
    };
    const workers = [];
    for (let i = 0; i < CONCURRENCY; i++) workers.push(runWorker());

    for (const [key, src] of Object.entries(soundManifest)) {
      const audio = new Audio(src);
      audio.preload = "auto";
      sounds[key] = audio;
    }

    // Depois dos lotes, confere se faltou alguma imagem e tenta de novo só as que faltaram
    const retryMissing = (round) => {
      const missing = entries.filter(([key]) => !images[key]);
      if (missing.length === 0 || round > 2) return Promise.resolve();
      return new Promise((res) => setTimeout(res, 120)).then(() =>
        Promise.all(missing.map(([key, src]) => loadImageWithRetry(key, src, 5))).then(() => retryMissing(round + 1))
      );
    };

    return Promise.all(workers).then(() => retryMissing(0));
  }

  function playSound(name, volume = 0.55) {
    if (muted || masterVolume <= 0) return;
    const base = sounds[name];
    if (!base) return;
    try {
      const clone = base.cloneNode();
      clone.volume = Math.max(0, Math.min(1, volume * masterVolume));
      clone.play().catch(() => {});
    } catch (_) {}
  }

  function setMasterVolume(val) {
    masterVolume = Math.max(0, Math.min(1, val));
    if (bgmGain && audioCtx) {
      bgmGain.gain.setTargetAtTime(muted ? 0 : 0.06 * masterVolume, audioCtx.currentTime, 0.05);
    }
  }

  function getMasterVolume() {
    return masterVolume;
  }

  function toggleMute() {
    muted = !muted;
    if (bgmGain && audioCtx) {
      bgmGain.gain.setTargetAtTime(muted ? 0 : 0.06 * masterVolume, audioCtx.currentTime, 0.05);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  // ==================== TRILHA SONORA SUAVE E DINÂMICA ====================
  let audioCtx = null;
  let bgmGain = null;
  let bgmFilter = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let bgmIntervalMs = 240;

  // Melodia mais longa (64 passos com seção A e B) e pausas para não ficar enjoativa
  const MELODY = [
    // Seção A (alegre e leve)
    523.25, 0, 587.33, 659.25, 0, 587.33, 523.25, 0,
    440.00, 0, 493.88, 523.25, 0, 392.00, 0, 0,
    349.23, 0, 440.00, 523.25, 0, 493.88, 440.00, 0,
    392.00, 0, 0, 440.00, 392.00, 0, 0, 0,
    // Seção B (variação suave)
    659.25, 0, 587.33, 523.25, 0, 587.33, 659.25, 0,
    587.33, 0, 523.25, 493.88, 0, 440.00, 0, 0,
    349.23, 0, 440.00, 523.25, 0, 587.33, 659.25, 0,
    523.25, 0, 0, 392.00, 523.25, 0, 0, 0,
  ];
  const BASS = [
    130.81, 0, 0, 196.00, 0, 0, 130.81, 0,
    110.00, 0, 0, 164.81, 0, 0, 110.00, 0,
    174.61, 0, 0, 130.81, 0, 0, 174.61, 0,
    196.00, 0, 0, 146.83, 196.00, 0, 0, 0,
    164.81, 0, 0, 220.00, 0, 0, 164.81, 0,
    146.83, 0, 0, 196.00, 0, 0, 146.83, 0,
    174.61, 0, 0, 220.00, 0, 0, 196.00, 0,
    130.81, 0, 0, 196.00, 130.81, 0, 0, 0,
  ];

  function playNote(freq, duration, type, relGain) {
    if (!audioCtx || !bgmFilter || freq <= 0) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(relGain, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(bgmFilter);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function scheduleNextBeat() {
    bgmTimer = setTimeout(() => {
      if (!muted && masterVolume > 0) {
        const idx = bgmStep % MELODY.length;
        const durScale = bgmIntervalMs / 240;
        playNote(MELODY[idx], 0.28 * durScale, "sine", 0.65);
        playNote(BASS[idx], 0.34 * durScale, "triangle", 0.35);
        bgmStep++;
      }
      scheduleNextBeat();
    }, bgmIntervalMs);
  }

  function setMusicSpeed(timeLeft, timeLimit = 60) {
    // Normal (240ms) até 30s; acelera suavemente até 125ms quando o tempo está acabando
    if (timeLeft >= 30) {
      bgmIntervalMs = 240;
    } else {
      const ratio = Math.max(0, Math.min(1, 1 - timeLeft / 30));
      bgmIntervalMs = Math.round(240 - ratio * 115);
    }
  }

  function startMusic() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
      bgmGain = audioCtx.createGain();
      bgmGain.gain.value = muted ? 0 : 0.055 * masterVolume;
      bgmFilter = audioCtx.createBiquadFilter();
      bgmFilter.type = "lowpass";
      bgmFilter.frequency.value = 950;
      bgmFilter.connect(bgmGain);
      bgmGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    if (bgmTimer) return;
    scheduleNextBeat();
  }

  return { loadAll, images, playSound, toggleMute, isMuted, setMasterVolume, getMasterVolume, startMusic, setMusicSpeed };
})();
