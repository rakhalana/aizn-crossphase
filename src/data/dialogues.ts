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
  kaelen: 'Koordinat terkunci. Zero-Point Railgun, tembak!',
  sera: 'Terlalu lambat! Bekukan inersiamu di sini!',
  renji: 'Batas dilepas. Mulai ulang seluruh regu!',
  mira: 'Perisai bagus! Lihat aku menghancurkannya jadi debu!',
  noel: 'Tidak ada yang melewati meridian ini selama aku berdiri!',
  lyra: 'Biar pagar garam menanggung beban kita. Sanctuary!',
  dante: 'Realitas bernyanyi saat rumus bertemu tinta!',
  isolde: 'Atas Api Ketujuh, kembalilah menjadi bara!',
  malakor: 'Pasal Empat ditegakkan. Diamlah dalam pengadilan!',
  vespera: 'Benangnya sudah di bawah bajumu. Meledaklah!',
};

export const STAGE_DIALOGUES: Record<number, StageDialoguePack> = {
  1: {
    stageNumber: 1,
    synopsis:
      'Kaelen Vance menjaga gudang Axiom Yard bersama Pak Oren saat drone patroli kehilangan IFF akibat sabotase Pylon 3.',
    preBattle: [
      {
        speakerId: 'comms',
        speakerName: 'Pak Oren',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Cemas',
        text: 'Kaelen! Panel kunci gerbang timur mati total, lalu dua drone patroli berbalik mengunci gudang suku cadang!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Siaga',
        text: 'Masuk ke ruang kontrol dan kunci pintunya, Pak Oren. IFF mereka terhapus bersih dan rel listriknya berbau garam Rite.',
      },
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Radio',
        text: 'Kaelen, aku lihat arus Pylon 3 turun ke arah Dermaga Kanal Cinder. Tahan yard dulu, aku menyusul dari jalur atas!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Fokus',
        text: 'Diterima. Kunci target dengan Vector Lock dan patahkan pola serang mereka sebelum pagar luar jebol.',
      },
    ],
    postBattle: [
      {
        speakerId: 'comms',
        speakerName: 'Pak Oren',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Lega',
        text: 'Terima kasih, Kaelen. Lihat selongsong kabel di drone itu: segelnya bukan keluaran Direktorat, tapi ada serbuk garam merah di dalamnya.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Serius',
        text: 'Jejak dayanya mengalir turun ke Kanal Cinder. Aku temui Sera di jembatan sekarang.',
      },
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Radio',
        text: 'Cepat ke sini, Kaelen! Feri warga di dermaga sedang diserang dari dua sisi!',
      },
    ],
  },

  2: {
    stageNumber: 2,
    synopsis:
      'Kaelen dan Sera melindungi evakuasi warga di Jalur Dermaga Kanal Cinder bersama Ibu Maris dan Bram, lalu menghadapi Effigy Husk ber-Cangkang Celah.',
    preBattle: [
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Cepat',
        text: 'Pas waktunya, Kaelen! Ibu Maris sedang memutar perahu feri terakhir dari kedai Bram, tapi jalan dermaga ditutup unit Choir!',
      },
      {
        speakerId: 'comms',
        speakerName: 'Ibu Maris',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Bergegas',
        text: 'Beri kami lima giliran sampai semua penumpang naik feri! Anak-anak dari kedai Bram baru sampai tangga kayu!',
      },
      {
        speakerId: 'comms',
        speakerName: 'Bram',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Waspada',
        text: 'Hati-hati! Lampu dermaga mendadak bergetar dan waktu di sekitar pagar air melambat... Geser mulai keluar dari retakan!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Tenang',
        text: 'Tahan barisan selama lima giliran, Sera. Jangan habiskan semua SP sekaligus; pakai Guard bila Beban terlalu berat.',
      },
    ],
    postBattle: [
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Tegang',
        text: 'Feri Ibu Maris sudah lepas tambatan! Tapi makhluk Husk terakhir tadi... peluruku hampir memantul dari Cangkang Celah-nya.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Analitis',
        text: 'Daya Axiom murni tidak cukup menembus cangkang itu. Kita butuh pasangan Rite untuk memicu Crossphase. Pylon 3 ada di depan.',
      },
      {
        speakerId: 'comms',
        speakerName: 'Bram',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Berterima kasih',
        text: 'Hati-hati di plaza Pylon, anak muda. Klinik Suster Talia di pinggir Seam masih penuh warga!',
      },
    ],
  },

  3: {
    stageNumber: 3,
    synopsis:
      'Di Plaza Dampening Pylon 3, Kaelen dan Sera bekerja sama dengan Lyra dan Dante Marlowe sementara Suster Talia mengevakuasi warga klinik Seam.',
    preBattle: [
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Siaga',
        text: 'Berhenti di garis batas, penjaga Rite. Pylon 3 padam sembilan puluh detik lalu, dan abu garam kalian ada di seluruh sensor kami.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Marlowe',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Tenang',
        text: 'Tuduhan yang rapi, tapi ada pihak ketiga yang baru saja mencabut penstabil relik dari ruang bawah St. Jude dan membuangnya ke plaza ini.',
      },
      {
        speakerId: 'comms',
        speakerName: 'Suster Talia',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Mendesak',
        text: 'Lyra! Pasien klinik Seam belum selesai keluar, dan dua Effigy Husk ber-Cangkang Celah baru muncul di dekat menara Pylon!',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Tegas',
        text: 'Bawa warga ke balik pagar barat, Suster Talia! Penembak Axiom, pasang Vector Lock setelah Rite Sigil kami menyala agar Cangkang Celah mereka pecah!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Fokus',
        text: 'Sepakat. Gencatan darurat dimulai sekarang. Jangan lintasi garis bidikku.',
      },
    ],
    midBattleReactionBark: {
      speakerId: 'dante',
      speakerName: 'Dante Marlowe',
      speakerSide: 'right',
      factionTag: 'Rite',
      text: 'Kaelen, hantam target bertanda Rite Sigil dengan Skill Axiom! Picu Crossphase: Fracture untuk memecahkan Cangkang Celah!',
    },
    postBattle: [
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Tegas',
        text: 'Lyra! Sinode mengirimku menarikmu dari kekacauan Direktorat, tapi kau malah berdiri di samping penembak Axiom?',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Tenang',
        text: 'Penembak ini baru saja mematahkan Husk yang mengincar klinik kalian. Sedotan daya mengalir naik lewat Mag-Rail 9.',
      },
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Mantap',
        text: 'Jika pengkhianat mencemari garam Rite untuk sabotase, aku sendiri yang akan membakar mereka. Pimpin jalan.',
      },
    ],
  },

  4: {
    stageNumber: 4,
    synopsis:
      'Didampingi Isolde, regu campuran menyelamatkan Dr. Renji Takeda di Mag-Rail Conduit 09 dari pencegat cepat Choir.',
    preBattle: [
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Radio',
        text: 'Kaelen, Sera! Unit Choir menyedot daya Pylon 3 langsung turun melalui Jalur Rel 9!',
      },
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Siap',
        text: 'Bertahan, Dok! Waspadai Vector Enforcer: pukulannya memperlambat giliran kita jika bergerak duluan!',
      },
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Menyala',
        text: 'Biarkan mereka merapat. Crimson Cascade akan mengubah barisan mereka menjadi abu.',
      },
    ],
    postBattle: [
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Cermat',
        text: 'Tepat waktu. Mereka tidak memutus daya Pylon; mereka mengalirkannya langsung ke bawah Basilika St. Jude.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Marlowe',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Serius',
        text: 'Ke bawah Ruang Penyimpanan Garam? Artinya ada pejabat dalam Sinode sendiri yang menandatangani kunci gerbangnya.',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Mantap',
        text: 'Aku ikut turun. Regu kalian butuh telemetri medis dan pembersihan status di ruang bawah tanah.',
      },
    ],
  },

  5: {
    stageNumber: 5,
    synopsis:
      'Adjudicator Tinggi Malakor Veyne menghadang regu campuran di Salt-Rune Vault sampai menemukan bukti pengkhianatan Moros.',
    preBattle: [
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Keras',
        text: 'Mundur dari segel dalam, Lyra Ashford. Mencampur rumus Axiom dengan garam Rite melanggar Pasal Empat.',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Mendesak',
        text: 'Adjudicator Veyne, dengarkan! Inti Pylon yang dicuri disembunyikan di dalam ruangan ini!',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Menghakimi',
        text: 'Segel pintu masih memakai cap resmi Sinode. Tunduk pada Hening, atau diadili sebagai penyabot.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Fokus',
        text: 'Kita tidak punya waktu sementara retakan meluas. Simpan Stun, Seal, atau Stagger untuk mematahkan Channel miliknya!',
      },
    ],
    bossChannelBark: {
      speakerId: 'kaelen',
      speakerName: 'Kaelen Vance',
      speakerSide: 'left',
      factionTag: 'Axiom',
      text: 'Malakor sedang mengisi Grand Edict of Silence! Patahkan dengan Hard CC atau kuras Stagger Gauge sekarang!',
    },
    postBattle: [
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Terkejut',
        text: 'Kapasitor Divisi Nol dirangkai di dalam peti relik Sinode... dicap dengan segel Cantor-General Moros.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Marlowe',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Tersenyum tipis',
        text: 'Masih berniat menangkap kami memakai Pasal Empat, Adjudicator?',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Tegas',
        text: 'Pasal Empat ditangguhkan atas dakwaan Pengkhianatan Tinggi. Pimpin jalan. Pengadilan Besi berutang vonis pada mereka.',
      },
    ],
  },

  6: {
    stageNumber: 6,
    synopsis:
      'Mira Solis menjebol barikade Iron Spire untuk membantu regu menghancurkan Pylon Aegis-Construct milik Choir.',
    preBattle: [
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Santai',
        text: 'Permisi! Semoga orang Direktorat tidak keberatan aku membuka jalan pintas baru lewat dinding timur.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Waspada',
        text: 'Mira Solis? Divisi Dua masih punya surat penangkapan untukmu, dan konstruksi itu membawa perisai heksagonal berlapis.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Antusias',
        text: 'Simpan ceramahnya. Golem Choir itu mengunci jaringan kanal. Rontokkan perisainya dan hantam baja di baliknya!',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Siap',
        text: 'Caranya kasar, tetapi efektif. Aku lucuti pelindung mereka; hancurkan sisanya.',
      },
    ],
    postBattle: [
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Khawatir',
        text: 'Kabar buruk. Bukan hanya Pylon 3 yang disedot. Seluruh enam Pylon kota mengalir masuk ke Sektor Aizn-0.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Serius',
        text: 'Berarti pos Noel di Vector Plaza ada tepat di jalur ledak. Aku tahu jalan tembus lewat Galeri St. Ash. Bergerak!',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Cemas',
        text: 'Galeri karantina itu? Tunggu, seorang apoteker buangan masih tinggal di lorong dalam.',
      },
    ],
  },

  7: {
    stageNumber: 7,
    synopsis:
      'Di Cursed Gallery of St. Ash, Vespera Nyx bergabung membasmi jaringan boneka hidup Moros yang membawa Cangkang Celah dan Hex Burn.',
    preBattle: [
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Dingin',
        text: 'Menarik. Seorang Adjudicator Pengadilan Besi berjalan bersama penembak Axiom. Kota ini benar-benar hampir runtuh malam ini.',
      },
      {
        speakerId: 'malakor',
        speakerName: 'Adjudicator Malakor',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Tenang',
        text: 'Turunkan jarummu, Vespera. Kami tahu Moros menjebakmu dalam kasus Sel Ketujuh. Boneka miliknya menutup jalur Seam.',
      },
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Fokus',
        text: 'Kalau begitu jaga pembersih status kalian. Husk di lorong ini membawa Cangkang Celah dan Hex Burn yang menggerogoti armor.',
      },
      {
        speakerId: 'dante',
        speakerName: 'Dante Marlowe',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Siaga',
        text: 'Dimengerti. Bersihkan Hex Burn lebih awal, dan pecahkan Cangkang Celah dengan Crossphase sebelum Gelombang Kedua.',
      },
    ],
    postBattle: [
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Meneliti',
        text: 'Moros tidak merangkai jaringan ini sendirian. Separuh telemetri ini milik Prelate Divisi Nol, Cassian Vale.',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Muram',
        text: 'Cassian Vale... mantan direktur Proyek Crossphase. Dia ingin memaksa Konvergensi penuh atas seluruh kota.',
      },
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Mantap',
        text: 'Dia mencuri riset guruku dan meracuni anak-anak dermaga sebagai uji coba. Jarumku ikut menuju Aizn-0.',
      },
    ],
  },

  8: {
    stageNumber: 8,
    synopsis:
      'Kapten Noel Axis menolak perintah mundur demi melindungi kereta evakuasi warga di Vector Plaza melawan Siege Colossus.',
    preBattle: [
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Menyeringai',
        text: 'Masih menancap seperti patung, Noel? Kudengar Divisi Dua memerintahkan mundur ke utara!',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Kokoh',
        text: 'Kereta Tujuh masih membawa empat ratus warga kanal. Aku mematikan saluran radio tiga menit lalu.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Semangat',
        text: 'Butuh dua tahun bagimu untuk melanggar perintah bodoh, Noel. Serahkan perisai Siege Colossus itu padaku!',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Teguh',
        text: 'Selamat datang kembali di garis depan, Mira. Hancurkan perisai luarnya sebelum ia melepaskan Orbital Rail Sweep.',
      },
    ],
    bossChannelBark: {
      speakerId: 'mira',
      speakerName: 'Mira Solis',
      speakerSide: 'left',
      factionTag: 'Axiom',
      text: 'Colossus baru saja mengangkat Channel Barrier! Rontokkan perisainya sampai nol sekarang untuk membuatnya Stagger!',
    },
    postBattle: [
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Lega',
        text: 'Kereta Evakuasi Tujuh sudah keluar dari zona bahaya. Seluruh empat ratus warga selamat.',
      },
      {
        speakerId: 'mira',
        speakerName: 'Mira Solis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Lembut',
        text: 'Renji memberitahuku kau menanggung sidang militerku dua tahun lalu supaya pemburu berhenti mengejarku. Dasar keras kepala.',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Mantap',
        text: 'Kau benar soal gardu itu, Mira. Gerbang Sektor Aizn-0 kubuka. Perisaiku berdiri bersama regu kalian.',
      },
    ],
  },

  9: {
    stageNumber: 9,
    synopsis:
      'Di Twin Theorem Collider Bridge, regu 10 operator mengalahkan elit lintas-disiplin Cassian Vale dan merebut Catatan Vance.',
    preBattle: [
      {
        speakerId: 'elite_choir_executioner',
        speakerName: 'Cassian Vale (Proyeksi)',
        speakerSide: 'right',
        factionTag: 'Choir',
        mood: 'Dingin',
        text: 'Lihat jembatan ini, Kaelen Vance. Ayahmu gugur di sini karena mencoba menambal luka yang tidak bisa dijahit dengan perban.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Geram',
        text: 'Ayahku memutus berkas Tahun Nol agar New Meridian tetap bernapas. Kau menyembunyikan catatan peredamnya demi sektemu.',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Waspada',
        text: 'Hati-hati dengan pasangan elit Gelombang Kedua! Cantor mereka memasang Rite Sigil agar Executioner memicu Crossphase: Fracture ke kita!',
      },
      {
        speakerId: 'sera',
        speakerName: 'Sera Kuroda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Siap',
        text: 'Memakai hitungan Crossphase kita sendiri? Baik! Bersihkan tanda di tim kita dan jatuhkan Executioner duluan!',
      },
    ],
    postBattle: [
      {
        speakerId: 'dante',
        speakerName: 'Dante Marlowe',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Tersenyum',
        text: 'Kita mendapatkannya! Konstanta Peredam Vance yang utuh. Saat dipasangkan dengan rasio astrolabe St. Jude, persamaannya benar-benar seimbang!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Tenang',
        text: 'Ayah meninggalkan separuh jawaban untuk kita. Mari kita bawa ke Crossphase Zero dan hentikan Vale malam ini.',
      },
      {
        speakerId: 'isolde',
        speakerName: 'Isolde Cinder',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Mantap',
        text: 'Sepuluh disiplin di bawah satu barisan. Baik Direktorat maupun Sinode tidak akan melupakan malam ini.',
      },
    ],
  },

  10: {
    stageNumber: 10,
    synopsis:
      'Di inti Crossphase Zero, regu menumbangkan Archon of the Severed Meridian dan menstabilkan enam Pylon New Meridian.',
    preBattle: [
      {
        speakerId: 'boss_archon_meridian',
        speakerName: 'Cassian Vale (Inti Archon)',
        speakerSide: 'right',
        factionTag: 'Choir',
        mood: 'Resonansi Puncak',
        text: 'Dua puluh dua tahun menambal bendungan bocor dengan generasi yang kelelahan, Renji! Konvergensi menutup retakan selamanya!',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Tenang',
        text: 'Kau menghapus sembilan puluh tujuh persen warga New Meridian hanya demi merapikan persamaan yang patah, Cassian.',
      },
      {
        speakerId: 'vespera',
        speakerName: 'Vespera Nyx',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Tajam',
        text: 'Dan menjahit korban hidup ke relai garam Moros. Hancurkan kedua Relay di sisi kiri-kanan untuk melucuti lapisannya!',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'left',
        factionTag: 'Rite',
        mood: 'Siaga',
        text: 'Saat ia berpindah Babak Boss dan mengisi Total Convergence, picu Crossphase atau Hard CC untuk memecahkan intinya!',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Siap Tembak',
        text: 'Koordinat Meridian Nol terkunci. Mari kita selesaikan hitungan ayahku!',
      },
    ],
    bossPhase2Bark: {
      speakerId: 'lyra',
      speakerName: 'Lyra Ashford',
      speakerSide: 'left',
      factionTag: 'Rite',
      text: 'Archon masuk Babak Boss 2 ke Domain Flux! Picu Crossphase atau Hard CC saat ia mengisi Total Convergence!',
    },
    bossChannelBark: {
      speakerId: 'dante',
      speakerName: 'Dante Marlowe',
      speakerSide: 'right',
      factionTag: 'Rite',
      text: 'Total Convergence sedang mengisi! Picu Crossphase: Fracture, Crossphase: Collapse, atau Hard CC sekarang juga!',
    },
    postBattle: [
      {
        speakerId: 'dante',
        speakerName: 'Dante Marlowe',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Lega',
        text: 'Harmonik penstabil Kepler-Ashford terkunci. Retakan berhenti meluas... Axiom dan Rite benar-benar seimbang.',
      },
      {
        speakerId: 'noel',
        speakerName: 'Noel Axis',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Lega',
        text: 'Keenam Pylon kota kembali menyala normal. Kereta evakuasi dan feri Kanal Cinder mulai membawa warga pulang ke Seam.',
      },
      {
        speakerId: 'lyra',
        speakerName: 'Lyra Ashford',
        speakerSide: 'right',
        factionTag: 'Rite',
        mood: 'Tersenyum',
        text: 'Piagam Regu Jangkar Silang baru saja disahkan. Sepuluh operator, tanpa tembok antar-distrik.',
      },
      {
        speakerId: 'renji',
        speakerName: 'Dr. Renji Takeda',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Waspada',
        text: 'Tunggu... sensor dasar laut baru saja menangkap denyut Pylon ketujuh yang tidak terdaftar di bawah pelabuhan terendam.',
      },
      {
        speakerId: 'kaelen',
        speakerName: 'Kaelen Vance',
        speakerSide: 'left',
        factionTag: 'Axiom',
        mood: 'Yakin',
        text: 'Biarkan ia berdenyut. Regu kita siap menghadapi apa pun yang melintas di meridian berikutnya.',
      },
    ],
  },
};
