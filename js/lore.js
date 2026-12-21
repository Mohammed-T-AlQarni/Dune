// Original reference notes for the Codex. Written for this app (not taken from the books).
// Every fact has a "stage" so the Spoiler Shield can hide it until you get there:
//   1 = reading Dune            2 = finished Dune            3 = finished Dune Messiah
//   4 = finished Children       5 = finished God Emperor     6 = finished Heretics   7 = finished all
// A book's characters are introduced at that book's stage; what happens to them is one stage later.

export const STAGES = [
  null,
  'Reading Dune',
  'Finished Dune',
  'Finished Dune Messiah',
  'Finished Children of Dune',
  'Finished God Emperor of Dune',
  'Finished Heretics of Dune',
  'Finished the whole saga',
];

export const HOUSES = {
  atreides: { name: 'House Atreides', color: '#4f8a6b' },
  harkonnen: { name: 'House Harkonnen', color: '#8f3a2c' },
  corrino: { name: 'House Corrino', color: '#b58a2d' },
  fremen: { name: 'Fremen', color: '#c06a2b' },
  bg: { name: 'Bene Gesserit', color: '#7a6aa8' },
  tleilax: { name: 'Bene Tleilax', color: '#6b7f3a' },
  guild: { name: 'Spacing Guild', color: '#3f7894' },
  other: { name: 'Others', color: '#8a8070' },
  matres: { name: 'Honored Matres', color: '#a0335a' },
};

