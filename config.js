// Konfigurasi terpusat Portal Warga RT. 006 RW. 001
// Ubah nilai di file ini jika URL Web App, profil, atau kontak pengurus berubah.
window.PORTAL_CONFIG = Object.freeze({
  endpointUrl:
    "https://script.google.com/macros/s/AKfycbzQcY1jm-Hj2g-oYK_DTwGAi2tSlnNwe1TJcEuSklsU9JdU4qJxR8m8QJV7bYgxPplo/exec",
  requestTimeoutMs: 15000,
  submitCooldownMs: 30000,

  identitas: Object.freeze({
    namaPendek: "RT. 006 RW. 001",
    namaLengkap: "RT. 006 RW. 001, Kel. Tritih Lor",
    wilayah: "Kel. Tritih Lor, Kec. Jeruklegi, Kab. Cilacap",
    judulSitus: "Portal Warga RT. 006 RW. 001 Tritih Lor",
    profilSingkat:
      "Pusat informasi resmi lingkungan RT. 006 RW. 001, Kel. Tritih Lor, Kec. Jeruklegi, Kab. Cilacap. Melalui portal ini, warga dapat memantau pengumuman terbaru, jadwal kegiatan dan giliran ronda, serta mengajukan surat pengantar atau laporan lingkungan dengan lebih mudah dan rapi.",
    jamLayanan: "Setiap hari via formulir online (tindak lanjut pengurus menyesuaikan jam luang & koordinasi WhatsApp)."
  }),

  pengurus: Object.freeze([
    Object.freeze({
      id: "ketua",
      nama: "Edi Wardoyo",
      jabatan: "Ketua RT",
      noWa: "6282324898486",
      keterangan: "Koordinasi umum, kebijakan lingkungan, dan tindak lanjut laporan warga."
    }),
    Object.freeze({
      id: "sekretaris",
      nama: "Daffa Vicko",
      jabatan: "Sekretaris RT",
      noWa: "6285649093347",
      keterangan: "Administrasi warga, pengumuman resmi, dan surat pengantar."
    }),
    Object.freeze({
      id: "bendahara",
      nama: "Beni Setiawan",
      jabatan: "Bendahara RT",
      noWa: "6285728642832",
      keterangan: "Kontak koordinasi administrasi & kebutuhan operasional kegiatan RT."
    }),
    Object.freeze({
      id: "keamanan",
      nama: "Andri K",
      jabatan: "Keamanan RT",
      noWa: "6285647710653",
      keterangan: "Koordinator ronda malam, keamanan, dan ketertiban lingkungan."
    })
  ]),

  // Pilihan default penerima konfirmasi WA setelah pengajuan berhasil
  defaultWaPenerima: Object.freeze({
    surat_pengantar: "sekretaris",
    laporan: "ketua"
  }),

  keperluanSurat: Object.freeze([
    "Pengantar KTP",
    "Pengantar Kartu Keluarga (KK)",
    "Surat Keterangan Domisili",
    "Surat Keterangan Tidak Mampu (SKTM)",
    "Surat Keterangan Usaha",
    "Pengantar SKCK",
    "Pengantar Nikah",
    "Surat Keterangan Kematian",
    "Lainnya"
  ]),

  kategoriLaporan: Object.freeze([
    "Kebersihan & Saluran Air",
    "Lampu Jalan & Fasilitas Umum",
    "Keamanan & Ketertiban",
    "Ketentraman / Kebisingan",
    "Lainnya"
  ]),

  urutanHari: Object.freeze([
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
    "Minggu"
  ])
});
