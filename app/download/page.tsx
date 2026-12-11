import type { Metadata } from "next";
import Image from "next/image";
import AppShell from "@/components/AppShell";
import { DownloadIcon } from "@/components/icons";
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
      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-ink">
        {n}
      </span>
      <span className="pt-1 text-sm leading-relaxed text-muted [&_strong]:text-fg">{children}</span>
    </li>
  );
}

export default function DownloadPage() {
  return (
    <AppShell title="Get the app" back="/">
      <div className="mx-auto max-w-3xl space-y-5">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-strong to-brand-deep p-6 text-white shadow-card sm:p-8">
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
            <Image src="/icons/icon-192.png" alt="NISGS ART logo" width={88} height={88} className="rounded-2xl bg-white shadow-lg" priority />
            <div>
              <h1 className="text-2xl font-extrabold sm:text-3xl">NISGS ART on your phone</h1>
              <p className="mt-2 text-sm text-green-100/90">
                Course materials, executives and spotlight, one tap away. Free for UNILAG Surveying and
                Geo-informatics students.
              </p>
            </div>
          </div>
        </section>

        <section className="card p-5 sm:p-7">
          <h2 className="text-lg font-bold">Android phones</h2>
          <p className="mt-1 text-sm text-muted">
            Version {APK_VERSION} · {APK_SIZE} · Android 7.0 or newer
          </p>

          <a
            href={APK_URL}
            download="NISGS-ART-Portal.apk"
            className="btn btn-primary btn-block mt-5 sm:w-auto sm:px-8"
          >
            <DownloadIcon size={20} /> Download for Android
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

        <section className="card p-5 sm:p-7">
          <h2 className="text-lg font-bold">Windows, Mac and iPhone</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted [&_strong]:text-fg">
            <strong>Windows or Mac (Chrome or Edge):</strong> click the install icon at the right
            of the address bar, or use the button below. The app opens in its own window and gets
            a desktop shortcut.
          </p>
          <InstallButton />
          <p className="mt-5 text-sm leading-relaxed text-muted [&_strong]:text-fg">
            <strong>iPhone or iPad (Safari):</strong> tap the <strong>Share</strong> button, then{" "}
            <strong>Add to Home Screen</strong>.
          </p>
        </section>

        <p className="text-center text-xs text-muted">
          By installing, you agree to how we handle your information in our{" "}
          <Link href="/privacy" className="font-semibold text-brand-ink underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </AppShell>
  );
}