export const CHARACTERS = [
  // — Dune —
  { name: 'Paul Atreides', aka: 'Usul · Muad’Dib', house: 'atreides', at: 1, lines: [
    [1, 'Fifteen-year-old son and heir of Duke Leto, trained as a fighter and a Mentat — and, quietly, in his mother’s Bene Gesserit ways.'],
    [2, 'Takes the Fremen names Usul and Muad’Dib, leads the Fremen to victory and takes the Imperial throne.'],
    [3, 'Walks blind into the desert after Chani’s death, leaving his newborn twins behind.'],
    [4, 'Returns as the blind Preacher, and is killed in Arrakeen.'],
  ] },
  { name: 'Duke Leto Atreides', house: 'atreides', at: 1, lines: [
    [1, 'Head of House Atreides, ordered by the Emperor to leave the ocean world Caladan and take over Arrakis.'],
    [2, 'Betrayed by Dr. Yueh and captured. His poison-gas tooth misses the Baron and kills Piter de Vries.'],
  ] },
  { name: 'Lady Jessica', house: 'bg', at: 1, lines: [
    [1, 'Bene Gesserit, the Duke’s bound concubine and Paul’s mother. Her order told her to bear a daughter; she gave the Duke a son.'],
    [2, 'Becomes a Reverend Mother of the Fremen, and learns she is the daughter of Baron Harkonnen.'],
    [4, 'Returns to Arrakis from Caladan, then goes to House Corrino to train Farad’n.'],
  ] },
  { name: 'Thufir Hawat', house: 'atreides', at: 1, lines: [
    [1, 'Mentat and Master of Assassins who has served three generations of Atreides.'],
    [2, 'Forced into Harkonnen service after the attack; dies rather than obey an order to kill Paul.'],
  ] },
  { name: 'Gurney Halleck', house: 'atreides', at: 1, lines: [
    [1, 'Warrior-troubadour of House Atreides with an inkvine scar from the Harkonnen slave pits, never far from his baliset.'],
    [2, 'Survives among the smugglers and finds Paul again in the desert.'],
  ] },
  { name: 'Duncan Idaho', aka: 'Hayt (as a ghola)', house: 'atreides', at: 1, lines: [
    [1, 'Swordmaster of the Ginaz, fiercely loyal to the Atreides; sent ahead to make contact with the Fremen.'],
    [2, 'Dies holding off the Sardaukar so Paul and Jessica can escape.'],
    [2, 'Returns in Dune Messiah as Hayt, a ghola grown by the Tleilaxu.'],
    [3, 'Recovers his original memories. In Children of Dune he is married to Alia.'],
    [4, 'Over the following millennia the God Emperor keeps bringing him back as ghola after ghola.'],
    [5, 'A new Duncan ghola is being raised by the Bene Gesserit on Gammu.'],
    [6, 'Regains the memories of all his past lives, and is bound to Murbella.'],
    [7, 'Escapes Chapterhouse in the no-ship with Sheeana.'],
  ] },
  { name: 'Dr. Wellington Yueh', house: 'atreides', at: 1, lines: [
    [1, 'Suk doctor of House Atreides, whose Imperial Conditioning is supposed to make betrayal impossible.'],
    [2, 'Betrays the Duke to save his wife Wanna, and is killed by the people he helped.'],
  ] },
  { name: 'Baron Vladimir Harkonnen', house: 'harkonnen', at: 1, lines: [
    [1, 'Head of House Harkonnen, so fat he floats on suspensors; the mind behind the plot against the Atreides.'],
    [2, 'Lady Jessica’s father. Killed by the child Alia with a gom jabbar.'],
  ] },
  { name: 'Glossu Rabban', aka: '“The Beast”', house: 'harkonnen', at: 1, lines: [
    [1, 'The Baron’s elder nephew, who squeezes Arrakis brutally for spice.'],
  ] },
  { name: 'Feyd-Rautha Harkonnen', house: 'harkonnen', at: 1, lines: [
    [1, 'The Baron’s younger nephew and chosen heir; a showman in the Harkonnen gladiator arena.'],
    [2, 'Killed by Paul in a knife duel in front of the Emperor.'],
  ] },
  { name: 'Piter de Vries', house: 'harkonnen', at: 1, lines: [
    [1, 'The Baron’s twisted Mentat and assassin.'],
    [2, 'Killed by the poison gas meant for the Baron.'],
  ] },
  { name: 'Shaddam IV', house: 'corrino', at: 1, lines: [
    [1, 'Padishah Emperor of the Known Universe, of House Corrino, whose power rests on his Sardaukar soldiers.'],
    [2, 'Forced from the throne and exiled to Salusa Secundus.'],
  ] },
  { name: 'Princess Irulan', house: 'corrino', at: 1, lines: [
    [1, 'Shaddam’s eldest daughter. Passages from her histories open many of Dune’s chapters.'],
    [2, 'Married to Paul as part of the peace, a wife in name only.'],
    [3, 'Joins the plot against Paul, then gives her life to raising his children.'],
  ] },
  { name: 'Count Hasimir Fenring', house: 'corrino', at: 1, lines: [
    [1, 'The Emperor’s closest friend and a deadly Imperial agent, married to the Lady Margot.'],
    [2, 'A near-miss in the Bene Gesserit breeding plan; he refuses the Emperor’s order to kill Paul.'],
  ] },
  { name: 'Gaius Helen Mohiam', house: 'bg', at: 1, lines: [
    [1, 'Bene Gesserit Reverend Mother and the Emperor’s Truthsayer, who tests Paul with the box and the gom jabbar.'],
    [3, 'Put to death for her part in the conspiracy against Paul.'],
  ] },
  { name: 'Liet-Kynes', house: 'fremen', at: 1, lines: [
    [1, 'Imperial Planetologist and Judge of the Change on Arrakis, son of the planetologist Pardot Kynes.'],
    [2, 'Secretly a leader of the Fremen who dreams of a green Arrakis. Chani’s father; dies in the desert.'],
  ] },
  { name: 'Stilgar', house: 'fremen', at: 1, lines: [
    [1, 'Naib (leader) of Sietch Tabr.'],
    [2, 'Becomes one of Paul’s most devoted followers.'],
  ] },
  { name: 'Chani', aka: 'Sihaya', house: 'fremen', at: 1, lines: [
    [1, 'A Fremen girl who appears in Paul’s dreams before he ever meets her.'],
    [2, 'Daughter of Liet-Kynes and Paul’s beloved. Their first son is killed as a baby.'],
    [3, 'Dies giving birth to the twins Leto II and Ghanima.'],
  ] },
  { name: 'Shadout Mapes', house: 'fremen', at: 1, lines: [
    [1, 'Fremen housekeeper of the residence in Arrakeen, who gives Jessica a crysknife.'],
    [2, 'Killed by Yueh on the night of the attack.'],
  ] },
  { name: 'Jamis', house: 'fremen', at: 1, lines: [
    [1, 'A Fremen in Stilgar’s band.'],
    [2, 'Challenges Paul and dies in the duel. His widow Harah joins Paul’s household.'],
  ] },
  { name: 'Alia Atreides', aka: 'St. Alia-of-the-Knife', house: 'atreides', at: 2, lines: [
    [2, 'Paul’s little sister, “pre-born” with adult awareness because Jessica drank the Water of Life while carrying her.'],
    [3, 'Rules as regent with Duncan Idaho at her side.'],
    [4, 'Taken over by the inner voice of the Baron — “Abomination” — and ends her own life.'],
  ] },
  // — Dune Messiah —
  { name: 'Scytale', house: 'tleilax', at: 2, lines: [
    [2, 'Tleilaxu Face Dancer who can take any shape; a conspirator against Paul.'],
    [3, 'Killed by the blind Paul, who sees through his newborn son’s eyes.'],
  ] },
  { name: 'Edric', house: 'guild', at: 2, lines: [
    [2, 'Guild Navigator who lives in a tank of spice gas; his presence hides the conspiracy from Paul’s prescience.'],
  ] },
  { name: 'Bijaz', house: 'tleilax', at: 2, lines: [
    [2, 'A Tleilaxu dwarf given to Paul — a living store of memories with a purpose of his own.'],
  ] },
  { name: 'Korba', house: 'fremen', at: 2, lines: [
    [2, 'Once a Fedaykin commando, now a high priest of the Qizarate.'],
  ] },
  // — Children of Dune —
  { name: 'Leto II', aka: 'The God Emperor · The Tyrant', house: 'atreides', at: 3, lines: [
    [3, 'Son of Paul and Chani and Ghanima’s twin, pre-born like his aunt Alia.'],
    [4, 'Takes a living skin of sandtrout and starts to change into something other than human to walk the “Golden Path”.'],
    [4, 'In God Emperor of Dune he has ruled for some 3,500 years, his body almost entirely a great sandworm.'],
    [5, 'Killed when his cart falls from a bridge into the Idaho River; his body breaks apart into sandtrout.'],
  ] },
  { name: 'Ghanima', house: 'atreides', at: 3, lines: [
    [3, 'Leto’s twin sister, also pre-born, who keeps the inner memory of her mother Chani close.'],
    [4, 'Becomes the partner of Farad’n Corrino, carrying the Atreides line on.'],
  ] },
  { name: 'Farad’n Corrino', house: 'corrino', at: 3, lines: [
    [3, 'Son of Shaddam’s daughter Wensicia; the Corrino heir to the throne Paul took.'],
    [4, 'Becomes Leto’s Royal Scribe under the name Harq al-Ada, and Ghanima’s partner.'],
  ] },
  { name: 'Wensicia', house: 'corrino', at: 3, lines: [
    [3, 'Daughter of Shaddam IV, plotting to put her son Farad’n on the throne.'],
  ] },
  { name: 'The Preacher', house: 'other', at: 3, lines: [
    [3, 'A blind man led through the streets by a boy, preaching against the religion of Muad’Dib.'],
    [4, 'He is Paul.'],
  ] },
  // — God Emperor of Dune —
  { name: 'Moneo Atreides', house: 'atreides', at: 4, lines: [
    [4, 'Leto II’s majordomo and closest servant, a descendant of Ghanima.'],
    [5, 'Dies in the fall from the bridge with Leto.'],
  ] },
  { name: 'Siona Atreides', house: 'atreides', at: 4, lines: [
    [4, 'Moneo’s daughter, leader of a rebellion against the God Emperor.'],
    [5, 'Carries a trait that hides her from prescience — the result Leto bred for. She and Duncan carry the line on.'],
  ] },
  { name: 'Hwi Noree', house: 'other', at: 4, lines: [
    [4, 'Ambassador from Ix, made to be everything the God Emperor could love.'],
  ] },
  { name: 'Nayla', house: 'other', at: 4, lines: [
    [4, 'A Fish Speaker, utterly loyal to Leto — and also to Siona.'],
    [5, 'Cuts the bridge that sends Leto into the river.'],
  ] },
  { name: 'Malky', house: 'other', at: 4, lines: [
    [4, 'Former Ixian ambassador and one of the few who could argue with Leto as an equal.'],
  ] },
  // — Heretics of Dune —
  { name: 'Miles Teg', house: 'bg', at: 5, lines: [
    [5, 'Retired Bashar (supreme commander) of the Bene Gesserit and a Mentat, called back to guard the new Duncan ghola. Has Atreides features.'],
    [6, 'Discovers he can move faster than the eye can follow and see no-ships; killed in the attack on Rakis.'],
    [7, 'Reborn as a ghola on Chapterhouse and commands the Sisterhood’s forces again.'],
  ] },
  { name: 'Darwi Odrade', house: 'bg', at: 5, lines: [
    [5, 'Reverend Mother sent to Rakis, with Atreides features and a talent for surprises.'],
    [6, 'Miles Teg’s daughter, and the next Mother Superior.'],
    [7, 'Killed by the Great Honored Matre during the talks at Junction.'],
  ] },
  { name: 'Alma Mavis Taraza', house: 'bg', at: 5, lines: [
    [5, 'Mother Superior of the Bene Gesserit, a player of very long games.'],
    [6, 'Killed in the Honored Matres’ attack on Rakis.'],
  ] },
  { name: 'Sheeana', house: 'bg', at: 5, lines: [
    [5, 'A girl of Rakis who can command the sandworms, taken under the Sisterhood’s wing.'],
    [7, 'Leaves Chapterhouse with Duncan in the no-ship.'],
  ] },
  { name: 'Lucilla', house: 'bg', at: 5, lines: [
    [5, 'Bene Gesserit Imprinter assigned to bind the Duncan ghola to the Sisterhood.'],
  ] },
  { name: 'Schwangyu', house: 'bg', at: 5, lines: [
    [5, 'Reverend Mother in charge of the keep on Gammu, and no friend of the ghola project.'],
  ] },
  { name: 'Tylwyth Waff', house: 'tleilax', at: 5, lines: [
    [5, 'Tleilaxu Master with schemes of his own and Face Dancers to carry them out.'],
  ] },
  { name: 'Murbella', house: 'matres', at: 5, lines: [
    [5, 'A young Honored Matre caught during the escape from Gammu.'],
    [6, 'Bound to Duncan, and taken to Chapterhouse.'],
    [7, 'Becomes a Reverend Mother and then Mother Commander, joining the two orders.'],
  ] },
  // — Chapterhouse: Dune —
  { name: 'Bellonda', house: 'bg', at: 6, lines: [
    [6, 'Mentat-Archivist of the Bene Gesserit and Odrade’s sharp-tongued counsellor.'],
  ] },
  { name: 'The Great Honored Matre', aka: 'Dama', house: 'matres', at: 6, lines: [
    [6, 'Leader of the Honored Matres, ruling from the captured Guild planet Junction.'],
  ] },
  { name: 'Scytale (the Master)', house: 'tleilax', at: 6, lines: [
    [6, 'The last Tleilaxu Master, a prisoner on the no-ship with secrets to bargain with. Not the Scytale of Dune Messiah.'],
  ] },
];

