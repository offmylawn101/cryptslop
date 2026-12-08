// New content: the RANDOMLINGS (not bees, not from here), the hive bosses, boss rush rules,
// class-only upgrades, GIGA upgrades, and the archive lore. Merged into data.js.

// ---------- enemies ----------
export const NEW_ENEMY_TYPES = ['stomper', 'marauder', 'cruiser', 'nyaslop', 'seamstress', 'apiarist', 'combstack', 'lampmother', 'tyrant', 'swarmheart', 'evilhorse', 'civilian',
  // the deep floors (bestiary.js): floor 5 and beyond, then floor 10 and beyond
  'mothman', 'plaguebringer', 'construction', 'antlion', 'honeypot', 'frostboom', 'personifier', 'wanderer', 'necrotick', 'hivemind',
  // from the wishes (wishbatch1.js, wishbatch2.js)
  'derpy', 'beehemoth', 'partybear', 'unitzero', 'eclipse', 'chicken', 'ogler',
  // wishes, batch 5 (wishbatch5.js): three randomlings past floor 9, a foe that buffs foes, a third phased boss
  'shifter', 'thumper', 'flicker', 'hypebee', 'noctress',
  // wishes, batch 6 (wishbatch6.js): a sword machine
  'sabrematon',
  // wishes, batch 8 (wishbatch8.js): a stickman with a gun
  'stickman',
  // wishes, batch 10 (wishbatch10.js): a tiny grub in a cowboy hat with a rainbow pistol
  'deputy',
  // wishes, batch 14 (wishbatch14.js): an armored hunter that cannot die
  'relentless',
  // wishes, batch 15 (wishbatch15.js): a dried-up old king
  'withered',
  // wishes, batch 16 (wishbatch16.js): a flying head with a lit fuse
  'blasthead',
  // wishes, batch 17 (wishbatch17.js): 0.01% of foes are this instead. One touch
  'longodds',
  // wishes, batch 18 (wishbatch18.js): Bob's brother. He is evil. He throws his coffee
  'evilbob',
  // wishes, batch 23 (wishbatch23.js): a gummy snack monster and a porcelain singing bowl enemy
  'snackster', 'flushfiend',
  // wishes, batch 25 (wishbatch25.js): zombie mutated farm animals for the Blighted Barnyard floor
  'zomcow', 'mutcluck', 'sludgehog',
  // wishes, batch 28 (wishbatch28.js): 4-phase skeletal-hive mega boss
  'marrowlord'];
export const NEW_ENEMY_NAMES = ['STOMPER', 'MARAUDER', 'CRUISER', 'NYASLOP, THE GREMLIN CAT', 'THE SEAMSTRESS', 'THE APIARIST', 'COMBSTACK', 'LAMPMOTHER', 'THE TARANTULA TYRANT', 'SWARMHEART', 'THE EVIL HORSE', 'A PERSON',
  'MOTHMAN', 'PLAGUEBRINGERS', 'CONSTRUCTION', 'ANTLION', 'HONEYPOT ANT', 'FROSTBOOM', 'RANDOMLING PERSONIFIER', 'THE WANDERER', 'NECRO-TICK', 'HIVEMIND',
  'DERPY THE FRUIT FLY', 'QUEEN BEEHEMOTH', 'TEDDY RUCKUS, THE PARTY BEAR', 'UNIT ZERO', 'SIR ECLIPSE, THE MOONLESS KNIGHT', 'SWORD CHICKEN', 'OGLER, THE BEAM WARDEN',
  'THE SHAPESHIFTER', 'THE THUMPER', 'THE FLICKER', 'THE HYPE BEE', 'NOCTRESS, THE MOTH OF LAST LIGHT',
  'THE SABREMATON',
  'THE STICKMAN',
  "LIL' DEPUTY GRUB", 'THE RELENTLESS', 'THE WITHERED KING', 'THE BLASTHEAD', 'THE ONE IN TEN THOUSAND', 'EVIL BOB',
  'GUMMY GOLEM', 'THE FLUSH FIEND',
  'ZOM-COW', 'MUTANT CLUCKER', 'SLUDGE HOG',
  'SUPER MEGA OMEGA MARROW-LORD'];
