// =========================================================================
// 01. CORE APP DATA, ORIENTATION AXES, ARCHIVE SCOPES, & ACCESSIBILITY MODEL
// =========================================================================
// Replacement module for 01coredata (shared browser-global scope for ECG).
// Load first in js/bootstrap.js before UI renderers, Card HUD/Inspector,
// Format Studio, Playtest Engine, and Information Hub modules.

const ORIENTATION_AXES = Object.freeze({
  ISOMETRONIC: 'isometronic',
  NONISOMETRONIC: 'nonisometronic',
  AMBIMETRONIC: 'ambimetronic'
});

const ACCESS_GATES = Object.freeze({
  ARCHIVE_ONLY: 'archive_only',
  PLAY_ONLY: 'play_only',
  BOTH: 'both'
});

const ORIENTATION_ROLES = Object.freeze({
  PRIMARY: 'primary',
  SECONDARY: 'secondary',
  UNASSIGNED: 'unassigned'
});

const DECK_ZONES = Object.freeze([
  { id: 'main', label: 'Mainboard', shortLabel: 'Main', inArchive: true },
  { id: 'extraboard', label: 'Extraboard', shortLabel: 'Extra', inArchive: true },
  { id: 'cornerboard', label: 'Cornerboard', shortLabel: 'Corner', inArchive: true },
  { id: 'sideboard', label: 'Sideboard', shortLabel: 'Side', inArchive: true },
  { id: 'maybeboard', label: 'Maybeboard', shortLabel: 'Maybe', inArchive: false }
]);

const ARCHIVE_EVALUATION_SCOPES = Object.freeze([
  'main',
  'extraboard',
  'cornerboard',
  'sideboard',
  'archive'
]);

const METRON_PRODUCER_CATEGORIES = Object.freeze({
  TERRAIN: 'metron_producers_via_terrain',
  TEMPORARY: 'temporary_metron_producers',
  PERMANENT_NON_TERRAIN: 'permanent_non_terrain_metron_producers'
});

