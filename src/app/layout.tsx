import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { headers } from "next/headers";
import { LinkVaultProvider } from "@/lib/store";
import { LockProvider } from "@/lib/lock";
import { getLockState } from "@/lib/auth";
import { AuthGate } from "@/components/AuthGate";
import { LockScreen } from "@/components/LockScreen";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LinkVault — Personal Link Organizer",
  description:
    "Simpan, kategorikan, dan lacak link dari berbagai sumber agar tersusun rapi dan mudah dibuka kembali.",
};

// Apply saved theme before paint to avoid a flash of the wrong theme
const themeInit = `
(function(){
  try {
    var t = localStorage.getItem('linkvault:theme');
    if (!t) t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    if (t === 'dark') document.documentElement.classList.add('dark');
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Kunci better-auth: selama belum login, aplikasi (dan data di browser) tidak dimuat.
  const lock = await getLockState(await headers());
  const app = (
    <LinkVaultProvider>
      <AuthGate>{children}</AuthGate>
    </LinkVaultProvider>
  );

  let body: React.ReactNode;
  if (!lock.enabled) body = app;
  else if (!lock.user) body = <LockScreen />;
  else if (!lock.allowed) body = <LockScreen deniedEmail={lock.user.email} />;
  else body = <LockProvider user={lock.user}>{app}</LockProvider>;

  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="min-h-full font-sans">{body}</body>
    </html>
  );
}
