import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ServiceWorkerRegister from "./service-worker-register";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://nisgs-art-portal.vercel.app"),
  title: "NISGS ART Portal",
  verification: {
    google: "xRIt-NikOaHcTSuSQR-6EpCudG82wsEpmn7B-brwOc4",
  },
  keywords: [
    "NISGS ART",
    "NISGS UNILAG",
    "UNILAG Surveying and Geo-informatics",
    "Academic Research Team",
    "NISGS ART app",
  ],
  openGraph: {
    title: "NISGS ART Portal",
    description:
      "Academic resource centre for Surveying and Geo-informatics students at the University of Lagos.",
    url: "/",
    siteName: "NISGS ART Portal",
    images: ["/icons/icon-512.png"],
    type: "website",
  },
  description:
    "Academic Research Team portal for NISGS UNILAG Chapter: academic materials, executives and student spotlight.",
  applicationName: "NISGS ART",
  appleWebApp: {
    capable: true,
    title: "NISGS ART",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#14532d",
  // Lets the phone tab bar sit above the gesture area on edge-to-edge screens.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
