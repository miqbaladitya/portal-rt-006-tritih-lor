# PRD — Website Portal Warga RT. 006 RW. 001

**Wilayah:** RT. 006 RW. 001, Kel. Tritih Lor, Kec. Jeruklegi, Kab. Cilacap  
**Status Dokumen:** Draft v1.0 (Siap Review Sebelum Finalisasi)  
**Target Platform:** Website statis mobile-first (`HTML` / `Tailwind CSS` / `Vanilla JS`) + Google Sheets + Google Apps Script

---

## 1. Ringkasan Produk & Tujuan

### Latar Belakang
Informasi lingkungan RT (pengumuman, agenda kerja bakti/rapat, jadwal ronda) saat ini rawan tenggelam di grup WhatsApp, sementara pengajuan surat pengantar dan laporan warga belum tercatat rapi. Pengurus membutuhkan solusi yang **tanpa biaya operasional**, mudah dikelola dari HP/laptop lewat alat yang sudah akrab (Google Sheets), dan ringan diakses warga melalui browser ponsel.

### Tujuan Produk
1. Menjadi **pusat informasi resmi satu pintu** bagi warga RT. 006 RW. 001 (pengumuman, profil, kontak pengurus, jadwal kegiatan & ronda).
2. Mempermudah warga mengajukan **surat pengantar** dan **laporan/pengaduan** secara terstruktur kapan saja tanpa harus langsung menunggu jam ketemu pengurus.
3. Menghilangkan beban pemeliharaan sistem admin bagi pengurus — cukup mengedit baris di Google Sheets.

### Metrik Keberhasilan (MVP)
- Warga dapat membuka informasi pengumuman & jadwal ronda dari HP dengan waktu muat awal **< 3 detik** (pada koneksi 4G standar).
- Pengurus dapat menambah/mengubah pengumuman atau jadwal dari HP di Google Sheets dan perubahan tampil di website **tanpa deploy ulang**.
- Pengajuan warga melalui form tersimpan **100% ke tab `Pengajuan_Warga`** dengan nomor referensi unik, dan **0 data privat** terekspos ke publik.

---

## 2. Peran Pengguna

| Peran | Akses & Alat | Kebutuhan Utama |
| :--- | :--- | :--- |
| **Warga** | Website publik via browser HP/desktop (tanpa login) | Membaca pengumuman terbaru, mengecek jadwal kerja bakti/rapat & giliran ronda, menghubungi pengurus, serta mengirim pengajuan surat pengantar atau laporan. |
| **Pengurus RT** (Ketua, Sekretaris, Bendahara) | Google Sheets (akses edit via akun Google terdaftar) | Memperbarui pengumuman dan jadwal dengan cepat, melihat antrean pengajuan/laporan masuk di tab privat, lalu memperbarui status tindak lanjut secara manual. |
| **Admin Teknis / Pengelola Setup** *(opsional, satu orang)* | Google Apps Script & Hosting (Vercel / Netlify / GitHub Pages) | Melakukan setup awal spreadsheet, deployment Web App Apps Script, konfigurasi URL endpoint, dan publikasi frontend statis. |

---

## 3. Ruang Lingkup MVP

### In-Scope (Wajib Ada di Versi Awal)
1. **Halaman Beranda:** Profil singkat RT. 006 RW. 001, kontak pengurus (tautan cepat WhatsApp/telepon), dan pengumuman terbaru dari tab `Pengumuman`.
2. **Jadwal Kegiatan & Ronda:** Daftar agenda kerja bakti/rapat serta jadwal giliran ronda per hari/blok dari tab `Jadwal`, dilengkapi filter/tab sederhana.
3. **Layanan Warga:** Form sederhana untuk **Pengajuan Surat Pengantar** atau **Laporan/Pengaduan** yang dikirim via `doPost` ke tab privat `Pengajuan_Warga` (tidak ditampilkan ke publik), disertai nomor referensi & opsi konfirmasi cepat ke WhatsApp pengurus.
4. **Pengalaman Mobile-First:** Navigasi sederhana (sticky header atau bottom navigation di HP), state loading, state kosong (*empty state*), dan pesan error yang ramah pengguna.

