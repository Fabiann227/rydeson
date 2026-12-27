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
    menu: 'Menu',
    close: 'Tutup',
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
   * The home page of the 2026-12-25 dark foundation (Claude Design artboard "Home"): what the
   * agency builds, an example followed from plan to result, the services, the industries, how a
   * project runs, and common questions.
   * `ctaTitle` and `ctaBody` are shared with other pages.
   */
  home: {
    // The headline is one sentence in one colour, kept in two keys.
    heroTitle: 'Kami membangun perangkat lunak',
    heroTitleAccent: 'yang menjalankan bisnis Anda',
    heroLead:
      'RYDESON Growth Agency merancang, membangun, dan merawat website, aplikasi, sistem data, dan otomasi untuk bisnis di Indonesia.',
    heroServices: 'Lihat layanan kami',

    // The four layers of the drawing beside the headline, top to bottom.
    stack: {
      label: 'Lapisan satu sistem',
      layers: [
        { name: 'Website', note: 'untuk pelanggan', say: 'Pelanggan memesan lewat website.' },
        {
          name: 'Aplikasi web',
          note: 'untuk tim Anda',
          say: 'Tim Anda melihatnya di daftar pesanan.',
        },
        { name: 'Otomasi', note: 'berjalan sendiri', say: 'Invoice terkirim dan stok diperbarui.' },
        { name: 'Data', note: 'untuk keputusan', say: 'Laporan penjualan sudah mencakupnya.' },
      ],
    },

    marqueeLabel: 'Yang bisa kami bangun',
    marquee: [
      'Website perusahaan',
      'Pemesanan online',
      'Sistem reservasi',
      'Aplikasi kasir',
      'Pencatatan stok',
      'Dasbor penjualan',
      'Pengumpulan data',
      'Otomatisasi invoice',
      'Alur persetujuan',
      'Portal klien',
      'Pengingat dokumen',
      'Integrasi sistem',
    ],

    consoleTitle: 'Lihat cara kami membangunnya',
    consoleLead: 'Pilih satu contoh dan ikuti dari rencana sampai hasil.',
    console: {
      examplesLabel: 'Contoh',
      tryLabel: 'Coba',
      viewLabel: 'Tampilan',
      views: ['Rencana', 'Wireframe', 'Hasil'],
      build: 'Bangun',
      building: 'Membangun…',
      steps: ['Pahami', 'Rancang', 'Bangun', 'Serahkan'],
      stepDone: 'selesai',
      stepCurrent: 'sedang berjalan',
      progress: [
        'Mengajukan pertanyaan yang tepat',
        'Menggambar layar',
        'Membangun versi pertama',
        'Menyerahkan hasilnya',
      ],
      ready: 'Siap diserahkan',
      needsLabel: 'Yang perlu dilakukan',
      firstLabel: 'Yang didahulukan',
      footnote: 'Contoh proyek dengan data fiktif',
      // Same order as the drawings: website, web app, dashboard, automation.
      examples: [
        {
          name: 'Website',
          prompt: 'Website tempat pelanggan bisa memesan dari kedai kopi saya',
          steps: [
            'Pesanan masuk lewat chat',
            'Menu, keranjang, dan pengambilan di satu halaman',
            'Terhubung ke daftar stok',
            'Panduan pengguna dan rencana pemeliharaan',
          ],
          needs: [
            'Menampilkan menu beserta harga',
            'Menerima pesanan dan jam pengambilan',
            'Nyaman dipakai di HP',
          ],
          first: 'Menu dan pemesanan dulu. Poin loyalitas bisa menyusul.',
          wireLabel: 'Wireframe contoh website',
          resultLabel: 'Hasil jadi contoh website',
        },
        {
          name: 'Aplikasi web',
          prompt: 'Satu tempat bagi tim saya untuk memantau setiap pesanan',
          steps: [
            'Pesanan tersebar di tiga grup chat',
            'Satu daftar, dengan status yang jelas',
            'Setiap peran melihat yang ia butuhkan',
            'Catatan pelatihan untuk tim',
          ],
          needs: [
            'Mencatat pesanan dari semua kanal',
            'Menunjukkan siapa menangani apa',
            'Menandai pesanan yang belum dibayar',
          ],
          first: 'Daftar dan status pesanan dulu. Laporan menyusul.',
          wireLabel: 'Wireframe contoh aplikasi web',
          resultLabel: 'Hasil jadi contoh aplikasi web',
        },
        {
          name: 'Dasbor',
          prompt: 'Penjualan harian dari keempat cabang, tanpa Excel',
          steps: [
            'Setiap cabang mengirim filenya sendiri',
            'Sepakati angka yang penting',
            'Data diperbarui otomatis',
            'Definisi angka tertulis',
          ],
          needs: [
            'Mengumpulkan penjualan dari empat cabang',
            'Membandingkan hari dan cabang',
            'Memberi peringatan saat stok menipis',
          ],
          first: 'Penjualan bersih dan stok dulu. Perkiraan bisa menunggu.',
          wireLabel: 'Wireframe contoh dasbor',
          resultLabel: 'Hasil jadi contoh dasbor',
        },
        {
          name: 'Otomasi',
          prompt: 'Kirim invoice dan perbarui stok secara otomatis',
          steps: [
            'Data yang sama diketik tiga kali',
            'Petakan setiap langkah sebelum diotomasi',
            'Uji dengan pesanan sungguhan',
            'Log yang bisa Anda periksa',
          ],
          needs: [
            'Mulai saat pesanan masuk',
            'Mengirim invoice ke pelanggan',
            'Memberi tahu gudang apa yang dikemas',
          ],
          first: 'Invoice dulu. Kabar pengiriman menyusul.',
          wireLabel: 'Wireframe contoh otomasi',
          resultLabel: 'Hasil jadi contoh otomasi',
        },
      ],
    },

    // Words inside the drawn example screens. Every name and figure in them is fictional.
    drawings: {
      website: {
        brand: 'Sudut Pagi',
        nav: ['Menu', 'Biji kopi', 'Lokasi'],
        order: 'Pesan online',
        headline: ['Kopi untuk', 'pagi yang santai.'],
        sub: ['Disangrai segar, diseduh saat dipesan,', 'siap diambil dalam sepuluh menit.'],
        menu: 'Lihat menu',
      },
      webApp: {
        brand: 'Sistem Anda',
        nav: ['Pesanan', 'Produk', 'Stok', 'Pelanggan', 'Laporan'],
        title: 'Pesanan',
        action: 'Pesanan baru',
        search: 'Cari',
        columns: ['Pesanan', 'Pelanggan', 'Total', 'Status'],
        rows: [
          { cells: ['#1042', 'Rina', 'Rp184.000'], status: 'Dikemas' },
          { cells: ['#1041', 'Dimas', 'Rp96.000'], status: 'Sedang dikemas' },
          { cells: ['#1040', 'Toko Melati', 'Rp1.240.000'], status: 'Dikirim' },
          { cells: ['#1039', 'Ayu', 'Rp72.000'], status: 'Belum dibayar' },
          { cells: ['#1038', 'Bagas', 'Rp310.000'], status: 'Dikirim' },
          { cells: ['#1037', 'Kantin Lestari', 'Rp865.000'], status: 'Sedang dikemas' },
        ],
        detail: {
          title: 'Pesanan #1041',
          sub: 'Dimas',
          checks: ['Kemeja batik, L', 'Tas jinjing'],
          activityLabel: 'Aktivitas',
          activity: [
            { title: 'Diperbarui', when: '2 menit lalu' },
            { title: 'Ditugaskan ke Sari', when: 'Tadi pagi' },
            { title: 'Dibuat', when: 'Kemarin' },
          ],
          action: 'Cetak label',
        },
      },
      dashboard: {
        title: 'Ringkasan bisnis',
        range: '30 hari terakhir',
        figures: [
          { label: 'Penjualan bersih', value: 'Rp248 jt', before: 'Rp221 jt bulan lalu' },
          { label: 'Pesanan', value: '3.120', before: '2.870 bulan lalu' },
          { label: 'Rata-rata pesanan', value: 'Rp79.500', before: 'Rp77.000 bulan lalu' },
          { label: 'Stok menipis', value: '7', before: '12 bulan lalu' },
        ],
        chart: 'Penjualan bersih per hari',
        axis: ['1 Des', '10 Des', '20 Des', '30 Des'],
        branchesTitle: 'Penjualan per cabang',
        branches: [
          { name: 'Dago', value: 'Rp84 jt' },
          { name: 'Setiabudi', value: 'Rp69 jt' },
          { name: 'Buah Batu', value: 'Rp55 jt' },
          { name: 'Cimahi', value: 'Rp40 jt' },
        ],
      },
      flow: {
        title: 'Alur pesanan baru',
        status: 'Aktif',
        steps: [
          { kind: 'Saat', title: 'Pesanan masuk', note: 'Website, aplikasi, atau chat' },
          { kind: 'Cek', title: 'Apakah stok ada?', note: 'Membaca daftar stok Anda' },
          { kind: 'Lalu', title: 'Buat invoice', note: 'Dikirim ke pelanggan lewat email' },
          { kind: 'Lalu', title: 'Pesan stoknya', note: 'Jumlah stok diperbarui di semua kanal' },
          { kind: 'Lalu', title: 'Beri tahu gudang', note: 'Tugas pengemasan beserta alamat' },
        ],
        runs: {
          title: 'Proses terakhir',
          items: ['Pesanan #1042', 'Pesanan #1041', 'Pesanan #1040'],
          length: '4 langkah',
          status: 'Selesai',
        },
      },
      roadmap: {
        title: 'Peta jalan teknologi',
        sub: 'Apa yang dikerjakan dulu, dan apa yang bisa menunggu',
        months: ['Bulan 1', 'Bulan 2', 'Bulan 3', 'Bulan 4', 'Bulan 5', 'Bulan 6'],
        rows: [
          { title: 'Rapikan data', note: 'Satu daftar produk dan pelanggan', tag: 'Mulai di sini' },
          { title: 'Pemesanan online', note: 'Website terhubung ke stok', tag: 'Berikutnya' },
          { title: 'Laporan', note: 'Dasbor penjualan dan stok', tag: 'Berikutnya' },
          { title: 'Invoice otomatis', note: 'Dari pesanan sampai pembayaran', tag: 'Nanti' },
          { title: 'Aplikasi seluler', note: 'Hanya jika pelanggan memintanya', tag: 'Nanti' },
        ],
      },
    },

    changesTitle: 'Yang berubah bagi Anda',
    changesBefore: 'Saat ini',
    changesAfter: 'Dengan sistem yang dibuat untuk Anda',
    changes: [
      {
        before: 'Stok tersebar di tiga spreadsheet',
        after: 'Satu daftar stok, diperbarui setiap ada penjualan',
      },
      {
        before: 'Laporan butuh berhari-hari untuk disusun',
        after: 'Angkanya sudah siap saat halaman dibuka',
      },
      {
        before: 'Data yang sama diketik berulang kali',
        after: 'Diisi sekali, dipakai di mana saja',
      },
      {
        before: 'Hanya satu orang yang tahu cara kerjanya',
        after: 'Terdokumentasi, dengan panduan untuk tim Anda',
      },
    ],

    servicesTitle: 'Yang kami kerjakan',
    servicesLead:
      'Empat layanan yang bisa berdiri sendiri atau saling melengkapi. Mulailah dari yang Anda butuhkan.',
    serviceLink: (name: string) => `Lihat ${name}`,
    serviceDrawing: (name: string) => `Contoh ${name}`,
    fictional: 'Data fiktif',

    useCasesTitle: 'Dibuat untuk cara Anda bekerja',
    useCasesLead: 'Keahlian yang sama, untuk hari kerja yang sangat berbeda.',
    // The tabbed block of industries. Also shown on the services page.
    useCases: {
      label: 'Bidang usaha',
      situation: 'Situasinya',
      build: 'Yang kami bangun',
      aim: 'Tujuannya',
      fictional: 'Data fiktif',
      drawing: 'Contoh tampilan',
      // Same order as the panels: retail, clinics, logistics, professional services.
      items: [
        {
          name: 'Ritel dan kuliner',
          situation: 'Setiap cabang mencatat angkanya sendiri-sendiri.',
          build: ['Aplikasi kasir', 'Pencatatan stok', 'Dasbor pemilik'],
          aim: 'Melihat penjualan dan stok semua cabang di satu tempat.',
          screen: 'Contoh sistem untuk ritel dan kuliner',
        },
        {
          name: 'Klinik dan jasa',
          situation: 'Reservasi masuk lewat chat dan sering terlewat.',
          build: ['Website reservasi', 'Sistem janji temu', 'Pengingat otomatis'],
          aim: 'Jadwal yang jelas, dengan lebih sedikit kunjungan yang terlupa.',
          screen: 'Contoh sistem untuk klinik dan jasa',
        },
        {
          name: 'Logistik dan armada',
          situation: 'Pekerjaan dan izin tersebar di banyak grup chat.',
          build: ['Pelacak pengiriman', 'Pengingat dokumen', 'Dasbor operasional'],
          aim: 'Tahu posisi setiap pekerjaan tanpa harus menelepon satu per satu.',
          screen: 'Contoh sistem untuk logistik dan armada',
        },
        {
          name: 'Jasa profesional',
          situation: 'Proyek dan tagihan masih dicatat manual.',
          build: ['Portal klien', 'Pelacak proyek', 'Otomatisasi invoice'],
          aim: 'Lebih banyak waktu untuk klien, lebih sedikit untuk administrasi.',
          screen: 'Contoh sistem untuk jasa profesional',
        },
      ],
      // Words inside the two drawn example systems. Every name in them is fictional.
      clinic: {
        brand: 'Sistem Anda',
        nav: ['Hari ini', 'Kalender', 'Pasien', 'Staf', 'Tagihan'],
        title: 'Janji temu',
        action: 'Tambah reservasi',
        search: 'Cari',
        columns: ['Jam', 'Pasien', 'Layanan', 'Status'],
        rows: [
          { cells: ['09.00', 'Sinta', 'Pemeriksaan'], status: 'Sudah datang' },
          { cells: ['09.30', 'Hadi', 'Gigi'], status: 'Berikutnya' },
          { cells: ['10.15', 'Maya', 'Kontrol'], status: 'Terjadwal' },
          { cells: ['11.00', 'Yusuf', 'Pemeriksaan'], status: 'Terjadwal' },
          { cells: ['13.00', 'Lina', 'Gigi'], status: 'Belum konfirmasi' },
          { cells: ['13.30', 'Rafi', 'Pemeriksaan'], status: 'Terjadwal' },
        ],
        detail: {
          title: '09.30, Gigi',
          sub: 'Hadi',
          checks: ['Pengingat terkirim', 'Kunjungan kedua'],
          activityLabel: 'Aktivitas',
          activity: [
            { title: 'Diperbarui', when: '2 menit lalu' },
            { title: 'Ditugaskan ke Sari', when: 'Tadi pagi' },
            { title: 'Dibuat', when: 'Kemarin' },
          ],
          action: 'Catat kedatangan',
        },
      },
      professional: {
        brand: 'Sistem Anda',
        nav: ['Proyek', 'Klien', 'Tagihan', 'Waktu', 'Laporan'],
        title: 'Proyek',
        action: 'Proyek baru',
        search: 'Cari',
        columns: ['Proyek', 'Klien', 'Tenggat', 'Status'],
        rows: [
          { cells: ['Renovasi kantor', 'Klien A', '12 Jan'], status: 'Sesuai jadwal' },
          { cells: ['Lapor pajak 2026', 'Klien B', '20 Jan'], status: 'Sesuai jadwal' },
          { cells: ['Survei lokasi', 'Klien C', '9 Jan'], status: 'Perlu ditinjau' },
          { cells: ['Audit tahunan', 'Klien D', '28 Feb'], status: 'Direncanakan' },
          { cells: ['Panduan merek', 'Klien E', '16 Jan'], status: 'Sesuai jadwal' },
          { cells: ['Draf kontrak', 'Klien F', '8 Jan'], status: 'Perlu ditinjau' },
        ],
        detail: {
          title: 'Survei lokasi',
          sub: 'Klien C',
          checks: ['Laporan diunggah', 'Invoice disiapkan'],
          activityLabel: 'Aktivitas',
          activity: [
            { title: 'Diperbarui', when: '2 menit lalu' },
            { title: 'Ditugaskan ke Sari', when: 'Tadi pagi' },
            { title: 'Dibuat', when: 'Kemarin' },
          ],
          action: 'Kirim invoice',
        },
      },
    },

    processTitle: 'Cara sebuah proyek berjalan',
    processLead: 'Di setiap langkah, ada hasil nyata yang bisa Anda lihat.',
    processReceive: 'Anda menerima',
    process: [
      {
        title: 'Pahami',
        body: 'Anda menceritakan cara bisnis berjalan dan apa yang menghambatnya.',
        receive: 'Ringkasan tertulis yang singkat',
      },
      {
        title: 'Rancang',
        body: 'Kami merencanakan pekerjaan dan menggambar setiap layar untuk Anda tinjau.',
        receive: 'Rencana dan rancangan layarnya',
      },
      {
        title: 'Bangun',
        body: 'Kami membangun dalam bagian kecil yang bisa Anda coba sejak awal.',
        receive: 'Versi yang bisa Anda klik',
      },
      {
        title: 'Serahkan & rawat',
        body: 'Kami menyerahkan sistemnya dan menjaganya tetap sehat.',
        receive: 'Panduan pengguna dan rencana pemeliharaan',
      },
    ],

    faqTitle: 'Pertanyaan yang sering diajukan',
    faq: [
      {
        question: 'Apakah saya perlu memahami istilah teknis?',
        answer:
          'Tidak. Ceritakan cara bisnis Anda berjalan hari ini dan apa yang ingin diubah. Menerjemahkannya menjadi solusi adalah tugas kami.',
      },
      {
        question: 'Bisakah kami mulai dari yang kecil?',
        answer:
          'Bisa. Anda dapat memulai dari satu kebutuhan, lalu mengembangkannya seiring pertumbuhan bisnis.',
      },
      {
        question: 'Bagaimana jika kami sudah punya sistem?',
        answer:
          'Kami bisa menghubungkannya, memperbaikinya, atau mengatakan dengan jujur bahwa sistem itu sudah cukup baik.',
      },
    ],
    // The last question links to the catalog; its answer is split around the link.
    faqWork: {
      question: 'Bisakah saya melihat hasil kerja Anda?',
      before: 'Bisa. ',
      link: 'Katalog aplikasi',
      after:
        ' kami menampilkan aplikasi milik kami sendiri beserta status sebenarnya, dan sebagian sudah punya demo yang bisa dibuka.',
    },

    ctaTitle: 'Ceritakan cara bisnis Anda berjalan hari ini',
    ctaBody:
      'Jelaskan pekerjaannya dan apa yang memperlambatnya. Anda menerima ringkasan tertulis yang singkat dan rencana awal sebelum kode apa pun ditulis.',
  },

  about: {
    title: 'Membangun pertumbuhan, menciptakan kepercayaan.',
    lead: 'RYDESON Growth Agency memadukan teknologi, rekayasa, dan pemahaman bisnis.',

    philosophyTitle: 'Teknologi adalah alat. Pertumbuhan bisnis adalah tujuannya.',
    // Three short statements, one per line of the philosophy.
    philosophy: [
      'Kami merumuskan masalahnya sebelum memilih teknologinya.',
      'Kami membangun sistem sederhana yang dipakai tim Anda setiap hari.',
      'Kami menyampaikan apa yang kami kerjakan, alasannya, dan apa yang tidak bisa dikerjakan.',
    ],

    visionLabel: 'Visi',
    vision:
      'Menjadi mitra teknologi yang dipercaya bisnis, dikenal karena solusi yang benar-benar dipakai.',
    missionLabel: 'Misi',
    mission: [
      {
        title: 'Operasional yang lebih baik',
        body: 'Membantu bisnis memperbaiki operasional melalui perangkat lunak yang tepat guna.',
      },
      {
        title: 'Data untuk keputusan',
        body: 'Mengubah data menjadi dasar pengambilan keputusan yang mudah dipahami.',
      },
      {
        title: 'Lebih sedikit pekerjaan berulang',
        body: 'Mengurangi pekerjaan berulang melalui otomasi dan integrasi sistem.',
      },
      {
        title: 'Arahan yang jujur',
        body: 'Memberi arahan teknologi yang jujur dan sesuai dengan kondisi bisnis klien.',
      },
    ],

    principlesTitle: 'Hal-hal yang kami pegang di setiap pekerjaan.',
    principles: [
      {
        title: 'Masalah lebih dulu',
        body: 'Jawabannya bisa jadi lebih sederhana dari yang Anda bayangkan.',
      },
      { title: 'Terukur', body: 'Kami menyepakati seperti apa keberhasilan itu sejak awal.' },
      {
        title: 'Rapi dan bisa dirawat',
        body: 'Terdokumentasi, sehingga tetap berjalan bertahun-tahun kemudian.',
      },
      {
        title: 'Aman sejak awal',
        body: 'Perlindungan dirancang sejak awal, bukan ditambahkan belakangan.',
      },
      { title: 'Terbuka', body: 'Anda selalu tahu posisi pekerjaan saat ini.' },
    ],

    logoTitle: 'Makna di balik logo.',
    logoBody:
      'Logo RYDESON berbentuk huruf R dari pita yang terlipat. Setiap unsurnya mewakili cara kami bekerja.',
    logoAlt: 'Tanda RYDESON: huruf R dari pita yang terlipat.',
    logoMeanings: [
      { term: 'Inisial R', meaning: 'Identitas RYDESON.' },
      { term: 'Lipatan', meaning: 'Fleksibel dan adaptif terhadap kebutuhan tiap bisnis.' },
      { term: 'Presisi', meaning: 'Perhatian pada detail dan kualitas.' },
      { term: 'Warna mengilap', meaning: 'Modern dan memberi kesan kuat.' },
    ],

    statusTitle: 'Portofolio yang dibangun secara terbuka.',
    statusBody:
      'RYDESON masih membangun portofolio aplikasinya, jadi kami menampilkan pekerjaan apa adanya. Setiap entri katalog mencantumkan jenis dan status yang sebenarnya, dan tautan demo baru muncul setelah diverifikasi.',
    statusListLabel: 'Aplikasi di katalog beserta statusnya',
  },

  /*
   * Service names, summaries, outcomes and sub-services come from src/content/services/*.yaml.
   * This section holds the page's own words and the text inside the four example drawings.
   */
  services: {
    title: 'Software, data, dan otomasi, dari satu tim.',
    lead: 'Mulai dari satu kebutuhan, lalu kembangkan seiring pertumbuhan bisnis Anda.',
    indexLabel: 'Daftar layanan',
    outcomesLabel: 'Hasil yang dituju',
    offeringsLabel: 'Yang kami kerjakan',
    useCasesTitle: 'Dibangun sesuai cara Anda bekerja',
    processTitle: 'Proses yang sama untuk setiap layanan',
    processReceives: 'Yang Anda terima',
    process: [
      {
        title: 'Pahami',
        body: 'Anda menceritakan cara bisnis berjalan dan apa yang menghambatnya.',
        receives: 'Ringkasan tertulis yang singkat',
      },
      {
        title: 'Rancang',
        body: 'Kami menyusun rencana kerja dan menggambar setiap layar untuk Anda tinjau.',
        receives: 'Rencana dan rancangan layar',
      },
      {
        title: 'Bangun',
        body: 'Kami membangun dalam bagian-bagian kecil yang bisa Anda coba sejak awal.',
        receives: 'Versi yang bisa Anda klik',
      },
      {
        title: 'Serahkan & rawat',
        body: 'Kami menyerahkan sistemnya dan menjaganya tetap sehat.',
        receives: 'Panduan pengguna dan rencana pemeliharaan',
      },
    ],
    ctaTitle: 'Belum yakin layanan mana yang Anda butuhkan?',
    ctaBody:
      'Tidak masalah. Ceritakan kondisinya, dan kami akan membantu menentukan langkah pertama yang paling masuk akal.',

    // Example screens beside each service. Every name and figure in them is fictional.
    drawings: {
      fictional: 'Data fiktif',
      website: {
        label: 'Contoh website dengan data fiktif',
        brand: 'Sudut Pagi',
        nav: ['Menu', 'Biji kopi', 'Lokasi'],
        order: 'Pesan online',
        headline: ['Kopi untuk', 'pagi yang santai.'],
        body: ['Disangrai segar, diseduh saat dipesan,', 'siap diambil dalam sepuluh menit.'],
        action: 'Lihat menu',
        products: [
          { name: 'Croissant mentega', price: 'Rp18.000' },
          { name: 'Es kopi gula aren', price: 'Rp20.000' },
          { name: 'Matcha latte', price: 'Rp26.000' },
          { name: 'Es lemon tea', price: 'Rp14.000' },
        ],
      },
      dashboard: {
        label: 'Contoh dashboard dengan data fiktif',
        title: 'Ringkasan bisnis',
        range: '30 hari terakhir',
        figures: [
          { label: 'Penjualan bersih', value: 'Rp248 jt', before: 'Rp221 jt bulan lalu' },
          { label: 'Pesanan', value: '3.120', before: '2.870 bulan lalu' },
          { label: 'Rata-rata pesanan', value: 'Rp79.500', before: 'Rp77.000 bulan lalu' },
          { label: 'Stok menipis', value: '7', before: '12 bulan lalu' },
        ],
        chartTitle: 'Penjualan bersih per hari',
        axis: ['1 Des', '10 Des', '20 Des', '30 Des'],
        branchesTitle: 'Penjualan per cabang',
        branches: [
          { name: 'Dago', value: 'Rp84 jt' },
          { name: 'Setiabudi', value: 'Rp69 jt' },
          { name: 'Buah Batu', value: 'Rp55 jt' },
          { name: 'Cimahi', value: 'Rp40 jt' },
        ],
      },
      workflow: {
        label: 'Contoh alur kerja dengan data fiktif',
        title: 'Alur pesanan baru',
        status: 'Aktif',
        trigger: { label: 'Saat', title: 'Pesanan masuk', note: 'Website, aplikasi, atau chat' },
        check: { label: 'Periksa', title: 'Stoknya ada?', note: 'Membaca daftar stok Anda' },
        thenLabel: 'Lalu',
        actions: [
          { title: 'Buat invoice', note: 'Dikirim ke pelanggan lewat email' },
          { title: 'Sisihkan stok', note: 'Jumlah stok diperbarui di semua kanal' },
          { title: 'Kabari gudang', note: 'Tugas pengemasan beserta alamatnya' },
        ],
        runsTitle: 'Riwayat terbaru',
        run: (n: number) => `Pesanan #${n}`,
        steps: '4 langkah',
        done: 'Selesai',
      },
      roadmap: {
        label: 'Contoh peta jalan dengan data fiktif',
        title: 'Peta jalan teknologi',
        subtitle: 'Apa yang dikerjakan dulu, dan apa yang bisa menunggu',
        month: (n: number) => `Bulan ${n}`,
        span: (from: number, to: number) => `Bulan ${from} sampai ${to}`,
        stages: { start: 'Mulai di sini', next: 'Berikutnya', later: 'Nanti' },
        items: [
          { title: 'Rapikan data', note: 'Satu daftar produk dan pelanggan' },
          { title: 'Pemesanan online', note: 'Website terhubung ke stok' },
          { title: 'Laporan', note: 'Dashboard penjualan dan stok' },
          { title: 'Invoice otomatis', note: 'Dari pesanan sampai pembayaran' },
          { title: 'Aplikasi mobile', note: 'Hanya jika pelanggan memintanya' },
        ],
      },
    },
  },

  projects: {
    title: 'Aplikasi yang dikembangkan RYDESON.',
    intro: (n: number, planned: number) =>
      `${n} aplikasi${planned === 0 ? '' : ', termasuk yang masih direncanakan'}.`,
    browserTitle: 'Aplikasi yang sudah dibangun',
    browserPick: 'Pilih aplikasi',
    screensLabel: 'Layar',
    forApp: (name: string) => ` ${name}`,
    listTitle: 'Semua aplikasi dalam satu daftar',
    lead: 'Setiap entri mencantumkan kategori, jenis proyek, dan status pengembangannya. Tautan demo hanya ditampilkan untuk aplikasi yang sudah dapat dicoba.',
    listApp: 'Aplikasi',
    listDemo: 'Demo',
    filterCategory: 'Saring berdasarkan kategori',
    filterType: 'Saring berdasarkan jenis proyek',
    filterStatus: 'Saring berdasarkan status',
    all: 'Semua',
    categoryShort: {
      'corporate-websites': 'Korporat',
      'marketplace-ecommerce': 'Marketplace',
      'business-management-pos': 'Manajemen Bisnis & POS',
      'data-analytics': 'Data',
      'automation-ai': 'Otomasi',
      'custom-web-apps': 'Kustom',
    },
    count: (n: number) => `${n} aplikasi`,
    empty: 'Belum ada aplikasi yang sesuai dengan saringan ini.',
    emptyHint: 'Kembalikan setiap saringan ke Semua untuk melihat seluruh katalog.',
    reset: (n: number) => `Tampilkan semua ${n} aplikasi`,
    listLabel: 'Daftar aplikasi',
    legendTitle: 'Cara membaca katalog',
    legendType: 'Jenis proyek',
    typeMeaning: {
      concept: 'Aplikasi demonstrasi dengan data simulasi.',
      'internal-product': 'Dibangun dan dipakai oleh RYDESON sendiri.',
      'client-project': 'Dikerjakan untuk klien dan ditampilkan atas izin mereka.',
    },
    legendStatus: 'Status',
    statusMeaning: {
      planned: 'Sudah masuk rencana. Pengembangannya belum dimulai.',
      'in-development': 'Sedang dibangun. Prototipenya mungkin sudah bisa dicoba.',
      'demo-available': 'Demo sudah di-deploy dan diverifikasi.',
      live: 'Digunakan secara nyata.',
      archived: 'Tidak lagi dikembangkan.',
    },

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
      noScreenshotsThisSite:
        'Belum ada tangkapan layar. Aplikasi ini adalah website yang sedang Anda gunakan.',
      noScreenshotsYet: 'Tangkapan layar belum dipublikasikan.',
      fictional: 'Data fiktif',
      demoNotice: 'Catatan demo',
      demoVerified: (date: string) => `Demo terakhir diverifikasi pada ${date}.`,
      demoPending: 'Tautan demo akan ditampilkan setelah aplikasi di-deploy dan diverifikasi.',
      ctaTitle: 'Butuh aplikasi serupa untuk bisnis Anda?',
      ctaBody: 'Kami bisa menyesuaikan pendekatan yang sama dengan proses dan kebutuhan Anda.',
    },

    cashier: {
      title: 'Coba layar kasirnya',
      note: (app: string) =>
        `Potongan kecil dari ${app}, dengan data simulasi untuk toko fiktif Kopi Sudut Pagi.`,
      frameLabel: (app: string) => `Miniatur layar kasir ${app} yang bisa dicoba`,
      simulated: 'Data simulasi',
      staticNote: (app: string) =>
        `Panel ini tampilan statis dari layar kasir ${app}. Buka demonya untuk mencobanya sendiri.`,
      tip: 'Ketuk produk untuk menambah ke pesanan.',
      add: (name: string, price: string) => `Tambah ${name} ke pesanan, ${price}`,
      order: 'Pesanan',
      items: (n: number) => `${n} barang`,
      empty: 'Belum ada barang. Ketuk salah satu produk.',
      line: (quantity: number, name: string) => `${quantity} × ${name}`,
      total: 'Total',
      pay: 'Bayar',
      clear: 'Kosongkan',
      saved: 'Penjualan tersimpan',
      newOrder: 'Pesanan baru',
      added: (name: string) => `${name} ditambahkan.`,
      summary: (count: string, total: string) => `${count} di pesanan, total ${total}.`,
      limit: (name: string, max: number) => `${name} paling banyak ${max} per pesanan.`,
      paid: (total: string) => `Penjualan tersimpan, ${total}.`,
      cleared: 'Pesanan dikosongkan.',
      fresh: 'Pesanan baru dimulai. Pesanan masih kosong.',
    },
  },

  contact: {
    title: 'Ceritakan kebutuhan Anda.',
    lead: 'Kondisi bisnis Anda saat ini, dan apa yang ingin Anda ubah. Tidak perlu istilah teknis.',
    channelsTitle: 'Saluran lain',
    instagram: 'Instagram',
    email: 'Email',
    whatsapp: 'WhatsApp',
    address: 'Alamat',
    whatHappensTitle: 'Setelah Anda mengirim pesan',
    whatHappens: [
      'Kami membaca pesan Anda dan menyiapkan pertanyaan.',
      'Kami mengirim email kepada Anda untuk menjadwalkan diskusi.',
      'Anda menerima usulan ruang lingkup dan langkah berikutnya.',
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

    // The page a send that could not be delivered leads to; its headline is form.errorTitle.
    notSent: {
      metaTitle: 'Pesan belum terkirim — RYDESON',
      metaDescription: 'Pesan Anda belum terkirim. Hubungi RYDESON lewat email atau Instagram.',
      body: 'Formulir sedang tidak dapat menerima pesan. Silakan hubungi kami lewat email atau Instagram.',
      back: 'Kembali ke halaman kontak',
    },
  },

  notFound: {
    title: 'Halaman tidak ditemukan.',
    body: 'Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.',
    back: 'Kembali ke beranda',
  },

  footer: {
    description:
      'Agensi solusi digital dan teknologi: pengembangan perangkat lunak, solusi data, otomasi, dan konsultasi TI.',
    sitemap: 'Halaman',
    services: 'Layanan',
    connect: 'Terhubung',
    rights: 'Hak cipta dilindungi.',
    pauseMotion: 'Jeda animasi',
    playMotion: 'Putar animasi',
    backToTop: 'Kembali ke atas',
  },
};