// Family trees. A node: { name, at, note, unions: [{ with: {name, at, note}, at, label, children: [...] }], children: [...] }
export const TREES = [
  { title: 'House Atreides', house: 'atreides', planet: 'caladan', world: 'Caladan · ocean homeworld', root: {
    name: 'Paulus Atreides', at: 1, note: 'the Old Duke',
    unions: [{ with: { name: 'Lady Helena', at: 1 }, at: 1, children: [
      { name: 'Duke Leto Atreides', at: 1, unions: [{ with: { name: 'Lady Jessica', at: 1, note: 'Bene Gesserit; bound concubine' }, at: 1, label: 'concubine', children: [
        { name: 'Paul Atreides', at: 1, note: 'Muad’Dib', unions: [
          { with: { name: 'Chani', at: 1, note: 'daughter of Liet-Kynes' }, at: 2, label: 'beloved', children: [
            { name: 'Leto', at: 2, note: 'first son, killed as a baby' },
            { name: 'Leto II', at: 3, note: 'the God Emperor' },
            { name: 'Ghanima', at: 3, unions: [{ with: { name: 'Farad’n Corrino', at: 3 }, at: 4, children: [
              { name: 'many generations…', at: 4, children: [
                { name: 'Moneo Atreides', at: 4, children: [
                  { name: 'Siona Atreides', at: 4, unions: [{ with: { name: 'Duncan Idaho', at: 1, note: 'ghola' }, at: 5, children: [
                    { name: 'many generations…', at: 5, children: [
                      { name: 'Miles Teg', at: 5, note: 'Bashar', children: [
                        { name: 'Darwi Odrade', at: 6, note: 'Mother Superior' },
                      ] },
                    ] },
                  ] }] },
                ] },
              ] },
            ] }] },
          ] },
          { with: { name: 'Princess Irulan', at: 1 }, at: 2, label: 'wife in name', children: [] },
        ] },
        { name: 'Alia Atreides', at: 2, note: 'pre-born', unions: [
          { with: { name: 'Duncan Idaho', at: 1, note: 'ghola' }, at: 3, label: 'married', children: [] },
        ] },
      ] }] },
    ] }],
  } },
  { title: 'House Harkonnen', house: 'harkonnen', planet: 'giedi', world: 'Giedi Prime · industrial homeworld', roots: [
    { name: 'Baron Vladimir Harkonnen', at: 1, note: 'Siridar-Baron', unions: [
      { with: { name: 'a Bene Gesserit', at: 2, note: 'in the Sisterhood’s breeding plan' }, at: 2, children: [
        { name: 'Lady Jessica', at: 2, note: 'mother of Paul and Alia → see House Atreides' },
      ] },
    ] },
    { name: 'Abulurd Harkonnen', at: 1, note: 'the Baron’s half-brother', children: [
      { name: 'Glossu Rabban', at: 1, note: '“The Beast”' },
      { name: 'Feyd-Rautha', at: 1, note: 'the Baron’s heir' },
    ] },
  ] },
  { title: 'House Corrino', house: 'corrino', planet: 'kaitain', world: 'Kaitain · seat of the Padishah Emperors', root: {
    name: 'Shaddam IV', at: 1, note: 'Padishah Emperor', children: [
      { name: 'Princess Irulan', at: 1, note: 'eldest daughter and historian' },
      { name: 'Wensicia', at: 3, children: [
        { name: 'Farad’n Corrino', at: 3, note: 'partner of Ghanima Atreides', noteAt: 4 },
      ] },
      { name: '…and more daughters', at: 1 },
    ],
  } },
  { title: 'The Kynes line', house: 'fremen', planet: 'arrakis', world: 'Arrakis · Dune', root: {
    name: 'Pardot Kynes', at: 1, note: 'first Imperial Planetologist of Arrakis', children: [
      { name: 'Liet-Kynes', at: 1, note: 'Planetologist; Judge of the Change', children: [
        { name: 'Chani', at: 2, note: 'beloved of Paul → see House Atreides' },
      ] },
    ],
  } },
];

