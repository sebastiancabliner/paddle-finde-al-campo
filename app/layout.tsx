import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter"
});

export const metadata: Metadata = {
  title: "Paddle finde al Campo",
  description: "Coordinacion premium, simple y divertida para cerrar el finde perfecto.",
  icons: {
    icon: "/logo-paddle-campo.png"
  }
};

export const viewport: Viewport = {
  themeColor: "#07090f"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className="dark">
      <body className={`${inter.variable} bg-ink font-sans text-white antialiased`}>{children}</body>
    </html>
  );
}
