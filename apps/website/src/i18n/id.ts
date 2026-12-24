/**
 * Indonesian (default language). `en.ts` must have exactly the same shape.
 * Voice and what may be claimed: docs/company/identity.md
 */
export const id = {
  meta: {
    home: {
      title: 'RYDESON Growth Agency — Solusi teknologi untuk pertumbuhan bisnis',
      description:
        'RYDESON membantu bisnis merapikan operasional, memperkuat kehadiran digital, dan mengambil keputusan berbasis data melalui pengembangan perangkat lunak, solusi data, otomasi, dan konsultasi TI.',
    },
    about: {
      title: 'Tentang Kami — RYDESON',
      description:
        'Filosofi, pendekatan, visi, dan misi RYDESON Growth Agency dalam membantu bisnis bertumbuh melalui teknologi.',
    },
    services: {
      title: 'Layanan — RYDESON',
      description:
        'Pengembangan digital, solusi data, otomasi & AI, dan konsultasi TI: masalah bisnis yang kami tangani dan hasil yang dituju.',
    },
    projects: {
      title: 'Katalog Aplikasi — RYDESON',
      description:
        'Katalog aplikasi yang dikembangkan RYDESON, lengkap dengan kategori, teknologi, dan status pengembangannya.',
    },
    contact: {
      title: 'Kontak — RYDESON',
      description:
        'Ceritakan kebutuhan bisnis Anda kepada RYDESON. Kirim pertanyaan melalui formulir, atau hubungi kami lewat email atau Instagram.',
    },
    contactSent: {
      title: 'Pesan terkirim — RYDESON',
      description: 'Pesan Anda sudah kami terima.',
    },
    notFound: {
      title: 'Halaman tidak ditemukan — RYDESON',
      description: 'Halaman yang Anda cari tidak tersedia.',
    },
  },

  nav: {
    primaryLabel: 'Navigasi utama',
    footerLabel: 'Navigasi footer',
    home: 'Beranda',
    about: 'Tentang',
    services: 'Layanan',
    projects: 'Proyek',
    contact: 'Kontak',
    cta: 'Diskusikan kebutuhan',
    openMenu: 'Buka menu',
    closeMenu: 'Tutup menu',
    skip: 'Lewati ke konten utama',
    switchTo: 'English',
  },

  common: {
    viewDetails: 'Lihat detail',
    liveDemo: 'Demo langsung',
    demoUnavailable: 'Demo belum tersedia',
    allServices: 'Semua layanan',
    allProjects: 'Lihat seluruh katalog',
    discuss: 'Diskusikan kebutuhan Anda',
    opensInNewTab: 'terbuka di tab baru',
  },

  /*
   * The home page follows the "Etalase" direction (docs/design-system/principles.md). Its first
   * screen says what the agency builds, for whom, and how working together goes; the miniature
   * cashier comes further down, as the part of the page you can try.
   */
  home: {
    heroTitle: 'Sistem yang mengikuti cara Anda berbisnis.',
    heroLead:
      'RYDESON Growth Agency membangun website, aplikasi, sistem data, dan otomasi untuk pemilik dan pengelola bisnis, termasuk UMKM di Indonesia.',
    workTitle: 'Hasil kerja kami',
    workNote: 'Layar dari aplikasi kami sendiri. Seluruh datanya fiktif.',
    stepsTitle: 'Cara kami bekerja dengan Anda',
    // One short line per step of `approach` below, in the same order. The titles come from there.
    steps: [
      'Anda menceritakan cara bisnis berjalan hari ini dan hambatannya.',
      'Kami menyusun rencana dan rancangan layar. Anda meninjaunya sebelum kami membangun.',
      'Kami membangun dalam bagian kecil yang bisa Anda coba dan koreksi sejak awal.',
      'Anda menerima sistem beserta dokumentasi, panduan, dan rencana pemeliharaan.',
    ],

    tryTitle: 'Coba dulu. Baru kita bicara.',
    tryLead:
      'Setiap aplikasi ditampilkan dengan status pengembangan yang sebenarnya. Anda bisa memakai kasir kecil di halaman ini, atau membuka demo lengkap Takar POS.',
    tryDemo: 'Buka demo lengkapnya',
    tryFine:
      'Kasir di halaman ini potongan ringkas dari Takar POS, dengan data simulasi untuk toko fiktif "Kopi Sudut Pagi".',

    kasir: {
      frameLabel: 'Miniatur layar kasir Takar POS',
      appName: 'Takar POS',
      simulated: 'Data simulasi',
      tip: 'Ketuk produk untuk menambah ke pesanan.',
      staticNote:
        'Panel ini tampilan statis dari layar kasir Takar POS. Buka demonya untuk mencobanya sendiri.',
      add: (name: string) => `Tambah ${name} ke pesanan`,
      orderLabel: 'Pesanan',
      items: (n: number) => `${n} barang`,
      emptyOrder: 'Belum ada barang. Ketuk salah satu produk.',
      line: (quantity: number, name: string) => `${quantity} × ${name}`,
      total: 'Total',
      pay: 'Bayar',
      clear: 'Kosongkan',
      saved: 'Penjualan tersimpan',
      newOrder: 'Pesanan baru',
    },

    servicesTitle: 'Empat hal yang kami kerjakan untuk bisnis Anda.',
    bento: {
      chartCaption:
        'Penjualan bersih satu minggu, data simulasi Takar POS. Hari terakhir masih berjalan.',
      chartAlt: (figures: string) =>
        `Grafik batang penjualan bersih satu minggu dari data simulasi Takar POS: ${figures}. Hari terakhir masih berjalan, sehingga batangnya digambar belum penuh.`,
      flowSteps: [
        'Stok sebuah produk turun di bawah batas',
        'Sistem menyusun daftar yang perlu dipesan',
        'Pemilik menerima ringkasannya, tanpa mengecek satu per satu',
      ],
      flowCaption: 'Contoh alur otomasi.',
      questions: [
        'Bangun sendiri, atau pakai yang sudah ada?',
        'Sistem mana yang harus saling terhubung?',
        'Apa yang dikerjakan lebih dulu?',
      ],
    },

    approach: [
      {
        title: 'Pahami',
        body: 'Kami mulai dari bisnis Anda: proses yang berjalan, hambatannya, dan hasil yang ingin dicapai. Teknologi dipilih setelah masalahnya jelas.',
      },
      {
        title: 'Rancang',
        body: 'Kebutuhan dituangkan menjadi spesifikasi, arsitektur, dan rancangan antarmuka yang Anda tinjau sebelum pengembangan dimulai.',
      },
      {
        title: 'Bangun',
        body: 'Sistem dikembangkan bertahap dalam bagian kecil yang bisa dicoba, diuji, dan dikoreksi sejak awal.',
      },
      {
        title: 'Serahkan & rawat',
        body: 'Hasil diserahkan bersama dokumentasi, panduan penggunaan, dan rencana pemeliharaan agar tetap bisa diandalkan.',
      },
    ],

    plannedTitle: 'Dalam rencana',

    talkTitle: 'Ceritakan kebutuhan Anda.',
    talkBody:
      'Jelaskan kondisi bisnis Anda saat ini dan apa yang ingin dicapai. Tidak perlu istilah teknis. Menerjemahkannya menjadi solusi adalah tugas kami.',

    ctaTitle: 'Ada kebutuhan yang ingin Anda diskusikan?',
    ctaBody:
      'Ceritakan kondisi bisnis Anda saat ini dan hasil yang Anda harapkan. Kami akan membantu memetakan solusi yang masuk akal.',
  },

  about: {
    title: 'Membangun pertumbuhan, menciptakan kepercayaan.',
    lead: 'RYDESON Growth Agency adalah agensi solusi digital dan teknologi. Kami memadukan teknologi, rekayasa, dan pemahaman bisnis untuk membangun solusi praktis yang memberi nilai terukur.',

    philosophyLabel: 'Filosofi',
    philosophyTitle: 'Teknologi adalah alat. Pertumbuhan bisnis adalah tujuannya.',
    philosophy: [
      'Banyak proyek teknologi gagal bukan karena kodenya buruk, tetapi karena masalah yang dipecahkan tidak pernah dirumuskan dengan jelas. Karena itu kami selalu memulai dari bisnisnya: apa yang ingin dicapai, apa yang menghambat, dan bagaimana keberhasilan akan terlihat.',
      'Kami memilih solusi yang praktis dan bisa dirawat. Sistem yang sederhana dan dipakai setiap hari lebih bernilai daripada sistem canggih yang ditinggalkan penggunanya.',
      'Kepercayaan dibangun lewat keterbukaan. Kami menyampaikan apa yang bisa dan tidak bisa dikerjakan, menunjukkan progres apa adanya, dan tidak menjanjikan hasil yang tidak dapat kami pertanggungjawabkan.',
    ],

    visionLabel: 'Visi',
    vision:
      'Menjadi mitra teknologi yang dipercaya bisnis untuk bertumbuh — dikenal karena solusi yang benar-benar dipakai dan memberi hasil.',
    missionLabel: 'Misi',
    mission: [
      'Membantu bisnis memperbaiki operasional melalui perangkat lunak yang tepat guna.',
      'Mengubah data menjadi dasar pengambilan keputusan yang mudah dipahami.',
      'Mengurangi pekerjaan berulang melalui otomasi dan integrasi sistem.',
      'Memberi arahan teknologi yang jujur dan sesuai dengan kondisi bisnis klien.',
    ],

    principlesLabel: 'Prinsip kerja',
    principlesTitle: 'Hal-hal yang kami pegang di setiap pekerjaan.',
    principles: [
      {
        title: 'Masalah lebih dulu',
        body: 'Kami tidak menawarkan teknologi sebelum memahami persoalannya. Rekomendasi kami bisa saja lebih sederhana dari yang Anda bayangkan.',
      },
      {
        title: 'Terukur',
        body: 'Setiap solusi dirancang dengan ukuran keberhasilan yang disepakati, sehingga hasilnya bisa dinilai, bukan sekadar dirasakan.',
      },
      {
        title: 'Rapi dan bisa dirawat',
        body: 'Kode yang terstruktur, dokumentasi yang lengkap, dan arsitektur yang wajar membuat sistem tetap bisa dikembangkan bertahun-tahun kemudian.',
      },
      {
        title: 'Aman sejak awal',
        body: 'Keamanan dan perlindungan data dirancang dari awal, bukan ditambahkan setelah sistem selesai.',
      },
      {
        title: 'Terbuka',
        body: 'Progres, risiko, dan keterbatasan disampaikan apa adanya. Anda selalu tahu posisi pekerjaan saat ini.',
      },
    ],

    logoLabel: 'Identitas',
    logoTitle: 'Makna di balik logo.',
    logoBody:
      'Logo RYDESON berbentuk huruf R dari pita yang terlipat. Setiap unsurnya mewakili cara kami bekerja.',
    logoMeanings: [
      { term: 'Inisial R', meaning: 'Identitas RYDESON.' },
      { term: 'Lipatan', meaning: 'Fleksibel dan adaptif terhadap kebutuhan tiap bisnis.' },
      { term: 'Presisi', meaning: 'Perhatian pada detail dan kualitas.' },
      { term: 'Warna mengilap', meaning: 'Modern dan memberi kesan kuat.' },
    ],

    statusLabel: 'Posisi kami saat ini',
    statusTitle: 'Portofolio yang dibangun secara terbuka.',
    statusBody:
      'RYDESON sedang membangun portofolio aplikasinya. Alih-alih menampilkan klaim, kami menampilkan pekerjaan: setiap aplikasi di katalog diberi label jenis proyek dan status pengembangan yang sebenarnya, dan tautan demo hanya muncul setelah aplikasinya benar-benar bisa dicoba.',
  },

  services: {
    title: 'Solusi teknologi yang berangkat dari masalah bisnis.',
    lead: 'Empat bidang layanan yang saling melengkapi. Anda bisa memulai dari satu kebutuhan, lalu berkembang sesuai pertumbuhan bisnis.',
    indexLabel: 'Daftar layanan',
    problemsLabel: 'Masalah yang kami tangani',
    offeringsLabel: 'Yang kami kerjakan',
    outcomesLabel: 'Hasil yang dituju',
    processLabel: 'Cara kerja',
    processTitle: 'Proses yang sama untuk setiap layanan.',
    ctaTitle: 'Belum yakin layanan mana yang Anda butuhkan?',
    ctaBody:
      'Tidak masalah. Ceritakan kondisinya, dan kami akan membantu menentukan langkah pertama yang paling masuk akal.',
  },

  projects: {
    title: 'Aplikasi yang dikembangkan RYDESON.',
    lead: 'Setiap entri mencantumkan kategori, jenis proyek, teknologi, dan status pengembangannya. Tautan demo hanya ditampilkan untuk aplikasi yang sudah dapat dicoba.',
    stageLead: (n: number) =>
      `${n} aplikasi, satu panggung. Geser untuk melihat semuanya, termasuk yang masih dalam rencana.`,
    stageLabel: 'Sorotan aplikasi',
    previous: 'Aplikasi sebelumnya',
    next: 'Aplikasi berikutnya',
    show: (name: string) => `Tampilkan ${name}`,
    position: (current: number, total: number) => `${current} dari ${total}`,
    notBuilt: 'Belum dibangun. Tangkapan layar ditambahkan setelah aplikasinya ada.',
    listTitle: 'Semua aplikasi dalam satu daftar',
    listApp: 'Aplikasi',
    listDemo: 'Demo',
    filterLabel: 'Saring berdasarkan kategori',
    all: 'Semua',
    count: (n: number) => `${n} aplikasi`,
    empty: 'Belum ada aplikasi dalam kategori ini.',
    listLabel: 'Daftar aplikasi',
    legendTitle: 'Cara membaca katalog',
    legendType: 'Jenis proyek',
    legendTypeItems: [
      { term: 'Konsep', meaning: 'Aplikasi demonstrasi dengan data simulasi.' },
      { term: 'Produk Internal', meaning: 'Dibangun dan dipakai oleh RYDESON sendiri.' },
      { term: 'Proyek Klien', meaning: 'Dikerjakan untuk klien dan ditampilkan atas izin mereka.' },
    ],
    legendStatus: 'Status',
    legendStatusItems: [
      { term: 'Direncanakan', meaning: 'Sudah masuk rencana, belum mulai dibangun.' },
      { term: 'Dalam Pengembangan', meaning: 'Sedang dibangun, belum ada demo publik.' },
      { term: 'Demo Tersedia', meaning: 'Demo sudah di-deploy dan diverifikasi.' },
      { term: 'Aktif', meaning: 'Digunakan secara nyata.' },
    ],

    detail: {
      back: 'Kembali ke katalog',
      overview: 'Ringkasan',
      category: 'Kategori',
      type: 'Jenis proyek',
      status: 'Status',
      stack: 'Teknologi',
      stackPlanned: 'Teknologi (rencana)',
      updated: 'Diperbarui',
      about: 'Tentang aplikasi',
      problems: 'Masalah bisnis yang dipecahkan',
      features: 'Fitur utama',
      screenshots: 'Tangkapan layar',
      noScreenshots:
        'Tangkapan layar akan ditambahkan setelah aplikasi dibangun. Kami tidak menampilkan gambar rekaan.',
      demoNotice: 'Catatan demo',
      demoVerified: (date: string) => `Demo terakhir diverifikasi pada ${date}.`,
      demoPending: 'Tautan demo akan ditampilkan setelah aplikasi di-deploy dan diverifikasi.',
      ctaTitle: 'Butuh aplikasi serupa untuk bisnis Anda?',
      ctaBody: 'Kami bisa menyesuaikan pendekatan yang sama dengan proses dan kebutuhan Anda.',
    },
  },

  contact: {
    title: 'Ceritakan kebutuhan Anda.',
    lead: 'Jelaskan kondisi bisnis Anda saat ini dan apa yang ingin dicapai. Tidak perlu istilah teknis — kami yang akan menerjemahkannya menjadi solusi.',
    channelsTitle: 'Saluran lain',
    instagram: 'Instagram',
    email: 'Email',
    whatsapp: 'WhatsApp',
    address: 'Alamat',
    whatHappensTitle: 'Setelah Anda mengirim pesan',
    whatHappens: [
      'Kami membaca kebutuhan Anda dan menyiapkan pertanyaan lanjutan bila diperlukan.',
      'Kami menghubungi Anda melalui email yang Anda cantumkan untuk menjadwalkan diskusi.',
      'Setelah diskusi, Anda menerima usulan ruang lingkup dan langkah berikutnya.',
    ],

    form: {
      title: 'Formulir pertanyaan',
      required: 'wajib diisi',
      optional: 'opsional',
      name: 'Nama',
      email: 'Email',
      company: 'Perusahaan atau usaha',
      service: 'Layanan yang diminati',
      serviceUnsure: 'Belum tahu / ingin berdiskusi dulu',
      message: 'Ceritakan kebutuhan Anda',
      messageHint:
        'Misalnya: proses yang ingin diperbaiki, sistem yang sudah ada, dan target waktu.',
      // Honeypot label; hidden from people, attractive to bots.
      trap: 'Biarkan kolom ini kosong',
      submit: 'Kirim pesan',
      sending: 'Mengirim…',
      privacy:
        'Data Anda hanya digunakan untuk menanggapi pertanyaan ini dan tidak dibagikan kepada pihak lain.',
      successTitle: 'Pesan Anda sudah kami terima.',
      successBody: 'Terima kasih. Kami akan menghubungi Anda melalui email yang Anda cantumkan.',
      errorTitle: 'Pesan belum terkirim.',
      errors: {
        validation: 'Periksa kembali kolom yang ditandai, lalu kirim ulang.',
        rate_limited: 'Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.',
        delivery_not_configured:
          'Formulir sedang tidak dapat menerima pesan. Silakan hubungi kami lewat email atau Instagram; keduanya tercantum di halaman ini.',
        delivery_failed:
          'Terjadi gangguan saat mengirim pesan. Silakan coba lagi, atau hubungi kami lewat email atau Instagram.',
        network: 'Koneksi terputus. Periksa jaringan Anda, lalu kirim ulang.',
      },
      fieldErrors: {
        name: 'Tuliskan nama Anda.',
        email: 'Tuliskan alamat email yang valid.',
        company: 'Nama perusahaan terlalu panjang.',
        service: 'Pilih salah satu layanan dari daftar.',
        message: 'Tuliskan kebutuhan Anda, minimal 20 karakter.',
      },
    },

    sent: {
      title: 'Pesan Anda sudah kami terima.',
      body: 'Terima kasih telah menghubungi RYDESON. Kami akan menghubungi Anda melalui email yang Anda cantumkan.',
      back: 'Kembali ke beranda',
    },
  },

  notFound: {
    title: 'Halaman tidak ditemukan.',
    body: 'Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.',
    back: 'Kembali ke beranda',
  },

  float: {
    backToTop: 'Kembali ke atas',
    contactLabel: 'Pilihan kontak',
    openContact: 'Buka pilihan kontak',
    closeContact: 'Tutup pilihan kontak',
    instagram: 'Instagram',
    whatsapp: 'WhatsApp',
    email: 'Email',
  },

  footer: {
    description:
      'Agensi solusi digital dan teknologi: pengembangan perangkat lunak, solusi data, otomasi, dan konsultasi TI.',
    sitemap: 'Halaman',
    services: 'Layanan',
    connect: 'Terhubung',
    rights: 'Hak cipta dilindungi.',
    pauseMotion: 'Jeda animasi',
  },
};