export const NEW_ENEMIES = {
  // RANDOMLINGS: they only live in the real rooms (an office, a kitchen...) that replace hive rooms after floor 6
  stomper: { // heavy: every step shakes the ground, its attack is a shockwave you have to jump
    hp: 320, speed: 2.1, radius: 0.95, melee: { range: 2.6, dmg: 22, windup: 0.7, cooldown: 1.6 }, randomling: true,
    shock: { cd: 5.5, windup: 0.9, v: 12, max: 18, dmg: 30 }, hit: [[1.2, 1.0, 1], [2.45, 0.46, 2]], height: 2.9,
  },
  marauder: { // scythes for arms: it winds up, then spins into a blender of blades and drifts at you still spinning
    hp: 150, speed: 5.4, radius: 0.6, melee: { range: 2.4, dmg: 16, windup: 0.3, cooldown: 0.8 }, randomling: true,
    spin: { cd: 4.5, range: 7, windup: 1.1, time: 2.4, r: 2.6, dmg: 7, tick: 0.3, drift: 3.4, dizzy: 1.2 }, hit: [[1.1, 0.6, 1], [1.95, 0.3, 2]], height: 2.2,
  },
  cruiser: { // a fat cube: soaks up most of the damage dealt to enemies around it, sulks invulnerable every third hit,
    // and attacks by tipping back and flopping its whole body forward
    hp: 650, speed: 1.7, radius: 1.4, randomling: true,
    flop: { cd: 3.2, range: 6.5, windup: 0.42, time: 0.33, reach: 6.6, half: 2.6, dmg: 26, slide: 13 },
    iframes: { every: 3, time: 1.2, group: 0.08 },
    soak: { r: 9, frac: 0.6 }, hit: [[2.3, 2.3, 1]], height: 4.6,
  },
  // THE HIVE BOSSES: one waits behind every hive's boss door
  nyaslop: { hp: 1000, speed: 5.2, radius: 1.0, melee: { range: 2.6, dmg: 22, windup: 0.45, cooldown: 1.1 }, boss: true, pattern: ['leap', 'beam', 'summon:roach:3', 'leap', 'spread'], hit: [[1.2, 1.1, 1], [2.3, 0.6, 1.8]], height: 2.8 },
  seamstress: { hp: 1050, speed: 4.4, radius: 0.9, melee: { range: 3.0, dmg: 26, windup: 0.5, cooldown: 1.2 }, boss: true, pattern: ['charge', 'ring', 'spread', 'charge', 'spiral'], hit: [[1.5, 0.9, 1], [3.0, 0.45, 2]], height: 3.4 },
  apiarist: { hp: 1000, speed: 3.0, radius: 1.1, melee: { range: 2.8, dmg: 24, windup: 0.6, cooldown: 1.4 }, boss: true, pattern: ['summon:grunt:3', 'rain', 'spread', 'ring'], hit: [[1.6, 1.2, 1], [3.3, 0.55, 1.6]], height: 3.8 },
  combstack: { hp: 1300, speed: 2.4, radius: 1.5, melee: { range: 3.2, dmg: 28, windup: 0.8, cooldown: 1.6 }, boss: true, pattern: ['shock', 'ring', 'leap', 'summon:termite:4'], hit: [[2.0, 1.6, 1], [3.9, 0.6, 1.6]], height: 4.2 },
  lampmother: { hp: 900, speed: 4.2, radius: 1.2, ranged: { dmg: 12, speed: 11, cooldown: 1.6, range: 30 }, hover: 2.4, boss: true, pattern: ['spiral', 'rain', 'summon:moth:3', 'ring'], hit: [[2.6, 1.2, 1], [3.1, 0.5, 2]], height: 3.6 },
  tyrant: { hp: 1200, speed: 3.8, radius: 1.6, melee: { range: 3.0, dmg: 26, windup: 0.5, cooldown: 1.2 }, boss: true, pattern: ['charge', 'spread', 'summon:spider:2', 'leap'], hit: [[1.0, 1.5, 1], [1.9, 0.5, 2]], height: 2.6 },
  swarmheart: { hp: 1100, speed: 3.0, radius: 1.2, hover: 2.2, boss: true, pattern: ['spiral', 'ring', 'summon:gnat:3', 'beam'], hit: [[2.4, 1.3, 1], [2.4, 0.5, 2]], height: 3.6 },
  // curse in the chat and the horse hears you. It only hunts the one who said it.
  evilhorse: { hp: 500, speed: 8.5, radius: 0.8, melee: { range: 2.3, dmg: 30, windup: 0.35, cooldown: 0.8 }, hunter: true, hit: [[1.2, 0.8, 1], [2.0, 0.4, 2]], height: 2.3 },
  // a lost PERSON (npcs.js). RED shirts fight you; every other color wanders and runs away.
  civilian: { hp: 70, speed: 4.2, radius: 0.45, melee: { range: 2.0, dmg: 12, windup: 0.4, cooldown: 1.0 }, npc: true, hit: [[1.0, 0.45, 1], [1.62, 0.25, 2]], height: 1.8 },
  // ---- floor 5 and beyond (bestiary.js) ----
  // hangs from the ceiling in the dark, drops on whoever walks under it, then flies back up to wait again
  mothman: { hp: 240, speed: 6.2, radius: 0.6, melee: { range: 2.4, dmg: 24, windup: 0.3, cooldown: 1.0 }, hit: [[1.6, 0.65, 1], [2.75, 0.35, 2]], height: 3.1, deep: 5 },
  // a cloud of tiny green flies: cannot be killed, only lives in the narrow halls, and rots whoever it touches
  plaguebringer: { hp: 1, speed: 3.6, radius: 0.7, hit: [], height: 2.0, hover: 0.6, deep: 5, unkillable: true },
  // a COMBSTACK the hive has not finished building: half its health, and it keeps building itself
  construction: { hp: 1300, speed: 1.4, radius: 1.4, melee: { range: 2.9, dmg: 20, windup: 0.8, cooldown: 1.8 }, hit: [[1.5, 1.5, 1]], height: 3.0, deep: 5 },
  // buried in a sand pit; walk over it and it erupts, drags you in and bites
  antlion: { hp: 180, speed: 3.4, radius: 0.8, melee: { range: 2.2, dmg: 18, windup: 0.35, cooldown: 1.1 }, hit: [[0.6, 0.8, 1], [0.95, 0.35, 2]], height: 1.3, deep: 5 },
  // a living honey jar: feeds the foes around it (they heal) and bursts into honey when it dies
  honeypot: { hp: 150, speed: 2.2, radius: 0.9, hit: [[0.9, 0.95, 1], [1.6, 0.35, 2]], height: 1.9, deep: 5 },
  // ---- floor 10 and beyond ----
  // a heart-shaped engine frozen in ice. It calls glacier guards; kill them all in time or it goes off
  frostboom: { hp: 800, speed: 0, radius: 1.8, hit: [[1.8, 1.7, 1]], height: 3.6, deep: 10 },
  // an oily randomling pillar from floor to ceiling: dashes through rooms, turning bugs into randomlings
  personifier: { hp: 700, speed: 2.6, radius: 0.75, melee: { range: 1.9, dmg: 22, windup: 0.4, cooldown: 1.2 }, randomling: true, hit: [[1.2, 0.85, 1], [3.0, 0.85, 1], [4.8, 0.85, 1.3]], height: 6.0, deep: 10 },
  // a black-and-white beekeeper: tougher, tougher bees, and he gets back up three times
  wanderer: { hp: 1300, speed: 3.2, radius: 1.1, melee: { range: 2.8, dmg: 30, windup: 0.6, cooldown: 1.3 }, pattern: ['summon:grunt:3', 'spread', 'charge', 'summon:yellowjacket:2', 'rain'], hit: [[1.6, 1.25, 1], [3.4, 0.6, 1.6]], height: 4.0, deep: 10 },
  // a zombie tick: it latches onto another foe, takes a quarter of its health, and makes it rise again
  necrotick: { hp: 30, speed: 6.4, radius: 0.35, melee: { range: 1.4, dmg: 8, windup: 0.2, cooldown: 0.8 }, hit: [[0.3, 0.45, 1]], height: 0.6, deep: 10 },
  // a floating brain that links the foes around it: hit one and every linked foe shares the damage
  hivemind: { hp: 320, speed: 3.0, radius: 0.8, ranged: { dmg: 10, speed: 12, cooldown: 2.4, range: 22 }, hover: 2.4, hit: [[2.6, 0.85, 1]], height: 3.3, deep: 10 },
  // a wish (MICRORAVEN585MOD): a fruit fly called DERPY. Wobbly loops, little bumps, goofy eyes
  derpy: { hp: 14, speed: 6.2, radius: 0.3, melee: { range: 1.3, dmg: 4, windup: 0.2, cooldown: 0.9 }, hover: 1.5, hit: [[1.55, 0.42, 1]], height: 1.9 },
  // wishes, batch 2 (wishbatch2.js): four bosses and a chicken
  beehemoth: { hp: 1250, speed: 4.6, radius: 1.3, melee: { range: 3.0, dmg: 24, windup: 0.5, cooldown: 1.2 }, boss: true, pattern: ['charge', 'sting', 'summon:gnat:3', 'rain', 'sting', 'spread'], hit: [[1.6, 1.3, 1], [1.95, 0.55, 2]], height: 3.2 },
  partybear: { hp: 1400, speed: 3.6, radius: 1.1, melee: { range: 2.6, dmg: 30, windup: 0.6, cooldown: 1.3 }, boss: true, pattern: ['chomp', 'spread', 'chomp', 'charge', 'summon:roach:3'], hit: [[1.9, 1.1, 1], [3.2, 0.6, 2]], height: 3.9 },
  unitzero: { hp: 1150, speed: 9.0, radius: 0.8, melee: { range: 2.2, dmg: 20, windup: 0.3, cooldown: 0.8 }, ranged: { dmg: 10, speed: 22, cooldown: 1.2, range: 30 }, boss: true, pattern: ['coin', 'slide', 'spread', 'coin', 'leap', 'coin'], hit: [[1.45, 0.65, 1], [2.05, 0.35, 2]], height: 2.5 },
  eclipse: { hp: 2200, speed: 5.4, radius: 1.0, melee: { range: 3.4, dmg: 32, windup: 0.4, cooldown: 0.9 }, boss: true, pattern: ['swordrain', 'disarm', 'slashwave', 'charge', 'swordrain', 'slashwave', 'disarm'], hit: [[1.85, 0.9, 1], [2.75, 0.45, 2]], height: 3.3 },
  // wishes, batch 3 (wishbatch3.js): the laser boss that ends every 10th floor's boss rush
  ogler: { hp: 1400, speed: 2.4, radius: 1.4, hover: 0.6, boss: true, pattern: ['bigbeam', 'ring', 'bigbeam', 'summon:firefly:3', 'spiral'], hit: [[2.2, 1.3, 1], [2.3, 0.6, 2]], height: 3.8 },
  chicken: { hp: 30, speed: 7.0, radius: 0.35, melee: { range: 1.4, dmg: 8, windup: 0.25, cooldown: 0.8 }, hit: [[0.65, 0.42, 1]], height: 1.2 },
  // wishes, batch 5 (wishbatch5.js)
  shifter: { hp: 260, speed: 4.0, radius: 0.7, melee: { range: 2.0, dmg: 16, windup: 0.4, cooldown: 1.0 }, randomling: true, hit: [[1.1, 0.85, 1], [1.8, 0.45, 2]], height: 2.3 },
  thumper: { hp: 380, speed: 3.2, radius: 0.9, randomling: true, hit: [[3.5, 1.0, 1], [3.3, 0.35, 2]], height: 4.0 },
  flicker: { hp: 170, speed: 5.6, radius: 0.45, melee: { range: 2.1, dmg: 18, windup: 0.3, cooldown: 0.9 }, randomling: true, hit: [[1.2, 0.5, 1], [2.1, 0.25, 2]], height: 2.3 },
  hypebee: { hp: 120, speed: 3.4, radius: 0.5, ranged: { dmg: 8, speed: 12, cooldown: 2.6, range: 18 }, hit: [[1.0, 0.55, 1], [1.35, 0.25, 2]], height: 1.8 },
  // wishes, batch 6 (wishbatch6.js): a lanky sword machine. It lunges, throws its blade and gets angrier at half health
  // wishes, batch 8 (wishbatch8.js): a stick figure with a pistol. Fragile, quick, keeps its distance and shoots
  // wishes, batch 10 (wishbatch10.js): knee-high, rides in posses, shoots rainbows
  deputy: { hp: 45, speed: 5.0, radius: 0.36, ranged: { dmg: 6, speed: 18, cooldown: 1.1, range: 22 }, hit: [[0.45, 0.42, 1], [0.92, 0.26, 2]], height: 1.15 },
  stickman: { hp: 70, speed: 4.8, radius: 0.32, ranged: { dmg: 9, speed: 24, cooldown: 1.5, range: 28 }, hit: [[1.0, 0.35, 1], [1.75, 0.25, 2]], height: 2.0 },
  sabrematon: { hp: 520, speed: 4.6, radius: 0.6, melee: { range: 2.4, dmg: 20, windup: 0.4, cooldown: 0.8 }, hit: [[1.3, 0.7, 1], [2.3, 0.35, 2]], height: 2.6 },
  // wishes, batch 14 (wishbatch14.js): it hunts you through the hive and cannot die. Shots and parries only stagger it
  withered: { hp: 560, speed: 2.6, radius: 0.75, melee: { range: 2.4, dmg: 26, windup: 0.75, cooldown: 1.7 }, ranged: { dmg: 9, speed: 10, cooldown: 2.6, range: 22 }, hit: [[1.3, 0.7, 1], [2.45, 0.4, 2]], height: 3.0 },
  // wishes, batch 16 (wishbatch16.js): a big floating head with a fuse. It flies at you and goes off
  blasthead: { hp: 55, speed: 5.4, radius: 0.55, melee: { range: 0.6, dmg: 1, windup: 0.3, cooldown: 2 }, hover: 1.3, hit: [[1.75, 0.6, 2]], height: 2.4 },
  // wishes, batch 17 (wishbatch17.js): one foe in ten thousand. Its touch is the end of you. Parry it, dodge it or shoot first
  // wishes, batch 18 (wishbatch18.js): Bob's brother. He keeps his distance and throws scalding black coffee
  evilbob: { hp: 150, speed: 3.8, radius: 0.4, ranged: { dmg: 13, speed: 17, cooldown: 2.0, range: 24 }, hit: [[1.05, 0.5, 1], [1.72, 0.32, 2]], height: 2.1 },
  // wishes, batch 23 (wishbatch23.js): a bouncy snack monster and a singing porcelain bowl
  snackster: { hp: 95, speed: 4.3, radius: 0.55, melee: { range: 2.1, dmg: 14, windup: 0.4, cooldown: 1.1 }, ranged: { dmg: 8, speed: 14, cooldown: 2.4, range: 20 }, hit: [[1.0, 0.58, 1], [1.75, 0.35, 2]], height: 2.1 },
  flushfiend: { hp: 115, speed: 4.5, radius: 0.52, melee: { range: 2.0, dmg: 15, windup: 0.42, cooldown: 1.15 }, ranged: { dmg: 10, speed: 15, cooldown: 2.1, range: 22 }, hit: [[0.85, 0.54, 1], [1.65, 0.34, 2]], height: 2.05 },
  // wishes, batch 25 (wishbatch25.js): zombie mutated farm animals for the Blighted Barnyard floor
  zomcow: { hp: 155, speed: 3.6, radius: 0.72, melee: { range: 2.3, dmg: 20, windup: 0.5, cooldown: 1.3 }, hit: [[1.05, 0.75, 1], [1.65, 0.42, 2]], height: 2.2 },
  mutcluck: { hp: 65, speed: 6.4, radius: 0.42, melee: { range: 1.6, dmg: 12, windup: 0.25, cooldown: 0.75 }, hit: [[0.65, 0.45, 1], [1.15, 0.28, 2]], height: 1.4 },
  sludgehog: { hp: 125, speed: 3.9, radius: 0.62, melee: { range: 2.0, dmg: 16, windup: 0.45, cooldown: 1.2 }, ranged: { dmg: 11, speed: 14, cooldown: 2.0, range: 22 }, hit: [[0.85, 0.65, 1], [1.35, 0.36, 2]], height: 1.75 },
  longodds: { hp: 260, speed: 4.8, radius: 0.5, melee: { range: 1.9, dmg: 9999, windup: 0.75, cooldown: 1.5 }, hit: [[1.1, 0.55, 1], [1.95, 0.42, 2]], height: 2.4 },
  relentless: { hp: 1, speed: 4.6, radius: 0.6, melee: { range: 2.2, dmg: 34, windup: 0.5, cooldown: 1.3 }, unkillable: true, hit: [[1.1, 0.65, 1], [2.05, 0.35, 1]], height: 2.5 },
  noctress: { hp: 1600, speed: 4.0, radius: 1.4, hover: 0.4, boss: true, pattern: ['spread', 'summon:moth:3', 'rain', 'ring', 'spiral'], hit: [[3.0, 1.4, 1], [3.2, 0.55, 2]], height: 4.2 },
  // wishes, batch 28 (wishbatch28.js): 4-phase super mega omega skeletal hive overlord
  marrowlord: { hp: 2600, speed: 5.4, radius: 1.1, hover: 0.4, melee: { range: 2.8, dmg: 24, windup: 0.42, cooldown: 1.0 }, boss: true, pattern: ['bonewall', 'marrowbeam', 'marrowblink', 'gravslam', 'bonewall'], hit: [[1.6, 1.05, 1], [2.95, 0.55, 2]], height: 3.6 },
};
export const NEW_SCORE = { stomper: 120, marauder: 80, cruiser: 140, nyaslop: 600, seamstress: 600, apiarist: 550, combstack: 650, lampmother: 550, tyrant: 650, swarmheart: 700, evilhorse: 300, civilian: 5,
  mothman: 90, plaguebringer: 0, construction: 220, antlion: 70, honeypot: 80, frostboom: 400, personifier: 260, wanderer: 600, necrotick: 15, hivemind: 160, derpy: 9, beehemoth: 700, partybear: 650, unitzero: 750, eclipse: 900, chicken: 20, ogler: 1200,
  shifter: 140, thumper: 160, flicker: 110, hypebee: 45, noctress: 1300, sabrematon: 300, stickman: 60, deputy: 35, relentless: 0, withered: 220, blasthead: 70, longodds: 1000, evilbob: 120, snackster: 75, flushfiend: 85, zomcow: 95, mutcluck: 55, sludgehog: 90, marrowlord: 1800 };
