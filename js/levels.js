// 4 fases com terreno que sobe e desce (ladeiras, platôs, descidas longas e penhascos) e plataformas
// com interação de verdade:
//   - movingPlatforms (axis "x"): plataformas que atravessam fossos; algumas só andam depois da alavanca;
//   - movingPlatforms (axis "y"): elevadores verticais que levam de um platô baixo até um penhasco alto
//     (e voltam), com pausa curta nas pontas para embarcar/descer com calma;
//   - levers: alavancas no chão/platô que ligam (uma vez) a plataforma indicada em "platform";
//   - springs: molas que quicam o jogador (~5,8 blocos de altura) até plataformas altas com moeda/escudo.
// Sapos têm rota fixa só por chão/plataformas retas e SEMPRE se movem pulando (nunca deslizam nem pulam
// em rampas). Barnacles ficam em plataformas e arremessam projéteis em arco.
// Ilha final padronizada nas 4 fases: 10 blocos de chão, bandeira em W-5 e portal sempre à mesma distância.
// Legenda do mapa:
//   # = chão sólido (degraus de 1 bloco viram rampas automáticas; degraus de 2+ blocos são penhascos)
//   = = plataforma aérea (passa por baixo, desce com S/Seta Baixo)
//   ~ = não usado no mapa (água/lava são desenhadas nos buracos)
//   ^ = espinhos (sempre apoiados em # ou =)
//   C = moeda | S = escudo | P = spawn do jogador | F = bandeira de chegada (W-5)
// Dados extras por fase: movingPlatforms, springs, levers, enemies (com route/loopFrom dos sapos) e decorations
// (inclui plantas, flores, cogumelos e pedras dos pacotes Base/Extra/Mushroom do Kenney).
window.LEVELS = [
  // =====================================================================
  // FASE 1 - Trilha dos Slimes (Mundo 1: Colinas Verdes - Dificuldade 1/4)
  // =====================================================================
  {
    id: 1,
    world: 1,
    worldName: "Colinas Verdes",
    name: "Trilha dos Slimes",
    theme: "grass",
    timeLimit: 80,
    map: [
      //0         1         2         3         4         5         6         7         8         9        
      //012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678
      "...................................................................................................", // 0
      "...................................................................................................", // 1
      "...................................................................................................", // 2
      "................................................................C.S................................", // 3
      "................................=======.......................=====................................", // 4
      ".............................C................C......................===...........................", // 5
      "...........................====....................................................................", // 6
      "............C..............................##########.....................====.....................", // 7
      "..........................########.........###########.............................................", // 8
      "..P......#######.........##########........############......#######.........C.....^^.........F....", // 9
      "#####################..##################..################################......######..##########", // 10
      "#####################..##################..################################......######..##########", // 11
    ],
    movingPlatforms: [
      { axis: "y", col: 41, row: 7, widthTiles: 2, minRow: 7, maxRow: 10, speed: 55, dir: 1 },
      { col: 75, row: 10, widthTiles: 3, minCol: 75, maxCol: 78, speed: 70 },
    ],
    springs: [
      { col: 64, row: 8 },
    ],
    levers: [
      { col: 38, row: 9, platform: 0 },
    ],
    enemies: [
      { type: "slime_normal", col: 15, row: 8, speed: 66 },
      { type: "slime_block", col: 48, row: 6, speed: 74, minCol: 43, maxCol: 68 },
      { type: "frog", col: 27, row: 7, route: [ { c: 27.4, r: 8 }, { c: 28.5, r: 6 }, { c: 32.7, r: 4 }, { c: 30.3, r: 6 }, { c: 32.7, r: 8 } ] },
      { type: "frog", col: 72, row: 9, route: [ { c: 72.5, r: 10 }, { c: 75.5, r: 7 }, { c: 71.25, r: 5 } ] },
    ],
    decorations: [
      { type: "hill", col: 6, row: 9 },
      { type: "hill_top", col: 6, row: 8 },
      { type: "hill", col: 11, row: 8 },
      { type: "hill", col: 11, row: 7 },
      { type: "hill", col: 11, row: 6 },
      { type: "hill_top", col: 11, row: 5 },
      { type: "hill_top", col: 18, row: 9 },
      { type: "hill_top", col: 23, row: 9 },
      { type: "hill", col: 31, row: 7 },
      { type: "hill", col: 31, row: 6 },
      { type: "hill_top", col: 31, row: 5 },
      { type: "hill_top", col: 36, row: 9 },
      { type: "hill", col: 44, row: 6 },
      { type: "hill_top", col: 44, row: 5 },
      { type: "hill", col: 61, row: 8 },
      { type: "hill", col: 61, row: 7 },
      { type: "hill_top", col: 61, row: 6 },
      { type: "hill_top", col: 70, row: 9 },
      { type: "hill", col: 82, row: 9 },
      { type: "hill_top", col: 82, row: 8 },
      { type: "hill_top", col: 90, row: 9 },
      { type: "sign_right", col: 4, row: 9 },
      { type: "bush", col: 7, row: 9 },
      { type: "mushroom_red", col: 14, row: 8 },
      { type: "fence", col: 19, row: 9 },
      { type: "grass_deco", col: 37, row: 9 },
      { type: "fence", col: 40, row: 9 },
      { type: "mushroom_brown", col: 51, row: 6 },
      { type: "grass_deco", col: 58, row: 9 },
      { type: "fence", col: 73, row: 9 },
      { type: "fence", col: 86, row: 9 },
      { type: "grass_deco", col: 96, row: 9 },
      { type: "bush", col: 97, row: 9 },
      { type: "tiny_shroom_tan", col: 10, row: 8 },
      { type: "tall_shroom_red", col: 13, row: 8 },
      { type: "grass_purple", col: 17, row: 9 },
      { type: "tiny_shroom_brown", col: 20, row: 9 },
      { type: "tiny_shroom_red", col: 26, row: 7 },
      { type: "rock", col: 33, row: 7 },
      { type: "tiny_shroom_red", col: 39, row: 9 },
      { type: "grass_purple", col: 43, row: 6 },
      { type: "tall_shroom_brown", col: 49, row: 6 },
      { type: "rock", col: 50, row: 6 },
      { type: "tall_shroom_tan", col: 62, row: 8 },
      { type: "grass_purple", col: 67, row: 8 },
      { type: "tiny_shroom_red", col: 69, row: 9 },
      { type: "rock", col: 74, row: 9 },
      { type: "tall_shroom_red", col: 85, row: 9 },
      { type: "tiny_shroom_tan", col: 93, row: 9 },
      { type: "rock", col: 98, row: 9 },
    ],
  },

  // =====================================================================
  // FASE 2 - Ponte dos Espinhos (Mundo 1: Colinas Verdes - Dificuldade 2/4)
  // =====================================================================
  {
    id: 2,
    world: 1,
    worldName: "Colinas Verdes",
    name: "Ponte dos Espinhos",
    theme: "grass",
    timeLimit: 80,
    map: [
      //0         1         2         3         4         5         6         7         8         9         10  
      //0123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012
      ".......................................................................................................", // 0
      ".......................................................................................................", // 1
      "..........................................C............................................................", // 2
      "........................................=====..........................................................", // 3
      "..............................................................................C........................", // 4
      ".......................=======................................===...............S......................", // 5
      "...........................................................................^^..........................", // 6
      "..........C.......====...............................C.............====..##########....................", // 7
      ".......................................########..........................###########....C..............", // 8
      "..P.....#######..................^^...#############......................############.............F....", // 9
      "#########################......#########################......#########..##################..##########", // 10
      "#########################......#########################......#########..##################..##########", // 11
    ],
    movingPlatforms: [
      { col: 25, row: 10, widthTiles: 3, minCol: 25, maxCol: 28, speed: 72 },
      { col: 56, row: 10, widthTiles: 3, minCol: 56, maxCol: 59, speed: 74 },
      { axis: "y", col: 71, row: 7, widthTiles: 2, minRow: 7, maxRow: 10, speed: 58, dir: 1 },
    ],
    springs: [
      { col: 42, row: 7 },
    ],
    levers: [
      { col: 54, row: 9, platform: 1 },
      { col: 69, row: 9, platform: 2 },
    ],
    enemies: [
      { type: "slime_normal", col: 42, row: 7, speed: 75 },
      { type: "slime_block", col: 78, row: 6, speed: 74 },
      { type: "frog", col: 18, row: 9, route: [ { c: 18.4, r: 10 }, { c: 19.5, r: 7 }, { c: 23.7, r: 5 }, { c: 21.3, r: 7 }, { c: 23.9, r: 10 } ] },
      { type: "frog", col: 65, row: 9, route: [ { c: 65.5, r: 10 }, { c: 68.5, r: 7 }, { c: 64.25, r: 5 } ] },
    ],
    decorations: [
      { type: "hill", col: 5, row: 9 },
      { type: "hill", col: 5, row: 8 },
      { type: "hill", col: 5, row: 7 },
      { type: "hill_top", col: 5, row: 6 },
      { type: "hill", col: 12, row: 8 },
      { type: "hill_top", col: 12, row: 7 },
      { type: "hill_top", col: 19, row: 9 },
      { type: "hill_top", col: 36, row: 9 },
      { type: "hill", col: 39, row: 7 },
      { type: "hill_top", col: 39, row: 6 },
      { type: "hill", col: 46, row: 7 },
      { type: "hill", col: 46, row: 6 },
      { type: "hill_top", col: 46, row: 5 },
      { type: "hill_top", col: 49, row: 8 },
      { type: "hill", col: 63, row: 9 },
      { type: "hill", col: 63, row: 8 },
      { type: "hill_top", col: 63, row: 7 },
      { type: "hill_top", col: 82, row: 6 },
      { type: "hill", col: 86, row: 9 },
      { type: "hill_top", col: 86, row: 8 },
      { type: "hill_top", col: 94, row: 9 },
      { type: "sign_right", col: 4, row: 9 },
      { type: "grass_deco", col: 6, row: 9 },
      { type: "mushroom_red", col: 14, row: 8 },
      { type: "fence", col: 35, row: 9 },
      { type: "grass_deco", col: 45, row: 7 },
      { type: "mushroom_brown", col: 48, row: 8 },
      { type: "grass_deco", col: 52, row: 9 },
      { type: "fence", col: 55, row: 9 },
      { type: "bush", col: 68, row: 9 },
      { type: "grass_deco", col: 74, row: 6 },
      { type: "fence", col: 90, row: 9 },
      { type: "grass_deco", col: 100, row: 9 },
      { type: "tall_shroom_red", col: 9, row: 8 },
      { type: "tiny_shroom_red", col: 13, row: 8 },
      { type: "tiny_shroom_tan", col: 16, row: 9 },
      { type: "grass_purple", col: 22, row: 9 },
      { type: "tiny_shroom_brown", col: 53, row: 9 },
      { type: "tiny_shroom_red", col: 64, row: 9 },
      { type: "rock", col: 66, row: 9 },
      { type: "grass_purple", col: 70, row: 9 },
      { type: "tiny_shroom_tan", col: 73, row: 6 },
      { type: "rock", col: 79, row: 6 },
      { type: "tiny_shroom_red", col: 81, row: 6 },
      { type: "tall_shroom_tan", col: 87, row: 9 },
      { type: "grass_purple", col: 89, row: 9 },
      { type: "tiny_shroom_tan", col: 96, row: 9 },
      { type: "rock", col: 101, row: 9 },
    ],
  },

  // =====================================================================
  // FASE 3 - Travessia das Dunas (Mundo 2: Dunas do Sol - Dificuldade 3/4)
  // =====================================================================
  {
    id: 3,
    world: 2,
    worldName: "Dunas do Sol",
    name: "Travessia das Dunas",
    theme: "sand",
    timeLimit: 80,
    map: [
      //0         1         2         3         4         5         6         7         8         9         10    
      //012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234
      ".........................................................................................................", // 0
      ".........................................................................................................", // 1
      ".........................................................................................................", // 2
      "................................................C.............................S..........................", // 3
      "..............................................=====.............................C........................", // 4
      "......................................C....................................#######.......................", // 5
      "..........C................................................................########......................", // 6
      "...........^^.....................#########................................#########.....................", // 7
      "........#######...................##########......................#######..##########.....C..............", // 8
      "..P....#########..................###########....................########..###########..............F....", // 9
      "#####################.......####..#################........##############..##################..##########", // 10
      "#####################.......####..#################........##############..##################..##########", // 11
    ],
    movingPlatforms: [
      { col: 21, row: 10, widthTiles: 3, minCol: 21, maxCol: 25, speed: 76 },
      { axis: "y", col: 32, row: 7, widthTiles: 2, minRow: 7, maxRow: 10, speed: 60, dir: 1 },
      { col: 51, row: 10, widthTiles: 3, minCol: 51, maxCol: 56, speed: 80 },
      { axis: "y", col: 73, row: 5, widthTiles: 2, minRow: 5, maxRow: 8, speed: 62, dir: 1 },
    ],
    springs: [
      { col: 48, row: 9 },
    ],
    levers: [
      { col: 30, row: 9, platform: 1 },
      { col: 47, row: 9, platform: 2 },
      { col: 71, row: 7, platform: 3 },
    ],
    enemies: [
      { type: "snail", col: 18, row: 9, speed: 56 },
      { type: "slime_block", col: 39, row: 6, speed: 70 },
      { type: "barnacle", col: 50, row: 3 },
      { type: "mouse", col: 61, row: 9, speed: 95 },
      { type: "worm_normal", col: 78, row: 4, speed: 66 },
    ],
    decorations: [
      { type: "sign_right", col: 4, row: 9 },
      { type: "cactus", col: 5, row: 9 },
      { type: "torch", col: 13, row: 7 },
      { type: "cactus", col: 19, row: 9 },
      { type: "bricks_brown", col: 29, row: 9 },
      { type: "bricks_brown", col: 29, row: 8 },
      { type: "fence_broken", col: 36, row: 6 },
      { type: "cactus", col: 40, row: 6 },
      { type: "torch", col: 60, row: 9 },
      { type: "bricks_brown", col: 68, row: 7 },
      { type: "bricks_brown", col: 68, row: 6 },
      { type: "cactus", col: 77, row: 4 },
      { type: "fence_broken", col: 87, row: 9 },
      { type: "cactus", col: 91, row: 9 },
      { type: "torch", col: 97, row: 9 },
      { type: "cactus", col: 103, row: 9 },
      { type: "rock", col: 10, row: 7 },
      { type: "tiny_shroom_tan", col: 14, row: 7 },
      { type: "rock", col: 17, row: 9 },
      { type: "grass_purple", col: 20, row: 9 },
      { type: "tiny_shroom_tan", col: 31, row: 9 },
      { type: "rock", col: 35, row: 6 },
      { type: "grass_purple", col: 42, row: 6 },
      { type: "rock", col: 46, row: 9 },
      { type: "grass_purple", col: 50, row: 9 },
      { type: "rock", col: 59, row: 9 },
      { type: "tiny_shroom_brown", col: 62, row: 9 },
      { type: "tall_shroom_tan", col: 67, row: 7 },
      { type: "grass_purple", col: 72, row: 7 },
      { type: "tiny_shroom_tan", col: 79, row: 4 },
      { type: "rock", col: 81, row: 4 },
      { type: "rock", col: 88, row: 9 },
      { type: "grass_purple", col: 92, row: 9 },
      { type: "tiny_shroom_tan", col: 99, row: 9 },
      { type: "tiny_shroom_red", col: 104, row: 9 },
    ],
  },

  // =====================================================================
  // FASE 4 - Bandeira do Sol (Mundo 2: Dunas do Sol - Dificuldade 4/4)
  // =====================================================================
  {
    id: 4,
    world: 2,
    worldName: "Dunas do Sol",
    name: "Bandeira do Sol",
    theme: "sand",
    timeLimit: 80,
    map: [
      //0         1         2         3         4         5         6         7         8         9         10       
      //012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567
      "............................................................................................................", // 0
      "............................................................................................................", // 1
      "............................................................................................................", // 2
      ".............................C......................S.......................................................", // 3
      "...........................=====..................C.........................................................", // 4
      "..............................................#########...............................C.....................", // 5
      "..............................................##########............................^^......................", // 6
      "..........C...................................###########.....C....................########.................", // 7
      "...................................#########..############.........................#########................", // 8
      "..P....######...^^................##########..#############........................##########..........F....", // 9
      "####################.......#################..#####################.......#######..#############..##########", // 10
      "####################.......#################..#####################.......#######..#############..##########", // 11
    ],
    movingPlatforms: [
      { col: 20, row: 10, widthTiles: 3, minCol: 20, maxCol: 24, speed: 82 },
      { axis: "y", col: 44, row: 5, widthTiles: 2, minRow: 5, maxRow: 8, speed: 64, dir: 1 },
      { col: 67, row: 10, widthTiles: 3, minCol: 67, maxCol: 71, speed: 84 },
      { axis: "y", col: 81, row: 7, widthTiles: 2, minRow: 7, maxRow: 10, speed: 66, dir: 1 },
    ],
    springs: [
      { col: 29, row: 9 },
    ],
    levers: [
      { col: 42, row: 7, platform: 1 },
      { col: 64, row: 9, platform: 2 },
      { col: 78, row: 9, platform: 3 },
    ],
    enemies: [
      { type: "worm_normal", col: 14, row: 9, speed: 68, minCol: 6, maxCol: 15 },
      { type: "mouse", col: 39, row: 7, speed: 92 },
      { type: "barnacle", col: 27, row: 3 },
      { type: "barnacle", col: 48, row: 4 },
      { type: "slime_fire", col: 63, row: 9, speed: 80, minCol: 60, maxCol: 66 },
      { type: "mouse", col: 77, row: 9, speed: 98 },
      { type: "worm_ring", col: 88, row: 6, speed: 72 },
    ],
    decorations: [
      { type: "sign_right", col: 4, row: 9 },
      { type: "torch", col: 5, row: 9 },
      { type: "cactus", col: 8, row: 8 },
      { type: "bricks_brown", col: 12, row: 8 },
      { type: "bricks_brown", col: 12, row: 7 },
      { type: "fence_broken", col: 14, row: 9 },
      { type: "cactus", col: 31, row: 9 },
      { type: "bricks_brown", col: 36, row: 7 },
      { type: "bricks_brown", col: 36, row: 6 },
      { type: "torch", col: 38, row: 7 },
      { type: "cactus", col: 47, row: 4 },
      { type: "bricks_brown", col: 54, row: 4 },
      { type: "bricks_brown", col: 54, row: 3 },
      { type: "torch", col: 60, row: 9 },
      { type: "cactus", col: 66, row: 9 },
      { type: "fence_broken", col: 75, row: 9 },
      { type: "cactus", col: 80, row: 9 },
      { type: "cactus", col: 83, row: 6 },
      { type: "torch", col: 90, row: 6 },
      { type: "cactus", col: 95, row: 9 },
      { type: "torch", col: 100, row: 9 },
      { type: "cactus", col: 106, row: 9 },
      { type: "tiny_shroom_tan", col: 11, row: 8 },
      { type: "rock", col: 15, row: 9 },
      { type: "grass_purple", col: 18, row: 9 },
      { type: "tiny_shroom_tan", col: 19, row: 9 },
      { type: "rock", col: 28, row: 9 },
      { type: "tiny_shroom_brown", col: 32, row: 9 },
      { type: "tiny_shroom_red", col: 37, row: 7 },
      { type: "grass_purple", col: 39, row: 7 },
      { type: "rock", col: 41, row: 7 },
      { type: "tiny_shroom_tan", col: 43, row: 7 },
      { type: "tall_shroom_tan", col: 49, row: 4 },
      { type: "grass_purple", col: 51, row: 4 },
      { type: "rock", col: 53, row: 4 },
      { type: "tiny_shroom_tan", col: 61, row: 9 },
      { type: "rock", col: 63, row: 9 },
      { type: "grass_purple", col: 65, row: 9 },
      { type: "tiny_shroom_brown", col: 74, row: 9 },
      { type: "rock", col: 77, row: 9 },
      { type: "tiny_shroom_red", col: 79, row: 9 },
      { type: "rock", col: 86, row: 6 },
      { type: "grass_purple", col: 89, row: 6 },
      { type: "tiny_shroom_tan", col: 94, row: 9 },
      { type: "rock", col: 102, row: 9 },
      { type: "tiny_shroom_tan", col: 105, row: 9 },
    ],
  },

];