const ALL_SUPPORTED_GAMES = [
  {
    id: 'MTG',
    label: 'MTG',
    fullName: 'Magic: The Gathering',
    badgeStyle: 'background:#b45309;color:#ffffff;border-color:#fcd34d;',
    pillStyle: 'background:rgba(180,83,9,0.22);color:#fde68a;border-color:rgba(251,191,36,0.45);',
    accentHex: '#f59e0b',
    isDigitalOnly: false,
    orientationAxis: 'Colors / Color Identity',
    nativeOrientations: ['White (W)', 'Blue (U)', 'Black (B)', 'Red (R)', 'Green (G)', 'Colorless'],
    metronParticularized: true,
    defaultIsometronicType: 'Mana / Metrons (Particularized)',
    defaultNonisometronicType: 'Color / Color-Identity (Format-Dependent)',
    particularityNote: 'Particularized mana/metrons; Commander color-identity gates inclusion while formats like Canlander decouple inclusion from color identity.'
  },
  {
    id: 'YGO',
    label: 'YGO',
    fullName: 'Yu-Gi-Oh!',
    badgeStyle: 'background:#9d174d;color:#ffffff;border-color:#f9a8d4;',
    pillStyle: 'background:rgba(157,23,77,0.22);color:#fbcfe8;border-color:rgba(244,114,182,0.45);',
    accentHex: '#ec4899',
    isDigitalOnly: false,
    orientationAxis: 'Attributes & Monster Types/Archetypes',
    nativeOrientations: ['DARK', 'LIGHT', 'EARTH', 'WATER', 'FIRE', 'WIND', 'DIVINE'],
    metronParticularized: false,
    defaultIsometronicType: 'None (Non-Metron Economy)',
    defaultNonisometronicType: 'Attribute / Archetype / Type (No Default Deck Lock)',
    particularityNote: 'Non-metron economy; no default orientation lock on deck inclusion.'
  },
  {
    id: 'PKM',
    label: 'PKM',
    fullName: 'Pokémon TCG',
    badgeStyle: 'background:#ca8a04;color:#ffffff;border-color:#fef08a;',
    pillStyle: 'background:rgba(202,138,4,0.22);color:#fef08a;border-color:rgba(250,204,21,0.45);',
    accentHex: '#eab308',
    isDigitalOnly: false,
    orientationAxis: 'Energy / Card Types',
    nativeOrientations: ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Dragon', 'Colorless'],
    metronParticularized: true,
    defaultIsometronicType: 'Energy / Metrons (Particularized by Type)',
    defaultNonisometronicType: 'Pokémon / Trainer / Energy Type & Subtype',
    particularityNote: 'Particularized energy/metron matching by type across elemental/energy categories.'
  },
  {
    id: 'HS',
    label: 'HS',
    fullName: 'Hearthstone',
    badgeStyle: 'background:#d97706;color:#ffffff;border-color:#fde68a;',
    pillStyle: 'background:rgba(217,119,6,0.22);color:#fde68a;border-color:rgba(245,158,11,0.45);',
    accentHex: '#d97706',
    isDigitalOnly: true,
    orientationAxis: 'Classes & Death Knight Runes',
    nativeOrientations: ['Death Knight (Blood, Frost, Unholy)', 'Demon Hunter', 'Druid', 'Hunter', 'Mage', 'Monk', 'Paladin', 'Priest', 'Rogue', 'Shaman', 'Warlock', 'Warrior', 'Neutral'],
    metronParticularized: false,
    defaultIsometronicType: 'Mana Crystals (Untyped Metrons)',
    defaultNonisometronicType: 'Class & Rune Permissions (Hypermetronic)',
    particularityNote: 'Hypermetronic class/rune restrictions with untyped mana metrons.'
  },
  {
    id: 'SWU',
    label: 'SWU',
    fullName: 'Star Wars: Unlimited',
    badgeStyle: 'background:#0284c7;color:#ffffff;border-color:#7dd3fc;',
    pillStyle: 'background:rgba(2,132,199,0.22);color:#bae6fd;border-color:rgba(56,189,248,0.45);',
    accentHex: '#0ea5e9',
    isDigitalOnly: false,
    orientationAxis: 'Aspects',
    nativeOrientations: ['Vigilance', 'Command', 'Aggression', 'Cunning', 'Heroism', 'Villainy'],
    metronParticularized: false,
    defaultIsometronicType: 'Resources (+2 Tax per Unpermitted Aspect)',
    defaultNonisometronicType: 'Aspect Alignment / Arena Trait',
    particularityNote: 'Aspects do not block deck inclusion by default; unpermitted aspects incur a +2 resource tax unless covered (ambimetronic cost impact).'
  },
  {
    id: 'CHC',
    label: 'CHC',
    fullName: 'Chaotic',
    badgeStyle: 'background:#15803d;color:#ffffff;border-color:#86efac;',
    pillStyle: 'background:rgba(21,128,61,0.22);color:#bbf7d0;border-color:rgba(74,222,128,0.45);',
    accentHex: '#22c55e',
    isDigitalOnly: false,
    orientationAxis: 'Tribes, Elements & Locations',
    nativeOrientations: ['OverWorld', 'UnderWorld', 'Mipedian', 'Danian', "M'arrillian", 'Tribeless'],
    metronParticularized: false,
    defaultIsometronicType: 'Energy / Mugic Counters',
    defaultNonisometronicType: 'Tribe / Element / Location Affiliation',
    particularityNote: 'Tribal/elemental/location alignments and battle/resource interactions.'
  },
  {
    id: 'GWENT',
    label: 'GWENT',
    fullName: 'Gwent',
    badgeStyle: 'background:#991b1b;color:#ffffff;border-color:#fca5a5;',
    pillStyle: 'background:rgba(153,27,27,0.22);color:#fecaca;border-color:rgba(248,113,113,0.45);',
    accentHex: '#ef4444',
    isDigitalOnly: true,
    orientationAxis: 'Factions',
    nativeOrientations: ['Northern Realms', 'Nilfgaard', 'Monsters', "Scoia'tael", 'Skellige', 'Syndicate'],
    metronParticularized: false,
    defaultIsometronicType: 'Provision / Round Tempo Economy',
    defaultNonisometronicType: 'Faction & Row Alignment',
    particularityNote: 'Faction identity across rounds/decks and faction-specific abilities.'
  },
  {
    id: 'LOR',
    label: 'LOR',
    fullName: 'Disney Lorcana',
    badgeStyle: 'background:#6d28d9;color:#ffffff;border-color:#c4b5fd;',
    pillStyle: 'background:rgba(109,40,217,0.22);color:#ddd6fe;border-color:rgba(167,139,250,0.45);',
    accentHex: '#8b5cf6',
    isDigitalOnly: false,
    orientationAxis: 'Ink Colors',
    nativeOrientations: ['Amber', 'Amethyst', 'Emerald', 'Ruby', 'Sapphire', 'Steel'],
    metronParticularized: false,
    defaultIsometronicType: 'Inkwell / Lore Cost',
    defaultNonisometronicType: 'Ink Color & Classification',
    particularityNote: 'Ink-color identity and inkwell resource economy.'
  },
  {
    id: 'NET',
    label: 'NET',
    fullName: 'Android: Netrunner',
    badgeStyle: 'background:#0f766e;color:#ffffff;border-color:#5eead4;',
    pillStyle: 'background:rgba(15,118,110,0.22);color:#99f6e4;border-color:rgba(45,212,191,0.45);',
    accentHex: '#14b8a6',
    isDigitalOnly: false,
    orientationAxis: 'Corp & Runner Factions',
    nativeOrientations: ['Corp: Haas-Bioroid', 'Corp: Jinteki', 'Corp: NBN', 'Corp: Weyland Consortium', 'Runner: Anarch', 'Runner: Criminal', 'Runner: Shaper'],
    metronParticularized: false,
    defaultIsometronicType: 'Credits / Clicks / Memory Units (MU)',
    defaultNonisometronicType: 'Side (Corp/Runner) & Faction Influence',
    particularityNote: 'Asymmetric roles, faction influence/bleed rules, and credit/MU economies.'
  },
  {
    id: 'FAB',
    label: 'FAB',
    fullName: 'Flesh and Blood',
    badgeStyle: 'background:#b91c1c;color:#ffffff;border-color:#fca5a5;',
    pillStyle: 'background:rgba(185,28,28,0.22);color:#fecaca;border-color:rgba(248,113,113,0.45);',
    accentHex: '#dc2626',
    isDigitalOnly: false,
    orientationAxis: 'Classes & Talents',
    nativeOrientations: ['Warrior', 'Brute', 'Guardian', 'Ninja', 'Mechanologist', 'Ranger', 'Runeblade', 'Wizard', 'Light', 'Shadow', 'Draconic', 'Illusionist'],
    metronParticularized: false,
    defaultIsometronicType: 'Pitch Resources / Action Points',
    defaultNonisometronicType: 'Hero Class & Talent Legality',
    particularityNote: 'Strict hero class/talent legality and pitch resource mechanics.'
  },
  {
    id: 'ARK',
    label: 'ARK',
    fullName: 'Arkham Horror: The Card Game',
    badgeStyle: 'background:#3f6212;color:#ffffff;border-color:#bef264;',
    pillStyle: 'background:rgba(63,98,18,0.22);color:#d9f99d;border-color:rgba(163,230,53,0.45);',
    accentHex: '#84cc16',
    isDigitalOnly: false,
    orientationAxis: 'Investigator Classes',
    nativeOrientations: ['Guardian', 'Seeker', 'Rogue', 'Mystic', 'Survivor', 'Neutral'],
    metronParticularized: false,
    defaultIsometronicType: 'Resources / Actions',
    defaultNonisometronicType: 'Investigator Class & Deckbuilding Level',
    particularityNote: 'Investigator class/level access and scenario/chaos-bag resolution.'
  },
  {
    id: 'LOTR',
    label: 'LOTR',
    fullName: 'The Lord of the Rings: The Card Game',
    badgeStyle: 'background:#047857;color:#ffffff;border-color:#6ee7b7;',
    pillStyle: 'background:rgba(4,120,87,0.22);color:#a7f3d0;border-color:rgba(52,211,153,0.45);',
    accentHex: '#10b981',
    isDigitalOnly: false,
    orientationAxis: 'Spheres of Influence',
    nativeOrientations: ['Leadership', 'Tactics', 'Spirit', 'Lore', 'Neutral'],
    metronParticularized: true,
    defaultIsometronicType: 'Sphere Resource Pools (Particularized)',
    defaultNonisometronicType: 'Sphere Alignment & Threat/Engagement',
    particularityNote: 'Sphere resource pools and hero/card inclusion permissions.'
  },
  {
    id: 'MC',
    label: 'MC',
    fullName: 'Marvel Champions',
    badgeStyle: 'background:#be123c;color:#ffffff;border-color:#fda4af;',
    pillStyle: 'background:rgba(190,18,60,0.22);color:#fecdd3;border-color:rgba(251,113,133,0.45);',
    accentHex: '#f43f5e',
    isDigitalOnly: false,
    orientationAxis: 'Aspects',
    nativeOrientations: ['Aggression', 'Justice', 'Leadership', 'Protection', 'Basic'],
    metronParticularized: false,
    defaultIsometronicType: 'Resources / Hero-Alter-Ego Actions',
    defaultNonisometronicType: 'Aspect & Hero Identity Permissions',
    particularityNote: 'Hero/aspect deck construction and hero/alter-ego state rules.'
  },
  {
    id: 'WHC',
    label: 'WHC',
    fullName: 'Warhammer 40,000: Conquest',
    badgeStyle: 'background:#1d4ed8;color:#ffffff;border-color:#93c5fd;',
    pillStyle: 'background:rgba(29,78,216,0.22);color:#bfdbfe;border-color:rgba(96,165,250,0.45);',
    accentHex: '#3b82f6',
    isDigitalOnly: false,
    orientationAxis: 'Factions',
    nativeOrientations: ['Space Marines', 'Astra Militarum', 'Orks', 'Chaos', 'Dark Eldar', 'Eldar', 'Tau'],
    metronParticularized: false,
    defaultIsometronicType: 'Resources / Command',
    defaultNonisometronicType: 'Warlord Faction & Signature Allegiance',
    particularityNote: 'Warlord/faction allegiance and planet/command conflict structure.'
  },
  {
    id: 'WHW',
    label: 'WHW',
    fullName: 'Warhammer 40,000: Warpforge',
    badgeStyle: 'background:#4338ca;color:#ffffff;border-color:#a5b4fc;',
    pillStyle: 'background:rgba(67,56,202,0.22);color:#c7d2fe;border-color:rgba(129,140,248,0.45);',
    accentHex: '#6366f1',
    isDigitalOnly: true,
    orientationAxis: 'Factions',
    nativeOrientations: ['Ultramarines', 'Goff Orks', 'Black Legion', 'Saim-Hann', 'Hive Fleet Leviathan', 'Sautekh Dynasty', "T'au Empire", 'Adepta Sororitas'],
    metronParticularized: false,
    defaultIsometronicType: 'Energy / Vanguard State',
    defaultNonisometronicType: 'Faction & Warlord Identity',
    particularityNote: 'Faction warlord/deck orientations and digital vanguard/troop mechanics.'
  },
  {
    id: 'CUSTOM',
    label: 'CUSTOM',
    fullName: 'Custom / Homebrew Cards',
    badgeStyle: 'background:#059669;color:#ffffff;border-color:#6ee7b7;',
    pillStyle: 'background:rgba(5,150,105,0.22);color:#a7f3d0;border-color:rgba(52,211,153,0.45);',
    accentHex: '#10b981',
    isDigitalOnly: false,
    orientationAxis: 'Custom / Multi-Game Orientations',
    nativeOrientations: ['Custom / Eclectic'],
    metronParticularized: false,
    defaultIsometronicType: 'Custom Metron / Cost',
    defaultNonisometronicType: 'Custom Orientation / Permission',
    particularityNote: 'User-defined custom cards supporting explicit isometronic, nonisometronic, and ambimetronic entries.'
  }
];