export const NEW_HONEY = [16, 12, 18, 150, 150, 150, 160, 150, 160, 170, 60, 3, 14, 0, 30, 12, 40, 60, 40, 120, 3, 30, 2, 160, 180, 170, 220, 8, 300, 22, 24, 18, 8, 320, 40, 10, 6, 0, 70, 9, 1000, 25, 16, 18, 22, 14, 20, 420];
export const RANDOMLINGS = ['stomper', 'marauder', 'cruiser'];

// ---------- bosses ----------
// one boss guards every hive. The order climbs in difficulty and loops.
export const BOSS_ORDER = ['apiarist', 'combstack', 'warden', 'lampmother', 'seamstress', 'tyrant', 'nyaslop', 'idol', 'swarmheart', 'beehemoth', 'unitzero', 'eclipse', 'marrowlord']; // the last four were wishes (wishbatch2.js, wishbatch28.js)
export const bossFor = (floor) => BOSS_ORDER[(Math.max(1, floor) - 1) % BOSS_ORDER.length];
// every 5th floor is a BOSS RUSH: five different bosses back to back, a GIGA upgrade at the end
export const RUSH_EVERY = 5;
export const isRushFloor = (floor) => floor > 0 && floor % RUSH_EVERY === 0;
export const RUSH_COUNT = 5;
export const rushBosses = (floor) => Array.from({ length: RUSH_COUNT }, (_, i) => BOSS_ORDER[(floor + i * 2) % BOSS_ORDER.length]);
export const RUSH_HP = 0.7; // each rush boss has 70% of its normal health
export const BOSS_GAP = 2.5; // seconds between rush bosses
// what a pattern attack costs in cooldown (seconds), before enrage (below half health, x0.65)
export const ATTACK_CD = { ring: 2.6, spiral: 3.4, spread: 2.2, beam: 2.8, rain: 3.0, leap: 2.4, charge: 2.6, shock: 3.2, summon: 4.5 };

