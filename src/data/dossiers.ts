export interface CharacterDossier {
  characterId: string;
  age: number;
  affiliation: string;
  weaponName: string;
  traits: string;
  background: string;
  motivation: string;
  fear: string;
  quote: string;
}

export const CHARACTER_DOSSIERS: Record<string, CharacterDossier> = {
  kaelen: {
    characterId: 'kaelen',
    age: 23,
    affiliation: 'Axiom Directorate - Division I (Ballistics & Tactical Enforcement)',
    weaponName: 'Type-07 Folding Coil-Carbine',
    traits: 'Analytical, dryly sarcastic, hyper-observant, secretly protective of reckless teammates.',
    background:
      'Raised in Directorate Dormitory 4 after his parents died in the Year 0 Aizn-0 implosion. He climbed Division I ranks to unseal his father classified dampening telemetry.',
    motivation: 'Uncover the Pylon 3 saboteurs and complete his father Year 0 stabilization equation.',
    fear: 'Freezing mid-calculation during a crisis and losing his squad to Neural Burn.',
    quote: 'Wind shear accounted for. Stand two steps left unless you enjoy shrapnel.',
  },
  sera: {
    characterId: 'sera',
    age: 19,
    affiliation: 'Axiom Directorate - Division I Recon & Rapid Interdiction',
    weaponName: 'Twin Inertia Tonfa-Blades',
    traits: 'Impulsive, competitive, fiercely loyal to Dr. Renji and Kaelen, allergic to long speeches.',
    background:
      'Recruited at twelve with the highest Phase-velocity score in a decade. After an abusive overclock paralyzed her for six months, Dr. Renji rebuilt her limiter and moved her to Kaelen squad.',
    motivation: 'Prove humane limiter calibrations outperform Division Zero reckless overclocks.',
    fear: 'Losing motor control of her legs again.',
    quote: 'Too slow! By the time you finish chanting that verse, you are already three turns behind me.',
  },
  renji: {
    characterId: 'renji',
    age: 36,
    affiliation: 'Axiom Directorate - Division III (Medical Oversight & Reformist Bureau)',
    weaponName: 'Diagnostic Caduceus Drone',
    traits: 'Calm, dry-witted, paternal toward younger operators, quietly ruthless in civic politics.',
    background:
      'As a fourteen-year-old intern on Project Crossphase, his thermal warnings were deleted by director Cassian Vale before Year 0. He built Division III to protect young operators from exploitation.',
    motivation: 'Stop Cassian Vale Orthogonal Choir and dismantle remaining Division Zero black sites.',
    fear: 'Watching Sera or Kaelen burn out because his calibrations arrived a fraction too late.',
    quote: 'Heart rate elevated, cortical heat spiking. Breathe. I am overriding your limiter for thirty seconds.',
  },
  mira: {
    characterId: 'mira',
    age: 25,
    affiliation: 'Independent Cinder Freelancer (Ex-Axiom Division II Demolition)',
    weaponName: 'Mk-IV Piston Pile-Gauntlets',
    traits: 'Blunt, big-hearted, protective of shipyard workers, allergic to corporate and Synod pomp.',
    background:
      'Former Division II partner to Noel Axis. When ordered to seal a leaking substation with technicians trapped inside, she smashed the blast door open, saved the crew, and tore off her badge.',
    motivation: 'Keep the working-class Seam districts from becoming collateral damage in the Choir plot.',
    fear: 'Growing compliant and realizing too late that following orders got innocent people killed.',
    quote: 'Pretty glass shield you have got there. Let us see how the math holds up when I punch through.',
  },
  noel: {
    characterId: 'noel',
    age: 27,
    affiliation: 'Axiom Directorate - Division II (Spatial Infrastructure Garrison Captain)',
    weaponName: 'Aegis-IX Folding Spatial Prism',
    traits: 'Stoic, honorable, literal-minded, quietly burdened by civic duty.',
    background:
      'Third-generation defense engineer and Mira former partner. When Mira deserted during the substation crisis, Noel quietly took the court-martial blame so Division I hunters would not pursue her.',
    motivation: 'Hold all six Dampening Pylons intact until every civilian train clears Vector Plaza.',
    fear: 'Discovering the institution he sacrificed his friendships to uphold is complicit in treason.',
    quote: 'Coordinates locked. Stand behind the lattice. Nothing passes this line while I draw breath.',
  },
  lyra: {
    characterId: 'lyra',
    age: 22,
    affiliation: 'Crimson Rite - Order of Sanctuary Wardens (First-Responder Relief)',
    weaponName: 'Crozier of the Salt Bell',
    traits: 'Compassionate, iron-willed under pressure, quietly stubborn, empathetic mediator.',
    background:
      'Daughter of a canal ferryman saved during Year 0 ash fallout. She trained in Seam quarantine clinics, witnessing firsthand that Substrate disasters strike Axiom and Rite citizens equally.',
    motivation: 'Protect southern refugee wards and prove Axiom and Rite can harmonize safely.',
    fear: 'Her left wrist Vein Frost calcification progressing before the crisis ends.',
    quote: 'Pain is not proof of righteousness, Kaelen. Let the ward carry the weight for a moment.',
  },
  dante: {
    characterId: 'dante',
    age: 26,
    affiliation: 'Crimson Rite - Astrolabe Scriptorium (Senior Field Transcriber)',
    weaponName: 'Quicksilver Astrolabe & Stylus',
    traits: 'Witty, endlessly curious, diplomatic, quietly subversive toward Synod censorship.',
    background:
      'Raised inside the Scriptorium stacks, Dante decoded forbidden Year 0 joint notebooks and discovered Axiom equations and Rite sigils share the same underlying Substrate grammar.',
    motivation: 'Synthesize a stable Crossphase harmonic to heal the Fault without human sacrifice.',
    fear: 'Watching the Synod burn centuries of knowledge out of fear, or seeing his notes weaponized.',
    quote: 'Fascinating! When Kaelen vector hits my ink seal, reality does not cancel, it sings.',
  },
  isolde: {
    characterId: 'isolde',
    age: 24,
    affiliation: 'Crimson Rite - Order of Pyre Cantors (Purification Strike Envoy)',
    weaponName: 'Three Cinder-Blade Reliquaries',
    traits: 'Proud, theatrical, fiercely protective beneath a regal exterior, perfectionist.',
    background:
      'Sole surviving heir of House Cinder near Sector Aizn-0. Raised by the Synod as a living symbol of liturgical resolve, she respects actions on the field over hollow politics.',
    motivation: 'Purge Orthogonal Choir defectors who stained Rite honor by targeting civilian wards.',
    fear: 'Losing control of her pyre output inside crowded urban corridors.',
    quote: 'Stand clear of the ash line. Whatever crawled out of that fault returns to cinders tonight.',
  },
  malakor: {
    characterId: 'malakor',
    age: 31,
    affiliation: 'Crimson Rite - The Iron Tribunal (High Adjudicator)',
    weaponName: 'Judgement Chain-Halberd',
    traits: 'Relentless, incorruptible, austere, unexpectedly fair when confronted with hard proof.',
    background:
      'Trained from youth to enforce the Concordat ban on unlawful resonance. Once pursued Vespera across three districts before letting her go upon discovering she had destroyed a plague effigy.',
    motivation: 'Root out every Orthogonal Choir traitor inside both the Synod and the Directorate.',
    fear: 'Realizing a decade of strict obedience served corrupt masters.',
    quote: 'By Article Four of the Concordat, speak your defense quickly or be bound in silence.',
  },
  vespera: {
    characterId: 'vespera',
    age: 24,
    affiliation: 'Independent Seam Apothecary (Exiled from Seventh Cell)',
    weaponName: 'Five Suspended Cursed Needles & Wire Spool',
    traits: 'Quietly sardonic, nocturnal, observant, deeply humane beneath an eerie reputation.',
    background:
      'Former prodigy under Cantor-General Moros. When she discovered Moros testing lethal Hex Burn on living subjects, she burned his notes, took the Tribunal blame, and opened a free Seam night clinic.',
    motivation: 'Dismantle Moros stolen effigy relays and settle her score with her former mentor.',
    fear: 'Her needle resonance techniques being copied to harm unattuned civilians.',
    quote: 'Armor only stops things coming from outside. Hold still; the thread is already under your shield.',
  },
};
