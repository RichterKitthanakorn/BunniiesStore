import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai, Prompt } from "next/font/google";
import { FloatingLinePopup } from "@/components/FloatingLinePopup";
import "./globals.css";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-thai",
  display: "swap",
});

const prompt = Prompt({
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-prompt",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bunniies Store | รวมเครดิต รีวิวการขายจริง 100%",
  description:
    "รวมเครดิตและหลักฐานการให้บริการจริงของร้าน Bunniies Store — แลกเงินธนาคารไปทรูมันนี่วอเลต จำนำไอคราว แลกสินเชื่อ และขายสินค้า",
  icons: {
    icon: "/bunniies-logo.jpg",
    apple: "/bunniies-logo.jpg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#fffaf8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${notoSansThai.variable} ${prompt.variable}`}>
      <body className="min-h-screen antialiased selection:bg-rose-200 selection:text-rose-950">
        {children}
        <FloatingLinePopup />
      </body>
    </html>
  );
}