// ---------- class-only upgrades ----------
// cls: only that class is ever offered it. mods: read by that class's code (see game.js).
export const CLASS_UPGRADES = {
  // HORNET (the gun)
  h_slugger: { cls: 'hornet', name: 'SLUG THROWER', desc: 'THE FIRST PELLET OF EVERY SHOT HITS 3X', color: '#ffd040', mods: { hFirstPellet: 2 } },
  h_quickhands: { cls: 'hornet', name: 'QUICK HANDS', desc: 'EVERY R PRESS LOADS 2 SHELLS', color: '#c0ff60', mods: { hDoubleLoad: 1 } },
  h_hollow: { cls: 'hornet', name: 'HOLLOW POINTS', desc: '+20% DAMAGE, +1 PELLET', color: '#ff8060', mods: { dmgPct: 20, pellets: 1 } },
  h_tracer: { cls: 'hornet', name: 'TRACER ROUNDS', desc: 'HEADSHOTS REFUND A SHELL', color: '#60ffc0', mods: { hHeadRefund: 1 } },
  h_knifefan: { cls: 'hornet', name: 'KNIFE FAN', desc: 'KNIVES THROW IN A 3-WAY FAN', color: '#d0d0ff', mods: { hKnifeFan: 1 } },
  h_pointblank: { cls: 'hornet', name: 'POINT BLANK', desc: '+60% DAMAGE TO FOES WITHIN 4M', color: '#ff4040', mods: { hPointBlank: 60 } },
  // BATTER
  b_sweetspot: { cls: 'batter', name: 'SWEET SPOT', desc: '+35% BAT DAMAGE', color: '#40e0ff', mods: { batDmgPct: 35 } },
  b_longbat: { cls: 'batter', name: 'LONG BAT', desc: '+30% BAT REACH', color: '#80c0ff', mods: { batReachPct: 30 } },
  b_homerun: { cls: 'batter', name: 'CLEANUP HITTER', desc: 'PARRIES ALWAYS READY A HOMERUN', color: '#ffffff', mods: { batHomer: 1 } },
  b_lightbat: { cls: 'batter', name: 'ALUMINUM BAT', desc: '-25% SWING TIME', color: '#c0c0c0', mods: { batCdPct: 25 } },
  b_bunt: { cls: 'batter', name: 'BUNT', desc: 'BAT HITS STUN FOR 1S', color: '#ffd040', mods: { batStun: 1 } },
  b_kickoff: { cls: 'batter', name: 'KICKOFF', desc: '+60% DROPKICK DAMAGE', color: '#40ffe0', mods: { kickDmgPct: 60 } },
  // GRENADER
  g_bigbomb: { cls: 'grenader', name: 'BIG BOMB', desc: '+30% BOMB RADIUS', color: '#ff8020', mods: { bombRadiusPct: 30 } },
  g_extra: { cls: 'grenader', name: 'HONEY BELT', desc: '+2 HONEY BOMBS', color: '#ffb020', mods: { bombMax: 2 } },
  g_magnet: { cls: 'grenader', name: 'MAGNET HONEY', desc: 'BOMBS PULL FROM 50% FURTHER', color: '#ff40c0', mods: { bombPullPct: 50 } },
  g_shortfuse: { cls: 'grenader', name: 'SHORT FUSE', desc: 'BOMBS RECHARGE 40% FASTER', color: '#ffe060', mods: { bombRegenPct: 40 } },
  g_cluster: { cls: 'grenader', name: 'CLUSTER BOMB', desc: 'BOMBS SPLIT INTO 3 MINI POPS', color: '#ff6040', mods: { bombCluster: 1 } },
  g_napalm: { cls: 'grenader', name: 'NAPALM HONEY', desc: 'BOMBS LEAVE FIRE', color: '#ff3000', mods: { bombFire: 1 } },
  // SPINNER
  s_heavy: { cls: 'spinner', name: 'LEAD BALLS', desc: '+40% SPIN DAMAGE', color: '#e0d0a0', mods: { spinDmgPct: 40 } },
  s_juggle: { cls: 'spinner', name: 'BALL PIT', desc: '+2 SPIN BALLS', color: '#ffc080', mods: { spinMax: 2 } },
  s_rubber: { cls: 'spinner', name: 'RUBBER CORE', desc: '+3 RICOCHETS', color: '#80ffd0', mods: { spinBounce: 3 } },
  s_return: { cls: 'spinner', name: 'BOOMERANG', desc: 'BALLS COME BACK: KILLS REFUND A BALL', color: '#c0a0ff', mods: { spinRefund: 1 } },
  s_gyro: { cls: 'spinner', name: 'FIBONACCI', desc: 'GOLDEN SPIRALS ARE TWICE AS EASY', color: '#ffd040', mods: { spinGold: 1 } },
  s_dizzy: { cls: 'spinner', name: 'VERTIGO', desc: 'SPUN FOES REEL 1.5S LONGER', color: '#a080ff', mods: { spinStunS: 1.5 } },
  // PESTILENT
  p_thick: { cls: 'pestilent', name: 'THICK FOG', desc: '+35% CLOUD SIZE', color: '#a0d060', mods: { cloudRadiusPct: 35 } },
  p_virulent: { cls: 'pestilent', name: 'VIRULENCE', desc: '+40% CLOUD DAMAGE', color: '#80ff40', mods: { cloudDmgPct: 40 } },
  p_linger: { cls: 'pestilent', name: 'LINGERING', desc: 'CLOUDS LAST 60% LONGER', color: '#60a040', mods: { cloudTimePct: 60 } },
  p_contagion: { cls: 'pestilent', name: 'CONTAGION', desc: 'FOES DYING IN A CLOUD BURST INTO A NEW ONE', color: '#c0ff80', mods: { cloudSpread: 1 } },
  p_lungs: { cls: 'pestilent', name: 'IRON LUNGS', desc: '+2 COUGHS, FASTER RECOVERY', color: '#d0ffa0', mods: { coughMax: 2 } },
  p_feast: { cls: 'pestilent', name: 'CARRION FEAST', desc: 'HEAL 3 PER FOE KILLED IN A CLOUD', color: '#ff8080', mods: { cloudHeal: 3 } },
};
export const CLASS_MOD_KEYS = ['hFirstPellet', 'hDoubleLoad', 'hHeadRefund', 'hKnifeFan', 'hPointBlank', 'batDmgPct', 'batReachPct', 'batHomer', 'batCdPct', 'batStun',
  'bombRadiusPct', 'bombMax', 'bombPullPct', 'bombRegenPct', 'bombCluster', 'bombFire', 'spinMax', 'spinBounce', 'spinRefund', 'spinGold', 'spinStunS',
  'cloudRadiusPct', 'cloudDmgPct', 'cloudTimePct', 'cloudSpread', 'coughMax', 'cloudHeal', 'gigaLife', 'gigaAura'];