const SUPPORTED_GAME_ORIENTATION_PARTICULARITIES = ALL_SUPPORTED_GAMES
  .filter(g => g.id !== 'CUSTOM')
  .map(g => ({
    id: g.id,
    game: g.fullName,
    axis: g.orientationAxis,
    orientations: g.nativeOrientations,
    metronParticularized: g.metronParticularized,
    isometronicSpec: g.defaultIsometronicType,
    nonisometronicSpec: g.defaultNonisometronicType,
    particularityNote: g.particularityNote
  }));

// Non-rejected To-Be-Supported inventory grouped by subcategory (excludes Raw Deal [WWE CCG])
const TO_BE_SUPPORTED_SUBCATEGORIES = [
  {
    id: '90s-2ks',
    title: '90s-2ks CCGs',
    games: [
      { tag: '7TH', name: '7th Sea Collectible Card Game', era: '90s-2ks', shape: 'crest', c1: '#1d4ed8', c2: '#0f172a' },
      { tag: 'B5', name: 'Babylon 5 Collectible Card Game', era: '90s-2ks', shape: 'delta', c1: '#b45309', c2: '#1e1b4b' },
      { tag: 'BTECH', name: 'BattleTech Collectible Card Game', era: '90s-2ks', shape: 'helm', c1: '#475569', c2: '#0f172a' },
      { tag: 'BLCH', name: 'Bleach TCG', era: '90s-2ks', shape: 'swords', c1: '#0f172a', c2: '#334155' },
      { tag: 'DM', name: 'Duel Masters / Kaijudo', era: '90s-2ks', shape: 'flame', c1: '#dc2626', c2: '#1d4ed8' },
      { tag: 'DUNE', name: 'Dune: Eye of the Storm CCG', era: '90s-2ks', shape: 'ring', c1: '#d97706', c2: '#451a03' },
      { tag: 'HP', name: 'Harry Potter Trading Card Game', era: '90s-2ks', shape: 'bolt', c1: '#7e22ce', c2: '#1e1b4b' },
      { tag: 'INWO', name: 'Illuminati: New World Order (INWO)', era: '90s-2ks', shape: 'delta', c1: '#15803d', c2: '#052e16' },
      { tag: 'INU', name: 'Inuyasha Trading Card Game', era: '90s-2ks', shape: 'crest', c1: '#be123c', c2: '#4c0519' },
      { tag: 'VTES', name: 'Jyhad / Vampire: The Eternal Struggle', era: '90s-2ks', shape: 'ankh', c1: '#7f1d1d', c2: '#18181b' },
      { tag: 'L5R', name: 'Legend of the Five Rings (AEG CCG)', era: '90s-2ks', shape: 'yin', c1: '#b91c1c', c2: '#1e293b' },
      { tag: 'MAGI', name: 'Magi-Nation Duel', era: '90s-2ks', shape: 'orb7', c1: '#0d9488', c2: '#042f2e' },
      { tag: 'MMNT', name: 'MegaMan NT Warrior TCG', era: '90s-2ks', shape: 'circuit', c1: '#0284c7', c2: '#082f49' },
      { tag: 'MECCG', name: 'Middle-earth Collectible Card Game', era: '90s-2ks', shape: 'ring', c1: '#a16207', c2: '#1c1917' },
      { tag: 'NET96', name: 'Netrunner (1996 Classic WOTC)', era: '90s-2ks', shape: 'circuit', c1: '#047857', c2: '#022c22' },
      { tag: 'OVRPWR', name: 'OverPower (Marvel / DC / Image)', era: '90s-2ks', shape: 'shield', c1: '#b91c1c', c2: '#1e3a8a' },
      { tag: 'RAGE', name: 'Rage (Werewolf: The Apocalypse)', era: '90s-2ks', shape: 'claw', c1: '#991b1b', c2: '#27272a' },
      { tag: 'SHM', name: 'Shaman King TCG', era: '90s-2ks', shape: 'star', c1: '#6d28d9', c2: '#1e1b4b' },
      { tag: 'SPFL', name: 'Spellfire: Master the Magic', era: '90s-2ks', shape: 'flame', c1: '#2563eb', c2: '#172554' },
      { tag: 'STCCG', name: 'Star Trek Customizable Card Game', era: '90s-2ks', shape: 'delta', c1: '#1d4ed8', c2: '#0f172a' },
      { tag: 'ZATCH', name: 'Zatch Bell! The Card Battle', era: '90s-2ks', shape: 'bolt', c1: '#eab308', c2: '#422006' }
    ]
  },
  {
    id: 'anime-jtcg',
    title: 'Anime- and JTCGs',
    games: [
      { tag: 'BS', name: 'Battle Spirits / Battle Spirits Saga', era: 'Anime/JTCG', shape: 'star', c1: '#ea580c', c2: '#1e1b4b' },
      { tag: 'CFV', name: 'Cardfight!! Vanguard', era: 'Anime/JTCG', shape: 'vanguard', c1: '#2563eb', c2: '#172554' },
      { tag: 'CCS', name: 'Chrono Clash System', era: 'Anime/JTCG', shape: 'hex', c1: '#7c3aed', c2: '#1e1b4b' },
      { tag: 'DIGI', name: 'Digimon Card Game', era: 'Anime/JTCG', shape: 'claw', c1: '#ea580c', c2: '#0284c7' },
      { tag: 'DBS', name: 'Dragon Ball Super Card Game', era: 'Anime/JTCG', shape: 'orb7', c1: '#f97316', c2: '#1d4ed8' },
      { tag: 'GR', name: 'Gate Ruler', era: 'Anime/JTCG', shape: 'hex', c1: '#dc2626', c2: '#18181b' },
      { tag: 'GAT', name: 'Grand Archive TCG', era: 'Anime/JTCG', shape: 'crest', c1: '#4f46e5', c2: '#0f172a' },
      { tag: 'GUND', name: 'Gundam Card Game', era: 'Anime/JTCG', shape: 'helm', c1: '#e11d48', c2: '#1e3a8a' },
      { tag: 'HOLO', name: 'Hololive Official Card Game', era: 'Anime/JTCG', shape: 'wing', c1: '#38bdf8', c2: '#1e1b4b' },
      { tag: 'OP', name: 'One Piece Card Game', era: 'Anime/JTCG', shape: 'crown', c1: '#dc2626', c2: '#0f172a' },
      { tag: 'SVE', name: 'Shadowverse: Evolve', era: 'Anime/JTCG', shape: 'wing', c1: '#9333ea', c2: '#1e1b4b' },
      { tag: 'UA', name: 'Union Arena', era: 'Anime/JTCG', shape: 'rings5', c1: '#0ea5e9', c2: '#0f172a' },
      { tag: 'WS', name: 'Weiß Schwarz', era: 'Anime/JTCG', shape: 'star', c1: '#0284c7', c2: '#be123c' },
      { tag: 'WIX', name: 'WIXOSS', era: 'Anime/JTCG', shape: 'crest', c1: '#db2777', c2: '#1e1b4b' },
      { tag: 'ZX', name: 'Z/X -Zillions of enemy X-', era: 'Anime/JTCG', shape: 'hex', c1: '#059669', c2: '#0f172a' }
    ]
  },
  {
    id: 'western-indie',
    title: 'Western/Indie/Kickstarter TCGs',
    games: [
      { tag: 'ACL', name: 'Alpha Clash TCG', era: 'Indie/TCG', shape: 'crest', c1: '#b91c1c', c2: '#1e293b' },
      { tag: 'ALT', name: 'Altered TCG', era: 'Indie/TCG', shape: 'wing', c1: '#0d9488', c2: '#134e4a' },
      { tag: 'ELES', name: 'Elestrals', era: 'Indie/TCG', shape: 'bolt', c1: '#eab308', c2: '#1e1b4b' },
      { tag: 'FFTCG', name: 'Final Fantasy Trading Card Game', era: 'Indie/TCG', shape: 'crest', c1: '#1d4ed8', c2: '#0f172a' },
      { tag: 'FOW', name: 'Force of Will', era: 'Indie/TCG', shape: 'crown', c1: '#9333ea', c2: '#18181b' },
      { tag: 'KF', name: 'KeyForge', era: 'Indie/TCG', shape: 'ring', c1: '#0891b2', c2: '#164e63' },
      { tag: 'KRYP', name: 'Kryptik TCG', era: 'Indie/TCG', shape: 'ankh', c1: '#7e22ce', c2: '#090d16' },
      { tag: 'MZ', name: 'MetaZoo: Cryptid Nation', era: 'Indie/TCG', shape: 'claw', c1: '#16a34a', c2: '#14532d' },
      { tag: 'SORC', name: 'Sorcery: Contested Realm', era: 'Indie/TCG', shape: 'shield', c1: '#b45309', c2: '#1c1917' },
      { tag: 'SWD', name: 'Star Wars: Destiny', era: 'Indie/TCG', shape: 'hex', c1: '#334155', c2: '#0f172a' },
      { tag: 'TF', name: 'Transformers Trading Card Game', era: 'Indie/TCG', shape: 'helm', c1: '#dc2626', c2: '#2563eb' },
      { tag: 'UVS', name: 'UniVersus / My Hero Academia CCG', era: 'Indie/TCG', shape: 'star', c1: '#16a34a', c2: '#1e3a8a' },
      { tag: 'VS', name: 'VS System / VS 2PCG', era: 'Indie/TCG', shape: 'shield', c1: '#ca8a04', c2: '#1e293b' },
      { tag: 'WOW', name: 'World of Warcraft Trading Card Game', era: 'Indie/TCG', shape: 'swords', c1: '#d97706', c2: '#1e1b4b' }
    ]
  },
  {
    id: 'lcg-et-al',
    title: 'LCGs-et-al.',
    games: [
      { tag: 'AGOT', name: 'A Game of Thrones: The Card Game (1st & 2nd Ed)', era: 'LCG', shape: 'crown', c1: '#991b1b', c2: '#1c1917' },
      { tag: 'ASHES', name: 'Ashes Reborn: Rise of the Phoenixborn', era: 'LCG', shape: 'flame', c1: '#ea580c', c2: '#1e1b4b' },
      { tag: 'COC', name: 'Call of Cthulhu: The Card Game', era: 'LCG', shape: 'ankh', c1: '#047857', c2: '#090d16' },
      { tag: 'DT', name: 'Doomtown: Reloaded / Weird West', era: 'LCG', shape: 'star', c1: '#b45309', c2: '#18181b' },
      { tag: 'L5RFFG', name: 'Legend of the Five Rings: The Card Game (FFG)', era: 'LCG', shape: 'yin', c1: '#1d4ed8', c2: '#0f172a' },
      { tag: 'SWLCG', name: 'Star Wars: The Card Game (FFG)', era: 'LCG', shape: 'delta', c1: '#dc2626', c2: '#0f172a' },
      { tag: 'VTMR', name: 'Vampire: The Masquerade – Rivals', era: 'LCG', shape: 'ankh', c1: '#9f1239', c2: '#18181b' },
      { tag: 'WHI', name: 'Warhammer: Invasion', era: 'LCG', shape: 'swords', c1: '#4f46e5', c2: '#0f172a' }
    ]
  },
  {
    id: 'digital-first',
    title: 'Digital-Video-First Card-Games',
    games: [
      { tag: 'ART', name: 'Artifact Classic / Foundry', era: 'Digital-First', shape: 'crest', c1: '#b91c1c', c2: '#1e1b4b' },
      { tag: 'DUEL', name: 'Duelyst / Duelyst II', era: 'Digital-First', shape: 'hex', c1: '#0284c7', c2: '#0f172a' },
      { tag: 'ETRN', name: 'Eternal Card Game', era: 'Digital-First', shape: 'flame', c1: '#d97706', c2: '#1e1b4b' },
      { tag: 'FAER', name: 'Faeria', era: 'Digital-First', shape: 'wing', c1: '#059669', c2: '#064e3b' },
      { tag: 'HEX', name: 'HEX: Shards of Fate', era: 'Digital-First', shape: 'circuit', c1: '#7c3aed', c2: '#0f172a' },
      { tag: 'INSC', name: 'Inscryption (Leshy / P03 / Grimora / Magnificus)', era: 'Digital-First', shape: 'claw', c1: '#15803d', c2: '#18181b' },
      { tag: 'KARDS', name: 'KARDS: The WWII Card Game', era: 'Digital-First', shape: 'helm', c1: '#4d7c0f', c2: '#1a2e05' },
      { tag: 'LORUN', name: 'Legends of Runeterra', era: 'Digital-First', shape: 'crown', c1: '#0284c7', c2: '#1e1b4b' },
      { tag: 'SNAP', name: 'Marvel Snap', era: 'Digital-First', shape: 'bolt', c1: '#e11d48', c2: '#1e1b4b' },
      { tag: 'MYTH', name: 'Mythgard', era: 'Digital-First', shape: 'helm', c1: '#b45309', c2: '#0f172a' },
      { tag: 'SV', name: 'Shadowverse', era: 'Digital-First', shape: 'wing', c1: '#7e22ce', c2: '#1e1b4b' },
      { tag: 'STS', name: 'Slay the Spire Card Pool', era: 'Digital-First', shape: 'swords', c1: '#b91c1c', c2: '#18181b' },
      { tag: 'TEPP', name: 'TEPPEN', era: 'Digital-First', shape: 'vanguard', c1: '#dc2626', c2: '#1e1b4b' },
      { tag: 'TESL', name: 'The Elder Scrolls: Legends', era: 'Digital-First', shape: 'crest', c1: '#a16207', c2: '#1c1917' }
    ]
  },
  {
    id: 'bcg',
    title: 'BCGs (Board-Card-Games)',
    games: [
      { tag: 'ASC', name: 'Ascension: Deckbuilding Game', era: 'BCG', shape: 'wing', c1: '#6d28d9', c2: '#1e1b4b' },
      { tag: 'BCON', name: 'BattleCON', era: 'BCG', shape: 'swords', c1: '#dc2626', c2: '#18181b' },
      { tag: 'CLANK', name: 'Clank!: A Deck-Building Adventure', era: 'BCG', shape: 'crown', c1: '#0d9488', c2: '#134e4a' },
      { tag: 'DOM', name: 'Dominion', era: 'BCG', shape: 'crown', c1: '#475569', c2: '#0f172a' },
      { tag: 'EXCD', name: 'Exceed Fighting System', era: 'BCG', shape: 'bolt', c1: '#e11d48', c2: '#1e1b4b' },
      { tag: 'GH', name: 'Gloomhaven / Frosthaven Action Cards', era: 'BCG', shape: 'helm', c1: '#0284c7', c2: '#0f172a' },
      { tag: 'LEG', name: 'Legendary: A Marvel Deck Building Game', era: 'BCG', shape: 'shield', c1: '#b91c1c', c2: '#1e3a8a' },
      { tag: 'MKN', name: 'Mage Knight Board Game', era: 'BCG', shape: 'swords', c1: '#4338ca', c2: '#0f172a' },
      { tag: 'SAKU', name: 'Sakura Arms', era: 'BCG', shape: 'wing', c1: '#db2777', c2: '#1e1b4b' },
      { tag: 'SOTM', name: 'Sentinels of the Multiverse', era: 'BCG', shape: 'shield', c1: '#7c3aed', c2: '#0f172a' },
      { tag: 'SR', name: 'Star Realms / Hero Realms', era: 'BCG', shape: 'delta', c1: '#2563eb', c2: '#0f172a' },
      { tag: 'RDI', name: 'The Red Dragon Inn', era: 'BCG', shape: 'mug', c1: '#b45309', c2: '#292524' }
    ]
  }
];

