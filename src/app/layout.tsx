import type { Metadata } from "next";
import localFont from "next/font/local";
import { Lekton } from "next/font/google";
import "./globals.css";

const openSauceOne = localFont({
  src: [
    {
      path: "./fonts/OpenSauceOne-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/OpenSauceOne-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/OpenSauceOne-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/OpenSauceOne-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-open-sauce",
  display: "swap",
});

const lekton = Lekton({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-lekton",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BBC Micro-ERP",
  description: "BBC Integrated Ecosystem — POS, Inventory, HR & Finance",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body
        className={`${openSauceOne.variable} ${lekton.variable} font-lekton antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
