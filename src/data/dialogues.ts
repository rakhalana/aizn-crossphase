export interface DialogueLine {
  speakerId: string;
  speakerName: string;
  speakerSide: 'left' | 'right';
  factionTag: 'Axiom' | 'Rite' | 'Choir';
  mood?: string;
  text: string;
}

export interface StageDialoguePack {
  stageNumber: number;
  synopsis: string;
  preBattle: DialogueLine[];
  midBattleReactionBark?: DialogueLine;
  bossChannelBark?: DialogueLine;
  bossPhase2Bark?: DialogueLine;
  postBattle: DialogueLine[];
}

export const ULTIMATE_BARKS: Record<string, string> = {
  kaelen: 'Coordinates locked. Zero-Point Railgun, fire!',
  sera: 'Too slow! Freezing your inertia right here!',
  renji: 'Limiter override confirmed. Rebooting full squad!',
  mira: 'Nice shield! Watch me shatter it to dust!',
  noel: 'Nothing crosses this meridian while I stand!',
  lyra: 'Let the salt ward carry our weight. Sanctuary!',
  dante: 'Reality sings when equations meet ink!',
  isolde: 'By the Seventh Pyre, return to cinders!',
  malakor: 'Article Four invoked. Be bound in silence!',
  vespera: 'The thread is already under your armor. Detonate!',
};