const DEFAULT_OUROBOROS_FORMAT = {
  id: 'ouroboros',
  name: 'Ouroboros',
  description: 'Permanent core format. Non-restricted on deck inclusion by orientation unless format or card stipulations apply; tracks Points-Principle budget and game-level defaults.',
  isBuiltIn: true,
  pointCap: 100,
  unlimitedPoints: false,
  startingLifeFormula: '30 Life',
  maxCopiesPerCard: 4,
  gamePointDefaults: {
    MTG: 1,
    YGO: 1,
    PKM: 1,
    HS: 1,
    SWU: 1,
    CHC: 1,
    GWENT: 1,
    LOR: 1,
    NET: 1,
    FAB: 1,
    ARK: 1,
    LOTR: 1,
    MC: 1,
    WHC: 1,
    WHW: 1,
    CUSTOM: 1
  },
  cardPointOverrides: {},
  bannedCardIds: []
};

function createDefaultDeck(index = 1) {
  return {
    id: `deck_${Date.now()}_${index}`,
    name: `ECG deck #${index}`,
    cards: [],
    deckPreferredVersions: {},
    orientationRoles: {}, // { [orientationKey]: 'primary' | 'secondary' }
    permittedOrientations: [],
    archiveMetadata: {
      orientations: [],
      permissions: [],
      supportedMetronChannels: [],
      particularizedMetronsSupported: true
    },
    exemplarFeatureId: null,
    sampleFeatureCardIds: []
  };
}

