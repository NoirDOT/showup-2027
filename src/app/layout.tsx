import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ONEDAY BETTER 2027",
  description:
    "A small-squad fitness accountability app with daily check-ins, weekly goals and streaks.",
  icons: {
    icon: [
      { url: "/icon.png", sizes: "64x64", type: "image/png" },
      { url: "/logo.png", sizes: "256x256", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.json",
  metadataBase: new URL("https://onedaybetter2027.vercel.app"),
  openGraph: {
    title: "ONEDAY BETTER 2027",
    description:
      "A small-squad fitness accountability app with daily check-ins, weekly goals and streaks.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "ONEDAY BETTER 2027 — Show up. Every day. Together.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ONEDAY BETTER 2027",
    description:
      "A small-squad fitness accountability app with daily check-ins, weekly goals and streaks.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('showup-theme');if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}