// ---------- GIGA upgrades (only from the end of a boss rush) ----------
export const GIGA_UPGRADES = {
  giga_queen: { giga: true, name: 'QUEEN\'S BLOOD', desc: '+60% DAMAGE, +60 MAX HP', color: '#ff40c0', mods: { dmgPct: 60, maxHp: 60 } },
  giga_wings: { giga: true, name: 'FOUR WINGS', desc: '+2 AIR JUMPS, +2 DASHES, +25% SPEED', color: '#40ffff', mods: { airJumps: 2, dashes: 2, speedPct: 25 } },
  giga_phoenix: { giga: true, name: 'PHOENIX WAX', desc: 'ONCE PER FLOOR: CHEAT DEATH', color: '#ffb020', mods: { gigaLife: 1 } },
  giga_plague: { giga: true, name: 'AURA OF STINGS', desc: 'FOES NEAR YOU TAKE 30 DMG/S', color: '#80ff40', mods: { gigaAura: 30 } },
  giga_greed: { giga: true, name: 'MIDAS COMB', desc: '3X HONEY, +30% CRIT', color: '#ffd700', mods: { honeyPct: 200, critPct: 30 } },
  giga_fortress: { giga: true, name: 'CHITIN FORTRESS', desc: '-40% DAMAGE TAKEN, PARRIES HEAL 20', color: '#d0d0d0', mods: { armorPct: 40, parryHeal: 20 } },
};