const state = {
  activePage: 'home', // 'home' | 'studio' | 'playtest' | 'vault' | 'information'
  informationSubSection: 'all', // 'all' | 'formats' | 'roadmap' | 'orientations' | 'tester'
  sidebarMode: 'search', // 'search' | 'custom' | 'bookmarks'
  selectedSearchGames: new Set(ALL_SUPPORTED_GAMES.filter(g => g.id !== 'CUSTOM').map(g => g.id)),
  searchResults: [],
  activeDeckId: '',
  activeDeckZone: 'main',
  decks: [],
  formats: [JSON.parse(JSON.stringify(DEFAULT_OUROBOROS_FORMAT))],
  activeFormatId: 'ouroboros',
  customCardPool: [],
  bookmarkedCards: [],
  preferredVersions: {},
  selectedTesterOrientations: new Set(),
  viewMode: 'grid',
  deckSortBy: 'alpha_asc',
  groupBy: 'tag',
  activeTagFilter: '',
  cardSize: 2,
  showOverlayBadges: true,
  sampleHandCards: [],
  sharedViewData: null,
  apiCaches: {},
  playtest: {
    turn: 1,
    life: 30,
    mana: 1,
    hand: [],
    library: [],
    battlefield: [],
    graveyard: [],
    exile: [],
    log: []
  }
};

if (state.decks.length === 0) {
  const firstDeck = createDefaultDeck(1);
  state.decks.push(firstDeck);
  state.activeDeckId = firstDeck.id;
}

// =========================================================================
// ORIENTATION ROLE ARBITRATION (PRIMARY vs. SECONDARY)
// =========================================================================
function normalizeOrientationKey(key) {
  return String(key || '').trim();
}

