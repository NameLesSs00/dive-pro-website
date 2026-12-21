import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WhatsAppFloatingButton from "@/components/WhatsAppFloatingButton";
import Providers from "@/app/providers";
import PublicMotionShell from "@/app/PublicMotionShell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Dive Pro - Premium Diving Equipment",
  description: "Passionate about diving since 1995, providing trusted diving equipment and expert knowledge for divers of all experience levels.",
  authors: [{ name: "Tech Gear solutions", url: "https://tech-gear.net/" }],
  publisher: "Tech Gear solutions",
  other: {
    designer: "Tech Gear solutions",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-white">
        <Header />
        <Providers>
          <PublicMotionShell>{children}</PublicMotionShell>
        </Providers>
        <Footer />
        <WhatsAppFloatingButton />
      </body>
    </html>
  );
}