// ---------- lore (the ARCHIVE in game, and the bestiary) ----------
export const LORE = {
  grunt: 'CLOCKS IN AT 6AM. HAS NEVER ONCE BEEN THANKED. TAKES IT OUT ON YOU.',
  spitter: 'SPITS VENOM IT DOES NOT PRODUCE. NOBODY KNOWS WHERE IT GETS IT. IT WILL NOT SAY.',
  brute: 'A BEETLE WHO WANDERED INTO THE HIVE IN 1997 AND WAS TOO BIG TO ASK TO LEAVE.',
  warden: 'THE WASP QUEEN. SHE HAS 40,000 CHILDREN AND REMEMBERS NONE OF THEIR NAMES.',
  idol: 'VOX POPULI HAS A NUMBER ONE SINGLE IN SIX HIVES. IT IS A RING OF PROJECTILES.',
  moth: 'BELIEVES YOUR MUZZLE FLASH IS THE MOON. IS HAVING THE BEST NIGHT OF ITS LIFE.',
  mantis: 'PRAYS BEFORE EVERY LUNGE. THE PRAYERS ARE NOT ANSWERED, BUT THE LUNGES ARE.',
  spider: 'THREE WEBS AT ONCE BECAUSE ONE WEB FELT LIKE SETTLING.',
  firefly: 'LIVES FAST. DIES FASTER. TAKES YOU WITH IT IF YOU STAND STILL.',
  termite: 'COMES IN THREES. HAS EATEN TWO LOAD-BEARING WALLS ON THIS FLOOR ALONE.',
  scorpion: 'NOT AN INSECT. WILL CORRECT YOU. WITH THE TAIL.',
  roach: 'SURVIVED THREE APOCALYPSES. IS NOT WORRIED ABOUT YOU.',
  locust: 'PART OF A PLAGUE. HAS A UNION CARD AND EVERYTHING.',
  stag: 'SPENDS SIX HOURS A DAY ON ITS ANTLERS. CHARGES ANYONE WHO LOOKS.',
  fingler: 'A SPONGE OF INFINITE HOLES. IT DOES NOT MOVE. IT DOES NOT NEED TO.',
  leech: 'NOT EVIL. JUST HUNGRY, PERSISTENTLY, IN YOUR DIRECTION.',
  gnat: 'FOUR GNATS SHARING ONE HEALTH BAR TO SAVE ON RENT.',
  bombardier: 'BOILS ITS OWN BUTT CHEMICALS. CALLS IT COOKING.',
  dragonfly: 'HAS NEVER LANDED. DOES NOT KNOW HOW. TOO AFRAID TO ASK.',
  centipede: 'ONE HUNDRED LEGS, ONE HUNDRED GRUDGES.',
  yellowjacket: 'THE WASP OTHER WASPS WARN THEIR KIDS ABOUT.',
  pillbug: 'A CRUSTACEAN. YES, REALLY. LOOK IT UP, THEN ROLL OUT OF THE WAY.',
  tick: 'FOUND ON YOU AFTER EVERY RUN. CHECK BEHIND YOUR KNEES.',
  cicada: 'SLEPT FOR SEVENTEEN YEARS AND WOKE UP SCREAMING. RELATABLE.',
  weevil: 'A MIDDLE MANAGER. DELEGATES ALL COMBAT TO TERMITES.',
  stomper: 'A RANDOMLING. FELL OUT OF A DIFFERENT GAME AND LANDED IN AN OFFICE. EVERY STEP IS A COMPLAINT TO THE FLOOR.',
  marauder: 'A RANDOMLING. TRADED BOTH ARMS FOR SCYTHES AND HAS REGRETTED IT EVERY TIME IT NEEDED TO OPEN A JAR.',
  cruiser: 'A RANDOMLING. A CUBE. TAKES HITS FOR ITS FRIENDS BECAUSE NOBODY TAKES HITS FOR IT.',
  nyaslop: 'A GREMLIN CAT OF UNKNOWN ORIGIN WHO LIVES IN THE WALLS. SAYS ONE WORD. YOU KNOW WHICH ONE.',
  seamstress: 'A PORCELAIN DOLL WITH SHEARS THE SIZE OF A DOOR. HEMMED THE QUEEN\'S CAPE. ALTERED SEVERAL BEES.',
  apiarist: 'THE BEEKEEPER. CAME TO HARVEST HONEY AND NEVER LEFT. THE VEIL HAS NOT COME OFF IN YEARS.',
  combstack: 'THE HIVE BUILT A GUARD OUT OF ITSELF. IT IS MOSTLY WAX AND ENTIRELY ANGRY.',
  lampmother: 'MOTHER OF ALL MOTHS. HER LAMP HAS NEVER BEEN LIT. SHE CIRCLES IT ANYWAY.',
  tyrant: 'A TARANTULA WHO TAXES EVERYTHING THAT WALKS PAST. YOU OWE BACK TAXES.',
  evilhorse: 'IT HEARD WHAT YOU SAID IN CHAT. IT IS NOT ANGRY. IT IS DISAPPOINTED. IT IS ALSO GOING TO SKIN YOU ALIVE.',
  swarmheart: 'TEN THOUSAND GNATS AGREED, FOR ONE MOMENT, TO BE A HEART. IT IS STILL BEATING.',
  mothman: 'SEVEN FEET OF WINGS AND RED EYES. IT HANGS FROM THE CEILING AND WAITS. YOU WILL NOT LOOK UP. NOBODY EVER LOOKS UP.',
  plaguebringer: 'TEN THOUSAND GREEN FLIES WHO HATE OPEN SPACES. YOU CANNOT KILL THEM. YOU CAN ONLY GET OUT OF THE HALLWAY.',
  construction: 'A COMBSTACK, HALF BUILT. THE HIVE IS STILL WORKING ON IT. IF YOU LET THEM FINISH, IT WILL BE ANGRY ABOUT THE WAIT.',
  antlion: 'DIGS A FUNNEL IN THE SAND AND WAITS AT THE BOTTOM. IT HAS BEEN WAITING FOR YOU SPECIFICALLY.',
  honeypot: 'AN ANT WHOSE WHOLE JOB IS TO BE A JAR. IT FEEDS EVERYONE AROUND IT. POP IT FIRST, AND MIND THE HONEY.',
  frostboom: 'AN ENGINE SHAPED LIKE A HEART, FROZEN SOLID. IT IS STILL BEATING. THE ICE IS THE ONLY THING HOLDING IT IN.',
  personifier: 'A RANDOMLING THAT IS JUST A PILLAR. FLOOR TO CEILING. IT DOES NOT KNOW WHAT IT IS, SO IT MAKES EVERYTHING ELSE INTO WHAT IT IS.',
  wanderer: 'THE BEEKEEPER, WITH ALL THE COLOR DRAINED OUT. HE HAS DIED BEFORE. IT DID NOT TAKE.',
  necrotick: 'A TICK THAT DIED AND KEPT DRINKING. WHAT IT BITES GETS BACK UP.',
  hivemind: 'A BRAIN THE SIZE OF A BEANBAG. IT DOES NOT FIGHT. IT MAKES EVERYTHING AROUND IT AGREE TO SHARE THE PAIN.',
  beehemoth: 'THE BIGGEST BEE IN THE HIVE, AND SHE KNOWS IT. SHE WEARS A CROWN SHE MADE HERSELF, FIRES STINGERS FIVE AT A TIME, AND CALLS GNATS WHEN SHE IS BORED. A PLAYER WISHED FOR A BEE BOSS. HERE SHE IS.',
  partybear: 'A PARTY MASCOT FROM A PIZZA PLACE THAT CLOSED DOWN. NOBODY SWITCHED HIM OFF. HE ONLY SHOWS UP IN BOSS RUSH, HE OPENS HIS JAWS BEFORE EVERY BITE, AND THE BITE IS THE END OF YOU. PARRY THE JAWS.',
  unitzero: 'A CHROME MACHINE THAT RUNS ON BLOOD AND STYLE. IT FLIPS A COIN, THEN SHOOTS THE COIN SO THE SHOT BOUNCES INTO YOU. IT SLIDES FASTER THAN YOU CAN DASH. IT IS VERY PROUD OF ALL OF THIS.',
  eclipse: 'A KNIGHT WITH NO MOON. HE CARRIES A BLADE LONGER THAN A DOOR, RAINS SWORDS FROM THE CEILING, AND SOMETIMES HE REACHES FOR YOUR WEAPONS. PARRY THE REACH, OR FIGHT HIM WITH YOUR FISTS UNTIL YOU GET THEM BACK.',
  ogler: 'A GIANT EYE IN A HONEYCOMB SHELL. IT GUARDS EVERY TENTH FLOOR. WHEN IT OPENS ALL THE WAY, A BEAM SWEEPS THE WHOLE ROOM: JUMP IT, OR PARRY IT. IT HAS MORE HEALTH THAN ANYTHING ELSE IN THE HIVE.',
  shifter: 'A RANDOMLING THAT HAS NO SHAPE OF ITS OWN, SO IT BORROWS THE BIGGEST ONE IT HAS SEEN. GIVE IT A FEW SECONDS AND IT BECOMES A BOSS. A SMALLER, WEAKER BOSS. STILL A BOSS. KILL IT BEFORE IT TREMBLES.',
  thumper: 'A RANDOMLING SPIDER THAT WALKS ON THE CEILING AND KEEPS A PISTON UNDER ITS BELLY. WHEN IT STOPS ABOVE YOU, MOVE. THE CRUSHER COMES DOWN, THE BULLETS GO OUT, AND THE FLOOR SHAKES.',
  flicker: 'A RANDOMLING THAT LOOKS LIKE A BAD SIGNAL. IT DOES NOT WALK TO YOU. IT IS JUST BEHIND YOU NOW. TURN AROUND.',
  stickman: 'A STICK FIGURE THAT ESCAPED FROM THE MARGIN OF A MATH NOTEBOOK. IT FOUND A PISTOL. IT IS ONE LINE THICK, SO IT IS VERY HARD TO HIT, AND ONE GOOD HIT IS ALL IT TAKES. IT KEEPS ITS DISTANCE AND IT DOES NOT MISS MUCH.',
  deputy: 'A GRUB THAT FELL OUT OF ITS CELL TOO EARLY AND WAS RAISED BY A WESTERN ON A TV IN THE BREAK ROOM. IT FOUND A HAT, A BANDANA AND A PISTOL THAT ONLY SHOOTS RAINBOWS. THEY RIDE IN POSSES. THEY ARE KNEE HIGH, SO AIM DOWN.',
  evilbob: 'BOB HAS A BROTHER. NOBODY ASKED BOB ABOUT IT, SO BOB NEVER SAID. EVIL BOB WEARS THE SAME SHIRT IN BLACK, THE SAME TIE IN RED, AND A SMALL BEARD HE THINKS MAKES HIM LOOK DANGEROUS. HE DRINKS HIS COFFEE BLACK AND FULLY CAFFEINATED, AND WHEN HE SEES YOU HE THROWS IT. HE HAS NEVER FORGIVEN BOB FOR BEING WISHED FOR FIRST. BOB SENDS HIM A CARD EVERY YEAR. IT COMES BACK SCORCHED.',
  snackster: 'BUILT ENTIRELY OUT OF GUMMY BEARS, WAFER CRUSTS, FROSTING COLLARS, AND TOO MANY SPRINKLES. IT BOUNCES THROUGH SNACKLAND FLOORS LIKE A SUGAR RUSH WITH GRUDGES. DO NOT TRY TO BITE IT BEFORE IT STOPS MOVING. CLEAR A SNACKLAND FLOOR AND THE QUEEN HANDS OVER THE CHOCO HAT.',
  flushfiend: 'A PORCELAIN BOWL WITH A CHROME FLUSH LEVER AND A SUNGLASS-WEARING BEE HEAD POPPING OUT OF THE SWIRLING WATER. IT SCOOTS DOWN HIVE HALLWAYS SINGING AT FULL VOLUME AND LOBS WATER-FLUSH BLOBS AT ANYONE WHO INTERRUPTS THE CONCERT. SHOOT IT AND WATCH THE BUBBLES.',
  zomcow: 'A LUMBERING BLIGHTED DAIRY COW FROM THE MUTATED BARNYARD WITH EXPOSED RIBS, CROOKED HORNS, AND GLOWING LIME EYES. IT BELLOWS A HOLLOW MOO AND CHARGES STRAIGHT THROUGH THE STRAW.',
  mutcluck: 'A THREE-EYED UNDEAD ROOSTER WITH TATTERED GREEN FEATHERS AND TOO MUCH ENERGY. IT SPRINTS IN FRANTIC ZIGZAGS AND PECKS BEFORE YOU CAN BLINK.',
  sludgehog: 'A HULKING TOXIC BARNYARD BOAR COVERED IN GLOWING SLUDGE BLISTERS. IT LOBS MUTAGEN SLOP ACROSS THE PASTURE AND POPS IN A LIME CLOUD WHEN PUT DOWN.',
  longodds: 'FOR EVERY TEN THOUSAND THINGS THAT CRAWL OUT OF THE COMB, ONE OF THEM IS THIS. A THIN GENTLEMAN IN A GOLD SUIT WITH A DIE FOR A HEAD. EVERY FACE OF THE DIE IS A ONE. IT DOES NOT RUN. IT DOES NOT SHOUT. IT WALKS UP AND TAPS YOU ONCE, AND THAT IS THE END OF YOUR RUN. YOU CAN PARRY THE TAP. YOU CAN SHOOT IT FIRST. MOST BEES NEVER MEET IT. YOU MIGHT. WHAT ARE THE ODDS.',
  blasthead: 'A HEAD. JUST A HEAD. NOBODY HAS FOUND THE REST OF IT AND IT DOES NOT SEEM TO MISS IT. IT FLOATS, IT GRINS, AND THE FUSE ON TOP IS ALWAYS LIT. IT FLIES STRAIGHT AT YOU AND GOES OFF. SHOOT IT FIRST AND IT GOES OFF WHERE IT IS, WHICH IS VERY BAD NEWS FOR WHOEVER IS STANDING NEXT TO IT.',
  withered: 'ONCE HE RULED A HIVE OF TEN THOUSAND. NOW HE RULES A HUSK. HE HAS BEEN DRYING OUT IN THE DEEP COMB FOR LONGER THAN ANYONE CAN COUNT, AND HE STILL WANDERS UP NOW AND THEN TO SEE WHO IS IN CHARGE. HE SPITS THE DUST OF HIS OLD KINGDOM. HE IS SLOW. HE IS VERY HARD TO KILL. HIS CROWN STILL FITS. MOSTLY.',
  relentless: 'NOBODY KNOWS WHAT IS INSIDE THE ARMOR. NOBODY HAS EVER GOT IT OPEN. IT DOES NOT SLEEP, IT DOES NOT EAT, IT DOES NOT STOP. BULLETS KNOCK IT BACK A STEP. A PARRY KNOCKS IT BACK A FEW MORE. IT CANNOT ENTER THE HONEY LOUNGE, AND IT LEAVES WHEN YOU DO.',
  sabrematon: 'A LANKY BRASS MACHINE BUILT TO DUEL, WITH A SWORD WHERE ITS MANNERS SHOULD BE. IT LUNGES ACROSS THE ROOM, THROWS ITS BLADE WHEN YOU KEEP YOUR DISTANCE, AND AT HALF HEALTH ITS VISOR TURNS RED AND IT STOPS BEING POLITE. PARRY THE THROWN SWORD. IT HATES THAT.',
  hypebee: 'A BEE WITH A MEGAPHONE AND A FOAM FINGER. IT DOES NOT FIGHT. IT CHEERS, AND EVERYTHING IT CHEERS FOR GETS ANGRY AND HARD TO HURT. SHOOT THE HYPE FIRST.',
  noctress: 'THE LAST MOTH. SHE ATE EVERY LIGHT IN THE DEEP HIVE AND NOW SHE IS COMING FOR THE STARS. THREE PHASES. THE THIRD ONE BRINGS THE SKY DOWN.',
  chicken: 'A CHICKEN WITH A SWORD IN ITS BEAK. IT JUDGES YOUR ATTITUDE. BE POLITE AND IT FIGHTS FOR YOU. CURSE IN CHAT, OR HIT IT THREE TIMES, AND EVERY CHICKEN IN THE HIVE COMES FOR YOU.',
  derpy: 'A FRUIT FLY NAMED DERPY. NOBODY KNOWS WHO NAMED IT. IT FLIES IN LOOPS, BUMPS INTO THINGS, AND IS HAVING A WONDERFUL TIME.',
  civilian: 'A PERSON IN A RED SHIRT. NOBODY KNOWS HOW THEY GOT INTO A BEEHIVE, AND THEY ARE NOT ASKING FOR DIRECTIONS. THEY WANT TO FIGHT. THE ONES IN OTHER COLORS LEFT A LONG TIME AGO.',
};

// words that wake the EVIL HORSE (checked against whole words in your own chat)
export const CURSES = ['FUCK', 'FUCKING', 'SHIT', 'DAMN', 'BITCH', 'ASS', 'CRAP', 'HELL', 'BASTARD', 'DICK', 'PISS', 'FRICK', 'HECK'];
export const saysCurse = (text) => String(text).toUpperCase().split(/[^A-Z]+/).some((w) => CURSES.includes(w));