// Terms not in Dune's own glossary (the app reads that glossary from your copy of the book).
export const EXTRA_TERMS = [
  { term: 'GHOLA', at: 2, text: 'A person regrown by the Tleilaxu from the cells of someone who has died.' },
  { term: 'FACE DANCER', at: 2, text: 'Tleilaxu mimics who can reshape their faces and bodies to pass as other people.' },
  { term: 'TLEILAXU', at: 2, text: 'The secretive Bene Tleilax, makers of gholas, twisted Mentats and Face Dancers.' },
  { term: 'AXLOTL TANKS', at: 2, text: 'The Tleilaxu vats in which gholas are grown.' },
  { term: 'NAVIGATOR', at: 2, text: 'A Guild Steersman, changed by massive doses of spice, who guides ships through folded space by prescience.' },
  { term: 'QIZARATE', at: 2, text: 'The priesthood of Muad’Dib’s religion.' },
  { term: 'PRE-BORN', at: 2, text: 'A child who wakes in the womb with the memories of all its ancestors.' },
  { term: 'ABOMINATION', at: 2, text: 'Bene Gesserit word for a pre-born, who is thought to be at risk of being taken over by an ancestor within.' },
  { term: 'SANDTROUT', at: 3, text: 'The early, small form of the sandworm, which seals water away underground.' },
  { term: 'GOLDEN PATH', at: 4, text: 'Leto II’s plan, worked out over thousands of years, to keep humanity from extinction.' },
  { term: 'FISH SPEAKERS', at: 4, text: 'The God Emperor’s army and priesthood, made up of women.' },
  { term: 'RAKIS', at: 4, text: 'What Arrakis comes to be called in later ages.' },
  { term: 'DAR-ES-BALAT', at: 4, text: 'The hidden storehouse where the God Emperor’s journals were found.' },
  { term: 'NO-SHIP', at: 5, text: 'A ship built with Ixian technology that cannot be seen by prescience. A smaller version is a no-room or no-chamber.' },
  { term: 'HONORED MATRES', at: 5, text: 'A violent order of women returning from the Scattering, at war with the Bene Gesserit.' },
  { term: 'SCATTERING', at: 5, text: 'The great spread of humanity into unknown space after the God Emperor’s death.' },
  { term: 'OTHER MEMORY', at: 5, text: 'The Bene Gesserit name for the ancestral memories a Reverend Mother can reach.' },
  { term: 'IMPRINTER', at: 5, text: 'A Bene Gesserit trained to bind a person to the Sisterhood through intimate conditioning.' },
  { term: 'THE TYRANT', at: 5, text: 'What later ages call Leto II, the God Emperor.' },
  { term: 'CHAPTERHOUSE', at: 6, text: 'The secret home planet of the Bene Gesserit.' },
  { term: 'JUNCTION', at: 6, text: 'A former Guild planet taken as the Honored Matres’ headquarters.' },
  { term: 'FUTARS', at: 6, text: 'Part-human hunters bred to track down Honored Matres.' },
];

