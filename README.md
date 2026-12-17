# LelahKah - Ruang Cerita yang Tenang

LelahKah adalah aplikasi web kesehatan mental untuk membantu pengguna menuliskan isi pikiran mereka secara pribadi, mendapatkan refleksi AI yang empatik, serta menemukan klinik kesehatan mental dan tempat tenang terdekat.

🔗 **Live Demo:** [https://lelahkah.vercel.app/](https://lelahkah.vercel.app/)

## ✨ Fitur Utama

- **Beranda Dinamis (Tamu & Login):**
  - **Mode Tamu:** Sapaan berbasis waktu WIB, ringkasan fitur, carousel klinik terdekat, dan pratinjau peta tempat tenang.
  - **Mode Login:** Menampilkan bagian *Lanjutkan Ceritamu* (catatan terakhir pengguna), *Tempat Tenang Untukmu* (rekomendasi berbasis lokasi GPS pengguna), dan *Temukan Bantuan* (rekomendasi layanan dari `service_catalog` berdasarkan isi catatan atau acak jika belum memiliki catatan, dengan tautan pencarian langsung ke halaman klinik).
- **Catatan Pribadi (`/cerita`):**
  - Rich-text editor berbasis Tiptap dengan format **Bold**, *Italic*, <u>Underline</u>, dan **Highlight** multi-warna pastel (`#FFF2A6`, `#FFDCC8`, `#F8D5E5`, `#CDEEDB`, `#DDD6F5`).
  - Pilihan warna kartu catatan (`orange`, `sage`, `wine`), semat catatan (maksimal 3 catatan), pencarian catatan, serta dukungan mode tamu (`localStorage`) dan sinkronisasi ke Supabase setelah login.
  - **Analisis dengan AI (`/api/insights`):** Refleksi empatik berbasis Groq AI untuk pengguna yang sudah login, dilengkapi deteksi risiko awal (`lib/safety/risk.ts`) dan modal bantuan krisis 24 jam (`CrisisResourcesModal`).
- **Klinik Terdekat (`/klinik` & `/klinik/[id]`):**
  - Pencarian klinik (mendukung parameter `?search=`), filter kota/kabupaten, deteksi lokasi GPS, filter BPJS/IGD, daftar favorit, serta halaman detail klinik.
- **Tempat Tenang Terdekat (`/tempattenang` & `/tempattenang/[id]`):**
  - Peta interaktif berbasis Leaflet (`QuietPlacesMap`) dengan deteksi lokasi live pengguna, filter kota/kabupaten, pencarian, daftar favorit, serta halaman detail dan ulasan tempat tenang.
- **Autentikasi & Admin (`/login`, `/register`, `/admin`):**
  - Login dan registrasi menggunakan Supabase Auth, serta dashboard admin (`/admin`) untuk pengelolaan data lokasi klinik dan tempat tenang.

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router) & React 19
- **Styling & Animasi:** Tailwind CSS v4, Framer Motion, Lucide Icons
- **Editor Teks:** Tiptap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-highlight`, `@tiptap/extension-underline`)
- **Peta:** Leaflet & React Leaflet
- **Database & Auth:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **AI & Validasi:** Groq SDK (`groq-sdk`), Zod
- **Testing & Linting:** Vitest, ESLint
- **Deployment:** Vercel

## 📁 Struktur Proyek

```text
├── app/
│   ├── admin/              # Halaman dashboard admin
│   ├── api/
│   │   ├── insights/       # Endpoint analisis AI & deteksi risiko
│   │   └── notes/          # Endpoint CRUD catatan pribadi
│   ├── auth/confirm/       # Route konfirmasi autentikasi Supabase
│   ├── cerita/             # Halaman catatan pribadi & editor
│   ├── klinik/             # Daftar & detail klinik (`/klinik/[id]`)
│   ├── login/              # Halaman login
│   ├── register/           # Halaman registrasi
│   └── tempattenang/       # Peta, daftar & detail tempat tenang (`/tempattenang/[id]`)
├── components/             # Komponen UI (Navbar, Home, Cerita, Klinik, TempatTenang, Map, Auth, Editor)
├── lib/
│   ├── ai/                 # Utilitas pembatasan panjang & format insight AI
│   ├── queries/            # Query Supabase untuk klinik, service_catalog, dan tempat tenang
│   ├── safety/             # Aturan deteksi risiko & daftar kontak krisis
│   └── supabase/           # Client/server helper Supabase
└── public/                 # Aset gambar & ikon statis
```

## 🚀 Menjalankan Proyek Secara Lokal

1. **Clone repositori ini**

   ```bash
   git clone https://github.com/dvibnu/LelahKah.git
   cd LelahKah
   ```

2. **Install dependensi**

   ```bash
   npm install
   ```

3. **Konfigurasi Environment Variables**

   Buat file `.env.local` pada root proyek dan isi variabel berikut:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   GROQ_API_KEY=your_groq_api_key
   GROQ_MODEL=openai/gpt-oss-20b
   ```

4. **Jalankan server pengembangan**

   ```bash
   npm run dev
   ```

   Buka [http://localhost:3000](http://localhost:3000) di browser.

## 📜 Skrip Tersedia

- `npm run dev` — Menjalankan server pengembangan Next.js
- `npm run build` — Membangun aplikasi untuk produksi
- `npm run start` — Menjalankan hasil build produksi
- `npm run lint` — Menjalankan ESLint
- `npm test` — Menjalankan unit test dengan Vitest