function getDeckOrientationRoles(deck) {
  if (!deck) return {};
  if (!deck.orientationRoles || typeof deck.orientationRoles !== 'object') {
    deck.orientationRoles = {};
  }
  return deck.orientationRoles;
}

function setDeckOrientationRole(deck, orientationKey, role) {
  const key = normalizeOrientationKey(orientationKey);
  if (!deck || !key) return {};
  const roles = getDeckOrientationRoles(deck);
  if (role === ORIENTATION_ROLES.PRIMARY || role === ORIENTATION_ROLES.SECONDARY) {
    roles[key] = role;
  } else {
    delete roles[key];
  }
  return roles;
}

function getSelectedOrientationsForDeck(deck, fallbackSet = null) {
  const roles = getDeckOrientationRoles(deck);
  const roleKeys = Object.keys(roles).filter(
    k => roles[k] === ORIENTATION_ROLES.PRIMARY || roles[k] === ORIENTATION_ROLES.SECONDARY
  );
  if (roleKeys.length > 0) return roleKeys;
  if (Array.isArray(deck?.permittedOrientations) && deck.permittedOrientations.length > 0) {
    return deck.permittedOrientations.map(normalizeOrientationKey).filter(Boolean);
  }
  if (fallbackSet && typeof fallbackSet[Symbol.iterator] === 'function') {
    return Array.from(fallbackSet).map(normalizeOrientationKey).filter(Boolean);
  }
  return [];
}

function partitionPrimaryAndSecondaryOrientations(deck, fallbackSet = null) {
  const roles = getDeckOrientationRoles(deck);
  const primary = [];
  const secondary = [];
  for (const [key, role] of Object.entries(roles)) {
    if (role === ORIENTATION_ROLES.PRIMARY) primary.push(key);
    else if (role === ORIENTATION_ROLES.SECONDARY) secondary.push(key);
  }
  const selected = getSelectedOrientationsForDeck(deck, fallbackSet);
  for (const key of selected) {
    if (!primary.includes(key) && !secondary.includes(key)) {
      secondary.push(key);
    }
  }
  return { primary, secondary, allSelected: selected };
}

// =========================================================================
// AXIOMATIC ACCESSIBILITY MODEL: ISOMETRONIC, NONISOMETRONIC & AMBIMETRONIC
// =========================================================================
function normalizeCardAccessibility(card = {}) {
  const raw = card.accessibility && typeof card.accessibility === 'object' ? card.accessibility : {};

  const isometronic = Array.isArray(raw.isometronic) ? raw.isometronic.map(item => ({
    id: item.id || item.type || item.channel || 'metron',
    type: String(item.type || item.channel || 'metron'),
    channel: String(item.channel || item.type || 'metron').toLowerCase(),
    label: String(item.label || item.type || 'Metron Cost'),
    amount: Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0,
    particularized: Boolean(item.particularized),
    sourceGame: item.sourceGame || card.sourceGame || 'CUSTOM',
    allowExplicitOverride: Boolean(item.allowExplicitOverride)
  })) : [];

  const nonisometronic = Array.isArray(raw.nonisometronic) ? raw.nonisometronic.map(item => ({
    id: item.id || item.orientation || item.value || 'orientation',
    category: String(item.category || 'Orientation'),
    orientation: String(item.orientation || item.value || '').trim(),
    label: String(item.label || item.orientation || item.value || 'Orientation Req'),
    sourceGame: item.sourceGame || card.sourceGame || 'CUSTOM',
    gates: [ACCESS_GATES.ARCHIVE_ONLY, ACCESS_GATES.PLAY_ONLY, ACCESS_GATES.BOTH].includes(item.gates)
      ? item.gates
      : ACCESS_GATES.BOTH,
    allowExplicitOverride: Boolean(item.allowExplicitOverride)
  })) : [];

  const ambimetronic = Array.isArray(raw.ambimetronic) ? raw.ambimetronic.map(item => ({
    id: item.id || item.orientation || item.aspect || 'ambimetronic',
    orientation: String(item.orientation || item.aspect || item.value || '').trim(),
    label: String(item.label || item.orientation || item.aspect || 'Ambimetronic Req'),
    sourceGame: item.sourceGame || card.sourceGame || 'SWU',
    taxPerUnmet: Number.isFinite(Number(item.taxPerUnmet)) ? Number(item.taxPerUnmet) : 2,
    allowExplicitOverride: Boolean(item.allowExplicitOverride)
  })) : [];

  const effectOverrides = card.effectOverrides && typeof card.effectOverrides === 'object'
    ? {
        allowNonisoToPayIso: Boolean(card.effectOverrides.allowNonisoToPayIso),
        allowIsoToSatisfyNoniso: Boolean(card.effectOverrides.allowIsoToSatisfyNoniso),
        notes: String(card.effectOverrides.notes || '')
      }
    : { allowNonisoToPayIso: false, allowIsoToSatisfyNoniso: false, notes: '' };

  return { isometronic, nonisometronic, ambimetronic, effectOverrides };
}

function canIncludeInArchive(card, archive = {}) {
  const { nonisometronic } = normalizeCardAccessibility(card);
  const archiveOrientations = new Set(
    (archive.orientations || []).map(o => String(o).trim().toLowerCase()).filter(Boolean)
  );
  const archivePermissions = new Set(
    (archive.permissions || []).map(p => String(p).trim().toLowerCase()).filter(Boolean)
  );

  const blockers = [];
  for (const req of nonisometronic) {
    if (req.gates === ACCESS_GATES.PLAY_ONLY) continue;
    const needed = req.orientation.toLowerCase();
    if (!needed) continue;
    const met = archiveOrientations.has(needed) || archivePermissions.has(needed);
    if (!met) {
      blockers.push(req.label || req.orientation);
    }
  }

  return {
    allowed: blockers.length === 0,
    blockers
  };
}

function canPlayCardAtTime(card, gameState = {}) {
  const { isometronic, nonisometronic, ambimetronic, effectOverrides } = normalizeCardAccessibility(card);
  const availableMetrons = gameState.availableMetrons || {};
  const activeOrientations = new Set(
    (gameState.activeOrientations || []).map(o => String(o).trim().toLowerCase()).filter(Boolean)
  );

  const unmet = [];

  for (const iso of isometronic) {
    const channel = iso.channel || 'metron';
    const required = Math.max(0, Number(iso.amount) || 0);
    const available = Number(availableMetrons[channel] ?? availableMetrons.generic ?? 0);
    const overriddenByEffect = Boolean(effectOverrides.allowNonisoToPayIso && iso.allowExplicitOverride);

    if (available < required && !overriddenByEffect) {
      unmet.push({
        axis: ORIENTATION_AXES.ISOMETRONIC,
        detail: `${iso.label} (need ${required}, have ${available})`
      });
    }
  }

  for (const nonIso of nonisometronic) {
    if (nonIso.gates === ACCESS_GATES.ARCHIVE_ONLY) continue;
    const needed = nonIso.orientation.toLowerCase();
    const overriddenByEffect = Boolean(effectOverrides.allowIsoToSatisfyNoniso && nonIso.allowExplicitOverride);

    if (needed && !activeOrientations.has(needed) && !overriddenByEffect) {
      unmet.push({
        axis: ORIENTATION_AXES.NONISOMETRONIC,
        detail: nonIso.label || nonIso.orientation
      });
    }
  }

  // Ambimetronic requirements influence quantity of metrons needed to pay cost
  for (const ambi of ambimetronic) {
    const needed = ambi.orientation.toLowerCase();
    if (needed && !activeOrientations.has(needed) && !ambi.allowExplicitOverride) {
      unmet.push({
        axis: ORIENTATION_AXES.AMBIMETRONIC,
        detail: `${ambi.label || ambi.orientation} (+${ambi.taxPerUnmet} metron cost surcharge)`
      });
    }
  }

  return {
    playable: unmet.length === 0,
    unmet
  };
}

