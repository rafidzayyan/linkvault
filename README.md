# LinkVault — Personal Link Organizer (Cloud + Sharing)

Web app untuk **menyimpan, mengkategorikan, dan melacak link** dari berbagai sumber, kini dengan **login Google** dan **sharing antar akun ala Google Sheets**: bagikan vault-mu ke email lain sebagai **Viewer** (lihat isi & history) atau **Editor** (ikut menambah/mengubah), dengan sinkronisasi **realtime**.

## Tech Stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS v4**
- **Supabase** — Postgres + Auth (Google OAuth) + Row Level Security + Realtime
- `@supabase/ssr` untuk sesi berbasis cookie (middleware + server client)
- API route `/api/metadata` untuk auto-fetch judul + favicon

## Model sharing

- Setiap user punya **vault pribadi** (dibuat otomatis saat login pertama).
- Owner bisa mengundang email lain sebagai **viewer** atau **editor** (tabel `vault_members`, dicocokkan lewat email di JWT).
- **Row Level Security** menjamin: hanya owner + member yang bisa membaca; hanya owner + editor yang bisa menulis. Lihat `supabase/schema.sql`.
- Status link (favorit/read/klik) bersifat **vault-level** (dipakai bersama) pada versi ini.

---

## Setup (wajib, sekali saja)

### 1. Buat project Supabase
- Daftar di [supabase.com](https://supabase.com) → **New project** (free tier cukup).
- Catat **Project URL** dan **anon public key** dari **Project Settings → API**.

### 2. Jalankan schema database
- Buka **SQL Editor** di dashboard Supabase → **New query**.
- Salin seluruh isi [`supabase/schema.sql`](supabase/schema.sql) → **Run**. (Aman dijalankan ulang.)

### 3. Aktifkan Login Google
- **Google Cloud Console** → buat **OAuth 2.0 Client ID** (tipe *Web application*).
  - **Authorized redirect URI**: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`
- Di Supabase → **Authentication → Providers → Google**: aktifkan, tempel **Client ID** & **Client Secret**.
- Di Supabase → **Authentication → URL Configuration**:
  - **Site URL**: `http://localhost:3000` (dev) — nanti ganti/ tambah domain Vercel untuk produksi.
  - **Redirect URLs**: tambahkan `http://localhost:3000/**` (dan domain Vercel saat deploy).

### 4. Isi environment variable
```bash
cp .env.local.example .env.local
```
Isi `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public key>
```

> `anon key` memang bersifat publik dan aman dipakai di browser karena semua akses dijaga oleh Row Level Security. **Jangan** pernah menaruh `service_role key` di frontend.

---

## Menjalankan lokal

```bash
npm install
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) → **Masuk dengan Google**.

Jika env belum diisi, app menampilkan layar panduan setup (bukan crash).

## Cara berbagi vault

1. Klik tombol **Bagikan** di header.
2. Masukkan email Gmail tujuan, pilih **Viewer** atau **Editor**, klik **Undang**.
3. Orang tersebut login dengan Google → vault muncul di **pemilih vault** (kiri header). Viewer hanya bisa melihat; editor bisa menambah/mengubah.
4. Ubah peran atau cabut akses kapan saja dari dialog **Bagikan** (khusus owner).

## Deploy ke Vercel

1. Push repo ke GitHub, lalu **Import** di [vercel.com](https://vercel.com).
2. Tambahkan Environment Variables: `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Setelah dapat domain Vercel, tambahkan domain tsb ke **Supabase → Authentication → URL Configuration** (Site URL + Redirect URLs) dan ke **Authorized redirect URI** di Google Cloud (via callback Supabase yang sama).
4. Deploy.

## Struktur

```
supabase/schema.sql              # tabel + helper functions + RLS + realtime
src/
├── middleware.ts                # refresh sesi Supabase tiap request
├── app/
│   ├── auth/callback/route.ts   # tukar OAuth code → sesi
│   ├── api/metadata/route.ts    # auto-fetch judul + favicon
│   ├── layout.tsx               # LinkVaultProvider + AuthGate
│   └── page.tsx                 # render <Dashboard/>
├── components/
│   ├── AuthGate.tsx             # login Google, layar setup, banner impor, toast error
│   ├── ShareModal.tsx           # dialog berbagi (undang/ubah peran/cabut)
│   ├── VaultSwitcher.tsx        # pindah vault + info user + logout
│   └── ...                      # Header, Sidebar, LinkCard, modal, dsb.
└── lib/
    ├── supabase/{client,server}.ts  # Supabase client (browser & server)
    ├── api.ts                   # akses data Supabase (mapping snake_case↔camelCase)
    ├── store.tsx                # context: sesi, vault, CRUD async, realtime, sharing
    ├── storage.ts               # localStorage: tema/view/vault aktif + migrasi data lama
    ├── types.ts                 # Vault, VaultMember, Category, LinkItem
    └── utils.ts
```

## Kunci login (better-auth)

Opsional. Menambahkan layar **Masuk dengan Google** sebelum aplikasi terbuka, tanpa database:
sesi disimpan di cookie terenkripsi. Kunci ini **tidak memindahkan atau mengubah data**: di
mode lokal link tetap di `localStorage` browser, di domain yang sama.

1. **Google Cloud Console** → *APIs & Services → Credentials* → **Create OAuth client ID** (*Web application*).
   - **Authorized redirect URIs**: `https://<domain-app>/api/auth/callback/google`
     (dan `http://localhost:3000/api/auth/callback/google` untuk lokal).
2. Isi Environment Variables (Vercel → *Settings → Environment Variables*, atau `.env.local`):
   - `BETTER_AUTH_SECRET` — string acak ≥ 32 karakter (`openssl rand -base64 32`)
   - `BETTER_AUTH_URL` — mis. `https://linkvault-mu-pink.vercel.app`
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
   - `ALLOWED_EMAILS` — email yang boleh masuk, dipisah koma (kosong = semua akun Google)
3. Redeploy. Kunci aktif bila `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` terisi.

Keluar (menu vault → **Keluar**) hanya menghapus cookie login; link di browser tetap ada.

## Ekspor & impor

Tombol **Ekspor & Impor** (ikon arsip di header):

- **Ekspor** mengunduh semua link + kategori vault aktif sebagai `linkvault-backup-YYYY-MM-DD.json`.
- **Impor** membaca file tersebut dan hanya **menambah**: link dengan URL yang sudah ada dilewati,
  kategori dicocokkan lewat nama (yang belum ada dibuat baru), tidak ada data yang ditimpa atau dihapus.
  Sebelum impor, app menampilkan ringkasan berapa link yang akan ditambahkan.

Cocok untuk cadangan rutin dan memindahkan link ke browser/perangkat lain.

## Migrasi dari versi localStorage lama

Saat login pertama, jika ditemukan data link lama di `localStorage` browser, app menawarkan **impor otomatis** ke vault cloud-mu. Pilih *Impor sekarang* atau *Abaikan*.
