import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import InstallButton from "./install-button";

const APK_URL = "/downloads/nisgs-art-portal.apk";
const APK_VERSION = "1.0.0";
const APK_SIZE = "3.3 MB";

export const metadata: Metadata = {
  title: "Download the NISGS ART App | Android & Windows",
  description:
    "Download the free NISGS ART Portal app for Android (APK) or install it on Windows. Academic materials, executives and student spotlight for UNILAG Surveying and Geo-informatics students.",
  keywords: [
    "NISGS ART app",
    "NISGS ART Portal",
    "NISGS UNILAG",
    "UNILAG Surveying and Geo-informatics",
    "Academic Research Team",
    "NISGS app download",
  ],
  alternates: { canonical: "/download" },
  openGraph: {
    title: "Download the NISGS ART App",
    description: "Free app for UNILAG Surveying and Geo-informatics students.",
    images: ["/icons/icon-512.png"],
  },
};

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex-none w-8 h-8 rounded-full bg-green-100 text-green-900 font-bold flex items-center justify-center">
        {n}
      </span>
      <span className="text-slate-700 leading-relaxed pt-1">{children}</span>
    </li>
  );
}

export default function DownloadPage() {
  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white px-6 py-12">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
          <Image
            src="/icons/icon-192.png"
            alt="NISGS ART logo"
            width={96}
            height={96}
            className="rounded-2xl bg-white"
            priority
          />
          <div>
            <h1 className="text-3xl font-bold">Get the NISGS ART App</h1>
            <p className="text-green-200 mt-2">
              Academic materials, executives and spotlight, one tap away. Free for
              UNILAG Surveying and Geo-informatics students.
            </p>
            <Link href="/" className="inline-block mt-4 text-white hover:underline">
              ← Back to Home
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <section className="bg-white rounded-xl shadow-sm p-6 sm:p-8">
          <h2 className="text-xl font-bold text-green-950">Android phones</h2>
          <p className="text-slate-600 mt-2 text-sm">
            Version {APK_VERSION} · {APK_SIZE} · Android 7.0 or newer
          </p>

          <a
            href={APK_URL}
            download="NISGS-ART-Portal.apk"
            className="mt-5 inline-flex items-center gap-2 bg-green-800 hover:bg-green-900 text-white font-bold px-6 py-3 rounded-lg"
          >
            ⬇ Download for Android
          </a>

          <ol className="mt-7 space-y-4">
            <Step n={1}>Tap <strong>Download for Android</strong> and wait for it to finish.</Step>
            <Step n={2}>
              Open the downloaded file. If Chrome warns that the file might be harmful, tap{" "}
              <strong>Download anyway</strong>: this happens with any app that is not from the
              Play Store.
            </Step>
            <Step n={3}>
              If your phone says it can&apos;t install apps from this source, tap{" "}
              <strong>Settings</strong>, turn on <strong>Allow from this source</strong>, then go
              back.
            </Step>
            <Step n={4}>
              Tap <strong>Install</strong>. If Play Protect asks, tap{" "}
              <strong>More details → Install anyway</strong>.
            </Step>
            <Step n={5}>Open <strong>NISGS ART</strong> from your home screen and log in.</Step>
          </ol>
        </section>

        <section className="bg-white rounded-xl shadow-sm p-6 sm:p-8">
          <h2 className="text-xl font-bold text-green-950">Windows, Mac and iPhone</h2>
          <p className="text-slate-700 mt-3 leading-relaxed text-sm">
            <strong>Windows or Mac (Chrome or Edge):</strong> click the install icon at the right
            of the address bar, or use the button below. The app opens in its own window and gets
            a desktop shortcut.
          </p>
          <InstallButton />
          <p className="text-slate-700 mt-5 leading-relaxed text-sm">
            <strong>iPhone or iPad (Safari):</strong> tap the <strong>Share</strong> button, then{" "}
            <strong>Add to Home Screen</strong>.
          </p>
        </section>

        <p className="text-center text-xs text-slate-500">
          By installing, you agree to how we handle your information in our{" "}
          <Link href="/privacy" className="text-green-800 font-semibold underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
