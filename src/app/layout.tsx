import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AlertProvider } from "@/components/ui/AlertContext";
import SessionProvider from "@/components/SessionProvider";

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
        className={`${openSauceOne.variable} font-sans antialiased`}
      >
        <SessionProvider>
          <AlertProvider>
            {children}
          </AlertProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