### Out-of-Scope (JANGAN Dimasukkan di Versi Awal)
- Transparansi/pencatatan **Kas RT** dan fitur pembayaran iuran online.
- Sistem **login/akun warga** dan panel admin kustom di dalam website.
- Fitur **chat internal / forum komentar** warga.
- **Upload file/foto** berukuran besar ke Google Drive.
- Notifikasi push otomatis, peta interaktif, atau integrasi API pihak ketiga berbayar.

---

## 4. Struktur Halaman & Alur Utama (User Flow)

### Arsitektur Informasi & Navigasi
Website dapat dibangun sebagai **Single-Page App ringan berbasis tab/hash route** (`#beranda`, `#jadwal`, `#layanan`) atau 3 file HTML statis yang berbagi header & footer agar super ringan dan mudah di-deploy di Vercel / Netlify / GitHub Pages.

| Halaman / Bagian | Komponen Utama | Sumber Data |
| :--- | :--- | :--- |
| **1. Beranda** (`#beranda`) | Hero/identitas RT. 006 RW. 001, ringkasan profil RT, pintasan ke Jadwal & Layanan, daftar **Pengumuman Terbaru** (urut terbaru/tersemat, modal/accordion detail), dan **Kartu Kontak Pengurus**. | Tab `Pengumuman` (via `doGet`). Profil & Kontak Pengurus sementara statis di konfigurasi frontend (lihat Pertanyaan #1). |
| **2. Jadwal Kegiatan & Ronda** (`#jadwal`) | Switch/tab tampilan: **(a) Agenda Kegiatan** (kerja bakti, rapat, dll.) dan **(b) Jadwal Ronda** (dikelompokkan per hari & blok/gang). Mendukung pencarian/filter nama blok atau hari. | Tab `Jadwal` (via `doGet`). |
| **3. Layanan Warga** (`#layanan`) | Pilihan jenis layanan (`Surat Pengantar` atau `Laporan / Pengaduan`), field dinamis sesuai pilihan, validasi client-side, tombol kirim dengan proteksi klik ganda, layar sukses berisi **Nomor Tiket/Referensi**, dan tombol opsional *"Kirim Notif ke WA Sekretaris/Ketua"*. | Kirim ke Tab `Pengajuan_Warga` (via `doPost`). |

### Diagram Arsitektur & Alur Data

```mermaid
flowchart LR
    W["Warga (Browser HP/Laptop)"] --> FE["Website Statis (HTML/Tailwind/JS)"]
    FE -- "GET (Data Publik)" --> GAS["Google Apps Script Web App"]
    FE -- "POST (Form Layanan)" --> GAS
    GAS -- "Allowlist: Pengumuman, Jadwal" --> PUB[("Google Sheets: Tab Publik")]
    GAS -- "Write-Only: Tambah Baris" --> PRIV[("Google Sheets: Pengajuan_Warga")]
    P["Pengurus RT (HP/Laptop)"] -- "Edit & Pantau (Login Google)" --> PUB
    P -- "Tindak Lanjut (Login Google)" --> PRIV
```

### Alur Utama Warga
1. **Cek Pengumuman:** Warga membuka website → Beranda otomatis memuat pengumuman berstatus `aktif` (menampilkan penanda khusus untuk yang disematkan) → Warga mengetuk kartu untuk membaca detail.
2. **Cek Jadwal / Giliran Ronda:** Warga pindah ke menu **Jadwal** → Memilih sub-tab **Agenda Kegiatan** atau **Jadwal Ronda** → Menyaring berdasarkan hari/blok untuk melihat petugas & catatan.
3. **Ajukan Surat / Kirim Laporan:** Warga membuka menu **Layanan Warga** → Memilih kategori (`Surat Pengantar` atau `Laporan`) → Mengisi form wajib → Menekan **Kirim** → Sistem memvalidasi, mengirim ke `doPost`, menerima `ref_id` → Menampilkan bukti pengiriman (plus tombol opsional membuka WhatsApp pengurus dengan pesan ringkas tanpa memuat data sensitif berlebihan).

### Alur Utama Pengurus
1. **Publikasi Pengumuman/Jadwal:** Pengurus membuka Google Sheets di HP/laptop → Menambah/mengedit baris di tab `Pengumuman` atau `Jadwal` → Mengatur `status` menjadi `aktif` (atau `arsip` untuk menyembunyikan tanpa menghapus riwayat).
2. **Menindaklanjuti Pengajuan:** Pengurus membuka tab `Pengajuan_Warga` → Melihat baris baru berstatus `baru` → Menghubungi warga via WhatsApp/tatap muka → Mengubah kolom `status` (`diproses` / `selesai` / `ditolak`) dan mengisi `catatan_pengurus`.

---

## 5. Struktur Tab & Kolom Google Sheets

Semua nama tab dan nama header kolom di **baris 1** bersifat **persis (case-sensitive)** agar mudah dipetakan oleh Apps Script maupun frontend.

> **Rekomendasi Arsitektur Baca:** Gunakan **Google Apps Script Web App (`doGet`)** sebagai satu-satunya pintu baca data publik, sehingga file Google Sheets itu sendiri **tetap disetel Restricted (tidak perlu di-publish ke web)**. Hal ini mencegah risiko salah publikasi tab privat. Opsi *Published CSV* hanya dipakai sebagai fallback untuk tab publik **jika** berada di file spreadsheet terpisah.

### 5.1 Tab `Pengumuman` — Status: **PUBLIK (Read-Only via `doGet`)**

| Nama Kolom (Persis) | Tipe / Format | Wajib | Keterangan | Contoh 1 Baris Isi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | Teks unik | Ya | Identifier baris | `PGM-001` |
| `tanggal` | `YYYY-MM-DD` | Ya | Tanggal pengumuman | `2026-12-26` |
| `judul` | Teks singkat | Ya | Judul pengumuman | `Kerja Bakti Pembersihan Saluran Air` |
| `kategori` | Enum | Ya | `Umum` / `Kegiatan` / `Keamanan` / `Penting` | `Kegiatan` |
| `isi` | Teks panjang | Ya | Konten lengkap (mendukung baris baru) | `Diimbau seluruh warga membawa alat kebersihan masing-masing. Titik kumpul di depan rumah Pak RT pukul 07.00 WIB.` |
| `disematkan` | Boolean teks | Tidak | `YA` atau `TIDAK` (tampil paling atas) | `YA` |
| `status` | Enum | Ya | `aktif` (tampil) / `arsip` (disembunyikan) | `aktif` |
| `penulis` | Teks | Tidak | Jabatan/nama pengurus | `Sekretaris RT` |

### 5.2 Tab `Jadwal` — Status: **PUBLIK (Read-Only via `doGet`)**

Satu tab digunakan untuk kedua jenis jadwal agar pengelolaan oleh pengurus tetap ringkas, dibedakan lewat kolom `tipe`.

| Nama Kolom (Persis) | Tipe / Format | Wajib | Keterangan | Contoh Baris 1 (`kegiatan`) | Contoh Baris 2 (`ronda`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | Teks unik | Ya | Identifier baris | `JDW-001` | `RND-001` |
| `tipe` | Enum | Ya | `kegiatan` atau `ronda` | `kegiatan` | `ronda` |
| `judul_atau_blok` | Teks | Ya | Nama agenda (kegiatan) atau Blok/Gang (ronda) | `Rapat Rutin Bulanan RT` | `Blok A (Gang Melati)` |
| `hari_atau_tanggal` | Teks / `YYYY-MM-DD` | Ya | Tanggal (`YYYY-MM-DD`) untuk `kegiatan`, nama hari (`Senin`–`Minggu`) untuk `ronda` | `2027-01-03` | `Senin` |
| `waktu` | Teks | Ya | Jam pelaksanaan | `19.30 - 21.00 WIB` | `22.00 - 04.00 WIB` |
| `lokasi_atau_pos` | Teks | Tidak | Lokasi rapat / titik pos ronda | `Rumah Ketua RT` | `Pos Kamling Blok A` |
| `petugas_atau_pj` | Teks | Tidak | Daftar petugas (pisahkan koma) atau PJ | `Pengurus RT` | `Bpk. Budi, Bpk. Slamet, Sdr. Andi` |
| `catatan` | Teks | Tidak | Keterangan tambahan | `Membahas rencana kerja bakti Januari` | `Membawa kentongan/senter` |
| `status` | Enum | Ya | `aktif` / `selesai` / `arsip` | `aktif` | `aktif` |

### 5.3 Tab `Pengajuan_Warga` — Status: **PRIVAT (Write-Only via `doPost`, DILARANG diekspos `doGet`)**

| Nama Kolom (Persis) | Tipe / Format | Sumber | Keterangan | Contoh 1 Baris Isi |
| :--- | :--- | :--- | :--- | :--- |
| `ref_id` | Teks unik | Diisi server (`doPost`) | Kode tiket referensi warga | `REQ-20261226-A7K2` |
| `timestamp` | ISO-8601 WIB | Diisi server (`doPost`) | Waktu data diterima | `2026-12-26T19:35:00+07:00` |
| `jenis_layanan` | Enum | Form warga | `surat_pengantar` atau `laporan` | `surat_pengantar` |
| `nama_lengkap` | Teks | Form warga | Nama lengkap pemohon/pelapor | `Siti Rahmawati` |
| `no_wa` | Teks (`'08...`) | Form warga | Nomor WhatsApp aktif (disimpan sebagai teks) | `'081234567890` |
| `alamat_blok` | Teks | Form warga | Nomor rumah / gang / blok di RT 006 | `Blok B No. 12` |
| `keperluan_atau_kategori` | Teks | Form warga | Jenis surat (e.g., Domisili, SKTM, Pengantar KTP) atau kategori laporan (Kebersihan, Lampu Jalan, Keamanan, Lainnya) | `Pengantar Perpanjangan KTP` |
| `keterangan` | Teks panjang | Form warga | Detail kebutuhan surat atau kronologi singkat laporan | `Untuk pengajuan ke kantor kecamatan hari Senin.` |
| `status` | Enum | Diisi server (`baru`), diubah Pengurus | `baru` / `diproses` / `selesai` / `ditolak` | `baru` |
| `catatan_pengurus` | Teks | Diisi manual Pengurus | Catatan tindak lanjut internal | `Dikonfirmasi via WA, ambil surat pukul 19.00` |

> *Catatan Kolom Opsional:* Jika **NIK** memang diwajibkan untuk surat pengantar, tambahkan kolom `nik` hanya bila sudah disetujui pengurus (lihat Pertanyaan #2).

---

## 6. Kontrak Integrasi Google Apps Script

Web App di-deploy dengan setelan: **Execute as: `Me` (pemilik spreadsheet)** dan **Who has access: `Anyone`**.

> **Catatan Teknis Penting (Untuk Vibe Coding):**
> - Apps Script `ContentService` mengembalikan HTTP `200` (melalui redirect) baik sukses maupun gagal. Oleh karena itu, frontend wajib membaca field boolean `ok` di dalam body JSON.
> - Request `POST` dari browser ke Apps Script sebaiknya dikirim dengan header `Content-Type: text/plain;charset=utf-8` berisi JSON string agar tidak terblokir CORS preflight (`OPTIONS`).
> - `doPost` wajib menggunakan mekanisme penguncian penulisan baris (concurrent-safe lock) agar dua pengiriman bersamaan tidak saling menimpa.

### 6.1 Endpoint `GET` (`doGet`) — Baca Data Publik

- **Query Parameter:** `resource` dengan **strict allowlist**:
  - `?resource=pengumuman` → hanya baris tab `Pengumuman` dengan `status === "aktif"`
  - `?resource=jadwal` → hanya baris tab `Jadwal` dengan `status === "aktif"`
  - `?resource=all` → gabungan keduanya dalam satu request (mengurangi jumlah request saat load awal)
- **Nilai selain allowlist** (misalnya `?resource=Pengajuan_Warga`): **wajib ditolak** dengan respons error JSON.

**Contoh Respons Sukses (`GET ?resource=all`):**
```json
{
  "ok": true,
  "updated_at": "2026-12-26T19:30:00+07:00",
  "data": {
    "pengumuman": [
      {
        "id": "PGM-001",
        "tanggal": "2026-12-26",
        "judul": "Kerja Bakti Pembersihan Saluran Air",
        "kategori": "Kegiatan",
        "isi": "Diimbau seluruh warga membawa alat kebersihan masing-masing.",
        "disematkan": true,
        "penulis": "Sekretaris RT"
      }
    ],
    "jadwal": [
      {
        "id": "JDW-001",
        "tipe": "kegiatan",
        "judul_atau_blok": "Rapat Rutin Bulanan RT",
        "hari_atau_tanggal": "2027-01-03",
        "waktu": "19.30 - 21.00 WIB",
        "lokasi_atau_pos": "Rumah Ketua RT",
        "petugas_atau_pj": "Pengurus RT",
        "catatan": "Membahas rencana kerja bakti Januari"
      }
    ]
  }
}
```

**Contoh Respons Ditolak (`GET ?resource=Pengajuan_Warga`):**
```json
{
  "ok": false,
  "code": "FORBIDDEN_RESOURCE",
  "message": "Resource tidak tersedia untuk akses publik."
}
```

### 6.2 Endpoint `POST` (`doPost`) — Kirim Layanan Warga

**Request Body (JSON string dikirim sebagai `text/plain;charset=utf-8`):**
```json
{
  "jenis_layanan": "surat_pengantar",
  "nama_lengkap": "Siti Rahmawati",
  "no_wa": "081234567890",
  "alamat_blok": "Blok B No. 12",
  "keperluan_atau_kategori": "Pengantar Perpanjangan KTP",
  "keterangan": "Untuk pengajuan ke kantor kecamatan hari Senin.",
  "website_hp": ""
}
```
*(Field `website_hp` adalah honeypot anti-spam: tersembunyi di UI, wajib kosong.)*

**Aturan Validasi Server (`doPost`):**
1. Jika `website_hp` tidak kosong → tolak diam-diam / kembalikan status ditolak tanpa menulis ke spreadsheet.
2. `jenis_layanan` wajib salah satu dari `surat_pengantar` atau `laporan`.
3. Field wajib (`nama_lengkap`, `no_wa`, `alamat_blok`, `keperluan_atau_kategori`, `keterangan`) tidak boleh kosong setelah di-trim.
4. Batas panjang karakter wajar (mis. `nama_lengkap` ≤ 100, `no_wa` 8–16 digit, `alamat_blok` ≤ 100, `keterangan` ≤ 1000).
5. Server menghasilkan `ref_id`, `timestamp` (zona waktu `Asia/Jakarta`), dan memaksa `status` = `baru` (mengabaikan nilai `status` jika disisipkan dari client).
6. Sanitasi formula injection sebelum menulis ke sel (lihat Bagian 8).

**Contoh Respons Sukses:**
```json
{
  "ok": true,
  "ref_id": "REQ-20261226-A7K2",
  "message": "Pengajuan berhasil diterima oleh pengurus RT. 006 RW. 001."
}
```

**Contoh Respons Gagal Validasi:**
```json
{
  "ok": false,
  "code": "VALIDATION_ERROR",
  "message": "Nomor WhatsApp tidak valid atau ada kolom wajib yang belum diisi."
}
```

---

## 7. Acceptance Criteria per Fitur Utama

### A. Halaman Beranda (Profil, Kontak Pengurus, Pengumuman)
- [ ] Menampilkan identitas resmi: **RT. 006 RW. 001, Kel. Tritih Lor, Kec. Jeruklegi, Kab. Cilacap**.
- [ ] Menampilkan minimal profil singkat RT dan daftar kontak pengurus (Ketua, Sekretaris, Bendahara) dengan tombol klik-ke-WhatsApp (`https://wa.me/...`).
- [ ] Pengumuman diambil dinamis dari `doGet`, hanya menampilkan baris berstatus `aktif`.
- [ ] Pengumuman dengan `disematkan = YA` selalu muncul di urutan paling atas, diikuti urutan `tanggal` terbaru.
- [ ] Memiliki indikator loading, *empty state* jika belum ada pengumuman aktif, dan pesan error ramah + tombol **Muat Ulang** jika koneksi gagal.
- [ ] Tidak mengeksekusi HTML mentah dari teks Google Sheets (semua konten dirender sebagai teks aman).

### B. Jadwal Kegiatan & Ronda
- [ ] Tersedia pemisahan jelas antara **Agenda Kegiatan** (`tipe = kegiatan`) dan **Jadwal Ronda** (`tipe = ronda`).
- [ ] Jadwal ronda dapat dilihat/disaring berdasarkan hari atau kata kunci blok/nama petugas.
- [ ] Hanya menampilkan baris berstatus `aktif`.
- [ ] Tampilan tetap terbaca rapi tanpa horizontal scroll berlebihan di layar HP (lebar 360px).

### C. Layanan Warga (Form Pengajuan Surat & Laporan)
- [ ] Pengguna dapat memilih jenis layanan (`Surat Pengantar` atau `Laporan / Pengaduan`) dan opsi dropdown `keperluan_atau_kategori` otomatis menyesuaikan.
- [ ] Validasi client-side berjalan sebelum kirim (kolom wajib, format nomor WA angka saja/awalan `08` atau `62`, batas karakter).
- [ ] Tombol **Kirim** terkunci sementara (*loading state*) selama proses request berlangsung agar tidak terjadi duplikasi pengiriman.
- [ ] Saat sukses (`ok: true`), form direset dan menampilkan **Nomor Referensi (`ref_id`)** serta tombol opsional untuk menyalin kode referensi atau menghubungi pengurus via WA.
- [ ] Saat gagal (`ok: false` atau network error), data yang sudah diketik warga **tidak hilang** dan tampil pesan error yang jelas.
- [ ] Data yang terkirim **tidak pernah ditampilkan kembali** di halaman mana pun pada website publik.

### D. Kesiapan Umum & Mobile-First
- [ ] Navigasi antar bagian mudah dijangkau satu jempol pada layar HP.
- [ ] Terdapat halaman/catatan ringkas footer dengan identitas wilayah dan kredit operasional sederhana.
- [ ] Tidak ada fitur Out-of-Scope (Kas RT, login, forum, upload file) yang muncul di UI maupun kode.

---

## 8. Aturan Privasi & Keamanan

1. **Isolasi Data Privat (`Pengajuan_Warga`):**
   - File Google Sheets disetel **Restricted** (hanya akun Google Pengurus RT & pemilik script yang punya akses lihat/edit). **Jangan** aktifkan *"Anyone with the link"* maupun *"Publish to web"* pada spreadsheet utama.
   - `doGet` wajib menggunakan **allowlist** (`Pengumuman`, `Jadwal`). Tidak boleh ada parameter dinamis bebas yang langsung diteruskan ke `getSheetByName()`.
   - `doPost` bersifat *write-only* (hanya mengembalikan `ref_id` dan pesan status, tidak pernah mengembalikan daftar baris atau data warga lain).
2. **Minimalisasi Data Pribadi (PII):**
   - Hanya kumpulkan data yang benar-benar dibutuhkan pengurus untuk menghubungi & memproses layanan (`nama_lengkap`, `no_wa`, `alamat_blok`, keperluan/keterangan).
   - Hindari menampilkan daftar NIK/alamat lengkap/nomor HP warga di tab publik (termasuk di kolom `petugas_atau_pj` pada jadwal ronda — cukup nama panggilan/lengkap tanpa nomor HP).
   - Sertakan keterangan singkat di bawah tombol kirim form: *"Data Anda hanya dapat dilihat oleh pengurus RT. 006 RW. 001 untuk keperluan layanan warga."*
3. **Pencegahan XSS & Formula Injection:**
   - **Di Frontend:** Render semua string dari Google Sheets menggunakan teks aman (`textContent` / escaping), **bukan** menyisipkan raw HTML (`innerHTML` langsung dari data sheet).
   - **Di Server (`doPost`):** Jika input warga diawali karakter `=`, `+`, `-`, `@`, tab, atau carriage return, awali dengan tanda kutip tunggal (`'`) sebelum ditulis ke sel Google Sheets agar tidak dieksekusi sebagai formula.
   - Simpan `no_wa` sebagai teks (prefix `'`) agar angka `0` di depan tidak terpotong.
4. **Anti-Spam Dasar:**
   - Sertakan field honeypot tersembunyi pada form + jeda cooldown minimal (mis. 30 detik) di sisi client + validasi panjang input di server.
5. **Pengendalian Akses URL Script:**
   - URL endpoint Web App disimpan di satu file konfigurasi frontend. Jika terjadi penyalahgunaan/spam masif, admin dapat membuat deployment Web App baru dan menonaktifkan deployment lama.

---

## 9. Rencana Tahapan Build (Vertical Slice)

Pendekatan *vertical slice* memastikan setiap tahap menghasilkan bagian yang langsung bisa diuji end-to-end:

| Tahap | Fokus Deliverable | Kriteria Selesai (Done) |
| :--- | :--- | :--- |
| **Slice 0 — Setup Data & Kontrak** | Buat Google Sheets dengan 3 tab (`Pengumuman`, `Jadwal`, `Pengajuan_Warga`) sesuai header Bagian 5 + isi data contoh (dummy). Verifikasi setelan berbagi tetap **Restricted**. | Spreadsheet siap dengan 2–3 baris contoh per tab publik & header tab privat sesuai persis. |
| **Slice 1 — Backend Bridge (`doGet` & `doPost`)** | Deploy Google Apps Script Web App (`doGet` dengan allowlist publik + `doPost` write-only dengan validasi, sanitasi formula, dan lock). | Uji URL `doGet?resource=all` mengembalikan JSON benar, `doGet?resource=Pengajuan_Warga` ditolak, dan uji `POST` menambah baris baru di `Pengajuan_Warga`. |
| **Slice 2 — Shell UI & Halaman Beranda** | Buat kerangka HTML/Tailwind/JS mobile-first, navigasi, identitas RT. 006 RW. 001, profil, kontak pengurus, dan integrasi list **Pengumuman** dari `doGet` (termasuk loading/empty/error state). | Beranda tampil rapi di HP (360px) & desktop, pengumuman dari Sheets tampil otomatis saat refresh. |
| **Slice 3 — Jadwal Kegiatan & Ronda** | Tambah halaman/view **Jadwal** dengan toggle Agenda Kegiatan vs Jadwal Ronda serta filter hari/blok menggunakan data `jadwal` dari `doGet`. | Filter berfungsi akurat dan perubahan baris di Sheets langsung tercermin di UI. |
| **Slice 4 — Layanan Warga End-to-End** | Tambah form dinamis (`Surat Pengantar` / `Laporan`), validasi client, honeypot, loading lock, integrasi `doPost`, layar sukses berisi `ref_id`, dan tombol opsional WA pengurus. | Submit dari website menambah baris rapi di `Pengajuan_Warga` dan tidak tampil di mana pun di frontend. |
| **Slice 5 — Uji Keamanan, QA & Deploy** | Uji XSS/formula injection dengan teks uji, cek responsivitas HP, cek kecepatan muat, hapus data dummy, isi data asli RT, lalu deploy ke Vercel / Netlify / GitHub Pages. | URL publik aktif, pengurus sudah dilatih cara edit 3 tab di Google Sheets (via HP/laptop). |

---

## Pertanyaan Klarifikasi Sebelum Finalisasi (Maks. 5)

Mohon konfirmasi hal-hal berikut agar `PRD.md` bisa difinalkan sebelum mulai masuk tahap build:

1. **Profil & Kontak Pengurus:** Apakah data profil singkat RT dan daftar kontak pengurus (nama + nomor WA Ketua/Sekretaris/Bendahara) cukup disimpan **statis di kode frontend** (lebih simpel), atau ingin dikelola juga lewat tab ke-4 di Google Sheets (mis. `Kontak_Pengurus`)?
2. **Kebutuhan NIK pada Surat Pengantar:** Apakah form `Surat Pengantar` perlu meminta **NIK / No. KK**, atau cukup `Nama`, `No. WA`, `Blok/Alamat`, dan `Keperluan` (lalu KTP/KK dibawa saat pengambilan surat demi privasi yang lebih aman)?
3. **Format Wilayah pada Jadwal Ronda:** Di RT. 006 RW. 001, apakah pembagian giliran ronda memang berdasarkan **hari + blok/gang**, atau hanya **berdasarkan hari saja** (atau ada istilah lain seperti *kelompok/regu*)?
4. **Opsi Kirim Konfirmasi WA:** Setelah form berhasil disubmit, apakah perlu menampilkan tombol **"Kirim Konfirmasi ke WA Ketua/Sekretaris"** (agar pengurus langsung sadar ada pengajuan masuk tanpa harus rutin mengecek Google Sheets), dan siapa penerima default-nya?
5. **Status Layanan Warga & Hosting:** Apakah daftar pilihan awal hosting sudah ditentukan (**GitHub Pages / Vercel / Netlify**), dan apakah nama resmi yang ingin dipasang di footer/domain cukup `Portal Warga RT. 006 RW. 001 Tritih Lor`?