export const TIMELINE = [
  { book: 0, at: 1, gap: 'The beginning', text: 'House Atreides leaves Caladan for Arrakis, the only source of the spice melange.' },
  { book: 1, at: 2, gap: '12 years after Dune', text: 'Paul rules as Emperor while his Jihad burns across the universe, and a conspiracy gathers.' },
  { book: 2, at: 3, gap: '9 years after Dune Messiah', text: 'Alia rules as regent; the twins Leto and Ghanima grow up in a dangerous court.' },
  { book: 3, at: 4, gap: 'About 3,500 years later', text: 'The God Emperor has ruled for millennia over a peaceful, tightly controlled empire.' },
  { book: 4, at: 5, gap: 'About 1,500 years after the God Emperor', text: 'The Bene Gesserit raise a new Duncan Idaho ghola while strangers return from the Scattering.' },
  { book: 5, at: 6, gap: 'Soon after Heretics', text: 'The Sisterhood, hunted by the Honored Matres, fights for its survival from its hidden home world.' },
];

// Words that are glossary terms but too common to underline in the text.
export const COMMON = new Set(['house', 'houses', 'guild', 'spice', 'monitor', 'frigate', 'sink', 'pan', 'la', 'gathering',
  'high council', 'harvester', 'solido', 'shield', 'great convention', 'first moon', 'second moon', 'bled', 'erg',
  'mantene', 'stunner', 'water', 'sandtide', 'graben', 'pyons', 'musky', 'misr', 'sadus', 'derch', 'ach', 'gare', 'naib',
  'fai', 'ilm', 'galach', 'liban', 'filmbook', 'doorseal', 'carryall', 'glowglobe', 'fremkit', 'repkit', 'sietch', 'fremen',
  'mentat', 'maker', 'voice', 'training', 'crushers', 'ghanima', 'usul', 'spice factory', 'spice driver', 'palm lock', 'dark things', 'free traders', 'weather scanner', 'spotter control', 'monitor', 'servok', 'hajj', 'mahdi', 'chaumas', 'jihad', 'arrakis', 'arrakeen', 'caladan', 'jihad', 'sinkchart', 'stillsuit', 'cutteray']);