export const STAGE_DIALOGUES: Record<number, StageDialoguePack> = {
  1: {
    stageNumber: 1,
    synopsis:
      'Kaelen, Sera, Lyra, and Dante form an emergency truce at Axiom Yard against hijacked drones before Isolde arrives.',
    preBattle: [
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Carbine Raised',
        text: 'Halt at the grid line, Rite Wardens. Pylon Three went dark ninety seconds ago, and your salt ash covers my sensors.',
      },
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Visor Active',
        text: 'Say the word, Kaelen. I can disarm both of them before the tall guy finishes smiling.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Vesper',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Astrolabe Spinning',
        text: 'Tempting, little comet, except someone just ripped three reliquary stabilizers straight out of St. Jude basement.',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Staff Chiming',
        text: 'Look behind your own fence, Calculator! Those patrol hounds are bleeding crimson salt!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Chambering Slug',
        text: 'IFF stripped clean. Fine. Hold your barrier up, Warden. Do not cross my firing vector.',
      },
    ],
    midBattleReactionBark: {
      speakerId: 'dante',
      speakerName: 'Dante Vesper',
      speakerSide: 'right',
      factionTag: 'Rite',
      text: 'Calculator, fire an Axiom Skill straight through that red Rite Sigil! Watch Phase Fracture detonate!',
    },
    postBattle: [
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Ember Blades Raised',
        text: 'Lyra! The Synod sent me to pull you clear of Directorate treachery, yet I find you shielding a gunner?',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Carbine Lowered',
        text: 'That gunner just shot a rigged hound off your flank, Cantor. The power drain climbs Mag-Rail Nine.',
      },
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Resolute',
        text: 'Hmph. If traitors defiled Rite salt for sabotage, I will burn them myself. Lead the way.',
      },
    ],
  },

  2: {
    stageNumber: 2,
    synopsis:
      'Joined by Isolde, the squad rescues Dr. Renji Takeda on Mag-Rail Conduit 09 from Choir speed interceptors.',
    preBattle: [
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Comms Static',
        text: 'Kaelen, Sera! Choir interceptors are siphoning Pylon Three power straight down Conduit Nine!',
      },
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Sprint Stance',
        text: 'Hang tight, Doc! Watch their Vector Enforcer: it slows our turn order if it swings first!',
      },
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Pyre Ignited',
        text: 'Then keep them grouped together. My Crimson Cascade will turn their formation into ash.',
      },
    ],
    postBattle: [
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Adjusting Glasses',
        text: 'Good timing. They are not cutting Pylon power; they are routing it straight beneath St. Jude Basilica.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Vesper',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Sobered',
        text: 'Beneath the Salt-Rune Vault? That means someone inside our own Synod signed the reliquary gate pass.',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Determined',
        text: 'I am coming with you. Your squad will need medical telemetry and cleanse support down there.',
      },
    ],
  },

  3: {
    stageNumber: 3,
    synopsis:
      'High Adjudicator Malakor confronts the mixed squad in the Salt-Rune Vault until discovering Moros treason.',
    preBattle: [
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Halberd Planted',
        text: 'Step back from the inner seal, Warden Ashford. Mixing Axiom equations with Rite salt violates Article Four.',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Urgent',
        text: 'Adjudicator Veyne, listen! The stolen Pylon core is hidden inside this very vault!',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Seal Igniting',
        text: 'The lock bears unbroken Synod signets. Submit to Silence, or be judged as saboteurs.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Focused',
        text: 'We have no time for a tribunal while the Fault spreads. Save a Stun or Seal to break his Channel!',
      },
    ],
    bossChannelBark: {
      speakerId: 'kaelen',
      speakerName: 'Kaelen Vance',
      speakerSide: 'left',
      factionTag: 'Axiom',
      text: 'Malakor is charging Grand Edict of Silence! Cut his turn with Sera Stun or Hard CC now!',
    },
    postBattle: [
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Inspecting Chest',
        text: 'Division Zero capacitors wired inside a sealed Synod reliquary... stamped with Cantor-General Moros signets.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Vesper',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Dry Smile',
        text: 'Still keen on arresting us under Article Four, Adjudicator?',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Halberd Raised',
        text: 'Article Four is suspended under High Treason. Lead on, Calculator. The Iron Tribunal owes these traitors a verdict.',
      },
    ],
  },

  4: {
    stageNumber: 4,
    synopsis:
      'Freelancer Mira Solis breaches the Iron Spire barricade to help the squad shatter Choir Pylon Aegis-Constructs.',
    preBattle: [
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Gauntlets Venting',
        text: 'Knock, knock! Hope you Directorate suits did not mind me punching a fresh shortcut through the east wall.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Surprised',
        text: 'Mira Solis? Division Two still has an open warrant on you, and those constructs are holding hexagonal lattice shields.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Grinning',
        text: 'Save the lecture. Those Choir golems locked down the canal grid. Strip or shred their shields and smash through!',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Ready',
        text: 'Her tactics are crude, yet effective. I will strip their barriers; break the steel behind them.',
      },
    ],
    postBattle: [
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Scanning Console',
        text: 'Bad news. They did not just tap Pylon Three. All six city Pylons are draining inward toward Sector Aizn-0.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Serious',
        text: 'Then Noel garrison at Vector Plaza is dead in their path. I know a shortcut through St. Ash Gallery. Move!',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Concerned',
        text: 'The quarantined Cursed Gallery? Wait, an exiled apothecary still lives inside those halls.',
      },
    ],
  },

  5: {
    stageNumber: 5,
    synopsis:
      'Inside the Cursed Gallery of St. Ash, Vespera Nyx allies with the squad to purge Moros living-effigy conduits.',
    preBattle: [
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Needles Orbiting',
        text: 'Well. An Iron Tribunal Adjudicator walking beside Axiom gunners. Truly, the city must be ending tonight.',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Measured',
        text: 'Stand down, Vespera. We know Moros framed you for the Seventh Cell purge. His effigies are blocking the Seam.',
      },
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Cold Focus',
        text: 'Then keep your cleansers awake. Those husks carry Reflect plates and Hex Burn that eats straight through armor.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Vesper',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Alert',
        text: 'Understood. Cleanse the burn early, and shatter that Grand Effigy Weaver before Wave Two spirals.',
      },
    ],
    postBattle: [
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Examining Core',
        text: 'Moros did not build these relay weaves alone. Half this telemetry belongs to Division Zero Prelate Cassian Vale.',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Grim',
        text: 'Cassian Vale... my former director from Project Crossphase. He wants to force a full city-wide Convergence.',
      },
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Resolute',
        text: 'He stole my mentors research and poisoned dock children to test it. My needles go with you to Aizn-0.',
      },
    ],
  },

  6: {
    stageNumber: 6,
    synopsis:
      'Captain Noel Axis defies a corrupt retreat order at Vector Plaza as Mira and the squad shatter the Siege Colossus.',
    preBattle: [
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Grinning',
        text: 'Still planting your boots like a statue, Tin Man? Thought Division Two ordered a retreat north!',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Prism Active',
        text: 'Train Seven still carries four hundred canal residents. I deactivated my comm-link three minutes ago.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Cracking Knuckles',
        text: 'Hah! Took you two years to break a stupid order, Noel. Leave that Siege Colossus barrier to me!',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Steadfast',
        text: 'Welcome back to the vanguard, Mira. Shatter its outer shield before it fires its Orbital Rail Sweep.',
      },
    ],
    bossChannelBark: {
      speakerId: 'mira',
      speakerName: 'Mira Solis',
      speakerSide: 'left',
      factionTag: 'Axiom',
      text: 'The Colossus just raised its Channel Barrier! Shred that shield to zero right now to stagger it!',
    },
    postBattle: [
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Lowering Prism',
        text: 'Evacuation Train Seven has cleared the blast corridor. All four hundred residents are safe.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Softened',
        text: 'Renji told me you ate my court-martial two years ago so hunters would leave me alone. You stubborn idiot.',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Firm',
        text: 'You were right about that substation, Mira. Opening Sector Aizn-0 blast gate. My shield stands with your squad.',
      },
    ],
  },

  7: {
    stageNumber: 7,
    synopsis:
      'On the Twin Theorem Collider Bridge, the full 10-unit taskforce defeats Cassian Vale Dual-Discipline Elites and recovers the Vance Log.',
    preBattle: [
      {
        speakerId: 'elite_choir_executioner',
        speakerName: 'Cassian Vale (Projection)',
        speakerSide: 'right',
        factionTag: 'Choir',
        mood: 'Cold Transmission',
        text: 'Look around this bridge, Kaelen Vance. Your father died here trying to cap a wound humanity cannot stitch with bandages.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Jaw Clenched',
        text: 'My father cut the Year Zero beam so New Meridian could breathe. You hid his dampening log to build your cult.',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Warning',
        text: 'Watch their Wave Two command pair! Their Cantor brands Rite Sigils so the Executioner can trigger Phase Fracture against us!',
      },
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Charged',
        text: 'Using our own Cross-Phase math against us? Fine! Cleanse the marks and rush their Executioner first!',
      },
    ],
    postBattle: [
      {
        speakerId: 'dante',
        speakerName: 'Dante Vesper',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Holding Data-Slate',
        text: 'We have it! The unredacted Vance Dampening Constant. Paired with St. Jude astrolabe ratios, the equation actually balances!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Quiet Resolve',
        text: 'You left us the missing half, Dad. Let us take it into Crossphase Zero and shut Vale down for good.',
      },
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Flames Steady',
        text: 'Ten disciplines under one banner. Neither Directorate nor Synod will ever forget tonight.',
      },
    ],
  },

  8: {
    stageNumber: 8,
    synopsis:
      'Inside Crossphase Zero, the full taskforce shatters the Archon of the Severed Meridian and stabilizes New Meridian.',
    preBattle: [
      {
        speakerId: 'boss_archon_meridian',
        speakerName: 'Cassian Vale (Archon Core)',
        speakerSide: 'right',
        factionTag: 'Choir',
        mood: 'Resonance Peak',
        text: 'Twenty-two years of patching a leaking dam with burnt-out children, Renji! Convergence ends the Fault forever!',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Steel Calm',
        text: 'You are deleting ninety-seven percent of New Meridian to balance a broken equation, Cassian.',
      },
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Needles Fanned',
        text: 'And stitching stolen souls into Moros salt relays. Destroy both flanking Relays to crack its armor!',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Staff Raised',
        text: 'When it shifts and channels Total Convergence, detonate a Cross-Phase Reaction or Hard CC to shatter its core!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Railgun Charged',
        text: 'Zero-Meridian coordinates locked. Let us finish my father math!',
      },
    ],
    bossPhase2Bark: {
      speakerId: 'lyra',
      speakerName: 'Lyra Ashford',
      speakerSide: 'left',
      factionTag: 'Rite',
      text: 'The Archon shifted to Phase Domain! Trigger a Cross-Phase Reaction or Hard CC when it channels Total Convergence!',
    },
    bossChannelBark: {
      speakerId: 'dante',
      speakerName: 'Dante Vesper',
      speakerSide: 'right',
      factionTag: 'Rite',
      text: 'Total Convergence is charging! Detonate Phase Fracture, Resonant Collapse, or Hard CC right now to break it!',
    },
    postBattle: [
      {
        speakerId: 'dante',
        speakerName: 'Dante Vesper',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Exhaling',
        text: 'Kepler-Ashford stabilization harmonic locked. The Fault is holding steady... Axiom and Rite truly harmonized.',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Relieved',
        text: 'All six city Pylons are back online. Civilian evacuation trains are returning to the Seam stations.',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Smiling',
        text: 'The Meridian Civic Accord just ratified our Crossphase Taskforce Charter. Ten operators, zero walls between districts.',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Checking Telemetry',
        text: 'Wait... deep-fault sensors just pinged a seventh unregistered pylon pulsing beneath the flooded outer harbor.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Confident',
        text: 'Then let them pulse. Our squad is ready for whatever crosses the next meridian.',
      },
    ],
  },
};