// =========================================================================
// ZONE & ARCHIVE EXTRACTION (EXCLUDING MAYBEBOARD FROM ARCHIVE)
// =========================================================================
function getCardZone(entry) {
  if (!entry || typeof entry !== 'object') return 'main';
  return String(entry.zone || 'main').toLowerCase();
}

function getDeckCardsForScope(deck, scope = 'main') {
  const allEntries = Array.isArray(deck?.cards) ? deck.cards : [];
  const normalizedScope = String(scope || 'main').toLowerCase();

  if (normalizedScope === 'archive' || normalizedScope === 'all_archive') {
    // Archive explicitly excludes maybeboard
    return allEntries.filter(entry => getCardZone(entry) !== 'maybeboard');
  }
  return allEntries.filter(entry => getCardZone(entry) === normalizedScope);
}

// =========================================================================
// METRON PRODUCER CLASSIFICATION & 7 DECK-DETAIL READOUTS
// =========================================================================
function classifyMetronProducer(card) {
  const mp = card?.metronProducer || card?.metron_producer || null;
  if (!mp || mp.isProducer === false) return null;

  const isTerrain = Boolean(
    mp.isTerrain ??
    (String(mp.mechanism || '').toLowerCase() === 'terrain') ??
    (String(card?.category || '').toLowerCase().includes('land'))
  );

  const rawTemporal = String(mp.temporalScope || mp.duration || (isTerrain ? 'permanent' : '')).toLowerCase();
  const temporalScope = rawTemporal === 'temporary' || rawTemporal === 'burst'
    ? 'temporary'
    : 'permanent';

  let producerKind = METRON_PRODUCER_CATEGORIES.PERMANENT_NON_TERRAIN;
  if (isTerrain) {
    producerKind = METRON_PRODUCER_CATEGORIES.TERRAIN;
  } else if (temporalScope === 'temporary') {
    producerKind = METRON_PRODUCER_CATEGORIES.TEMPORARY;
  }

  const producedOrientations = Array.isArray(mp.producedOrientations)
    ? mp.producedOrientations.map(o => String(o).trim().toLowerCase()).filter(Boolean)
    : [];

  return {
    isProducer: true,
    isTerrain,
    temporalScope,
    producerKind,
    producedOrientations
  };
}

function formatProportion(matchingCount, totalCount) {
  if (!totalCount || totalCount <= 0) return '0% (0/0)';
  const pct = Math.round((matchingCount / totalCount) * 1000) / 10;
  return `${pct}% (${matchingCount}/${totalCount})`;
}

function computeProducerProportionsForSelected(producers, selectedOrientations) {
  const total = producers.length;
  const byOrientation = {};
  for (const ori of selectedOrientations) {
    const target = String(ori).trim().toLowerCase();
    const matches = producers.filter(p => p.producedOrientations.includes(target)).length;
    byOrientation[ori] = {
      matches,
      total,
      ratio: total > 0 ? matches / total : 0,
      formatted: formatProportion(matches, total)
    };
  }
  return {
    totalProducers: total,
    byOrientation
  };
}

function evaluateAmbimetronicMet(orientationKey, archiveObj, activePermissionSet) {
  const clean = String(orientationKey || '').trim().toLowerCase();
  const baseOri = clean.includes('::') ? clean.split('::').slice(1).join('::').trim() : clean;
  const archiveOrientations = new Set(
    (archiveObj?.orientations || []).map(o => String(o).trim().toLowerCase())
  );
  const archivePermissions = new Set(
    (archiveObj?.permissions || []).map(p => String(p).trim().toLowerCase())
  );

  return (
    activePermissionSet.has(clean) ||
    activePermissionSet.has(baseOri) ||
    archiveOrientations.has(clean) ||
    archiveOrientations.has(baseOri) ||
    archivePermissions.has(clean) ||
    archivePermissions.has(baseOri)
  );
}

function evaluateIsometronicAvailable(orientationKey, archiveObj) {
  const clean = String(orientationKey || '').trim().toLowerCase();
  const gamePart = clean.includes('::') ? clean.split('::')[0].trim().toUpperCase() : '';
  const oriPart = clean.includes('::') ? clean.split('::').slice(1).join('::').trim() : clean;

  const supportedChannels = new Set(
    (archiveObj?.supportedMetronChannels || []).map(c => String(c).trim().toLowerCase())
  );
  const archiveOrientations = new Set(
    (archiveObj?.orientations || []).map(o => String(o).trim().toLowerCase())
  );

  const gameMeta = gamePart ? ALL_SUPPORTED_GAMES.find(g => g.id === gamePart) : null;
  if (supportedChannels.size > 0) {
    return supportedChannels.has(clean) || supportedChannels.has(oriPart) || supportedChannels.has(gamePart.toLowerCase());
  }
  if (archiveOrientations.size > 0) {
    return archiveOrientations.has(clean) || archiveOrientations.has(oriPart);
  }
  if (gameMeta) {
    // Non-metron games (such as YGO) have no metron requirement channel
    return gameMeta.id !== 'YGO';
  }
  return true;
}

