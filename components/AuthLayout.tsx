import Image from "next/image";
import Link from "next/link";

/** Shared frame for sign-in, sign-up and password pages: brand band, logo and a card. */
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="themed relative min-h-dvh bg-bg text-fg">
      <div className="absolute inset-x-0 top-0 h-64 bg-gradient-to-br from-brand-strong to-brand-deep sm:h-72" aria-hidden="true" />

      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-10 pt-8 sm:pt-12">
        <Link href="/" className="mx-auto flex items-center gap-3 text-white">
          <span className="rounded-2xl bg-white/95 p-1.5 shadow-lg">
            <Image src="/nisgs-logo.png" alt="" width={44} height={44} className="h-11 w-11 object-contain" priority />
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-extrabold tracking-wide">NISGS ART</span>
            <span className="block text-[11px] font-semibold tracking-[0.18em] text-green-200">UNILAG CHAPTER</span>
          </span>
        </Link>

        <div className="card mt-8 p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>

        {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  );
}