function computeDeckDetailReadoutsForScope(deck, scope = 'main', fallbackSelectedSet = null) {
  const selectedOrientations = getSelectedOrientationsForDeck(deck, fallbackSelectedSet);
  const selectedLower = new Set(selectedOrientations.map(s => String(s).trim().toLowerCase()));
  const archiveObj = deck?.archiveMetadata || {};
  const activePermissions = new Set([
    ...selectedOrientations.map(s => String(s).trim().toLowerCase()),
    ...((archiveObj.permissions || []).map(p => String(p).trim().toLowerCase()))
  ]);

  const scopeEntries = getDeckCardsForScope(deck, scope);

  // 1. Unselected orientations that have abilities with costs among cards in the evaluated scope
  const unselectedCostAbilities = [];
  for (const entry of scopeEntries) {
    const card = entry?.card || entry || {};
    const abilities = Array.isArray(card.abilities) ? card.abilities : [];
    for (const ab of abilities) {
      const hasCost = Boolean(
        ab?.hasCost ||
        (Number(ab?.costAmount) > 0) ||
        (typeof ab?.cost === 'string' && ab.cost.trim().length > 0 && ab.cost.trim() !== '0')
      );
      if (!hasCost) continue;
      const abOrientations = Array.isArray(ab.orientations) ? ab.orientations : [];
      for (const ori of abOrientations) {
        const oriStr = String(ori).trim();
        if (!oriStr) continue;
        const oriLower = oriStr.toLowerCase();
        const isSelected = Array.from(selectedLower).some(
          sel => sel === oriLower || sel.endsWith(`::${oriLower}`)
        );
        if (!isSelected) {
          unselectedCostAbilities.push({
            orientation: oriStr,
            cardName: card.name || 'Unnamed Card',
            cost: ab.cost || `${ab.costAmount || 1}`,
            abilityText: ab.text || ab.name || 'Costed Ability'
          });
        }
      }
    }
  }

  // 2. Selected isometronic requirements available given Archive particularities
  const selectedIsometronicAvailability = selectedOrientations.map(ori => ({
    orientation: ori,
    available: evaluateIsometronicAvailable(ori, archiveObj)
  }));

  // 3. Selected ambimetronic requirements met
  const selectedAmbimetronicStatus = selectedOrientations.map(ori => ({
    orientation: ori,
    met: evaluateAmbimetronicMet(ori, archiveObj, activePermissions)
  }));

  // 4-7. Mainboard metron-producer proportions for each SELECTED orientation
  const mainboardEntries = getDeckCardsForScope(deck, 'main');
  const allMainProducers = [];
  const terrainMainProducers = [];
  const temporaryMainProducers = [];
  const permanentNonTerrainMainProducers = [];

  for (const entry of mainboardEntries) {
    const card = entry?.card || entry || {};
    const classified = classifyMetronProducer(card);
    if (!classified) continue;
    allMainProducers.push(classified);
    if (classified.producerKind === METRON_PRODUCER_CATEGORIES.TERRAIN) {
      terrainMainProducers.push(classified);
    } else if (classified.producerKind === METRON_PRODUCER_CATEGORIES.TEMPORARY) {
      temporaryMainProducers.push(classified);
    } else {
      permanentNonTerrainMainProducers.push(classified);
    }
  }

  return {
    scope,
    excludesMaybeboard: true,
    selectedOrientations,
    unselectedOrientationsWithCostedAbilities: unselectedCostAbilities,
    selectedIsometronicAvailable: selectedIsometronicAvailability,
    selectedAmbimetronicMet: selectedAmbimetronicStatus,
    mainboardProportions: {
      allMetronProducers: computeProducerProportionsForSelected(allMainProducers, selectedOrientations),
      metronProducersViaTerrain: computeProducerProportionsForSelected(terrainMainProducers, selectedOrientations),
      temporaryMetronProducers: computeProducerProportionsForSelected(temporaryMainProducers, selectedOrientations),
      permanentButNotTerrainMetronProducers: computeProducerProportionsForSelected(permanentNonTerrainMainProducers, selectedOrientations)
    }
  };
}

function computeAllRequestedScopeReadouts(deck, fallbackSelectedSet = null) {
  const result = {};
  for (const scope of ARCHIVE_EVALUATION_SCOPES) {
    result[scope] = computeDeckDetailReadoutsForScope(deck, scope, fallbackSelectedSet);
  }
  return result;
}

function evaluateOrientationCombination(selectedKeys = []) {
  const entries = Array.from(selectedKeys).map(raw => {
    const str = String(raw);
    const parts = str.split('::');
    if (parts.length >= 2) {
      return { key: str, game: parts[0], orientation: parts.slice(1).join('::') };
    }
    return { key: str, game: 'ECLECTIC', orientation: str };
  });

  const gamesContributed = Array.from(new Set(entries.map(e => e.game)));
  return {
    count: entries.length,
    gamesContributed,
    entries,
    normalizedOrientations: entries.map(e => e.orientation.toLowerCase())
  };
}

function getAllOrientationCatalogEntries() {
  return SUPPORTED_GAME_ORIENTATION_PARTICULARITIES.flatMap(gameEntry =>
    (gameEntry.orientations || []).map(rawOrientation => {
      const label = String(rawOrientation).trim();
      return {
        key: `${gameEntry.id}::${label}`,
        gameId: gameEntry.id,
        game: gameEntry.game,
        axis: gameEntry.axis,
        orientation: label,
        metronParticularized: Boolean(gameEntry.metronParticularized),
        isometronicSpec: gameEntry.isometronicSpec,
        nonisometronicSpec: gameEntry.nonisometronicSpec
      };
    })
  );
}

function findGameMetaById(gameId) {
  const normalized = String(gameId || '').trim().toUpperCase();
  return ALL_SUPPORTED_GAMES.find(g => g.id.toUpperCase() === normalized) || null;
}

// Expose core data, role arbitration, Archive/zone evaluators, and readouts on window
window.ORIENTATION_AXES = ORIENTATION_AXES;
window.ACCESS_GATES = ACCESS_GATES;
window.ORIENTATION_ROLES = ORIENTATION_ROLES;
window.DECK_ZONES = DECK_ZONES;
window.ARCHIVE_EVALUATION_SCOPES = ARCHIVE_EVALUATION_SCOPES;
window.METRON_PRODUCER_CATEGORIES = METRON_PRODUCER_CATEGORIES;
window.ALL_SUPPORTED_GAMES = ALL_SUPPORTED_GAMES;
window.SUPPORTED_GAME_ORIENTATION_PARTICULARITIES = SUPPORTED_GAME_ORIENTATION_PARTICULARITIES;
window.TO_BE_SUPPORTED_SUBCATEGORIES = TO_BE_SUPPORTED_SUBCATEGORIES;
window.DEFAULT_OUROBOROS_FORMAT = DEFAULT_OUROBOROS_FORMAT;
window.createDefaultDeck = createDefaultDeck;
window.state = state;
window.normalizeOrientationKey = normalizeOrientationKey;
window.getDeckOrientationRoles = getDeckOrientationRoles;
window.setDeckOrientationRole = setDeckOrientationRole;
window.getSelectedOrientationsForDeck = getSelectedOrientationsForDeck;
window.partitionPrimaryAndSecondaryOrientations = partitionPrimaryAndSecondaryOrientations;
window.normalizeCardAccessibility = normalizeCardAccessibility;
window.canIncludeInArchive = canIncludeInArchive;
window.canPlayCardAtTime = canPlayCardAtTime;
window.getCardZone = getCardZone;
window.getDeckCardsForScope = getDeckCardsForScope;
window.classifyMetronProducer = classifyMetronProducer;
window.formatProportion = formatProportion;
window.computeProducerProportionsForSelected = computeProducerProportionsForSelected;
window.computeDeckDetailReadoutsForScope = computeDeckDetailReadoutsForScope;
window.computeAllRequestedScopeReadouts = computeAllRequestedScopeReadouts;
window.evaluateOrientationCombination = evaluateOrientationCombination;
window.getAllOrientationCatalogEntries = getAllOrientationCatalogEntries;
window.findGameMetaById = findGameMetaById;
