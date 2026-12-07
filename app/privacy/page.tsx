import type { Metadata } from "next";
import Link from "next/link";

// Public contact for privacy questions and account deletion requests.
const CONTACT_EMAIL = "nisgsart@gmail.com";
const EFFECTIVE_DATE = "7 December 2026";

export const metadata: Metadata = {
  title: "Privacy Policy | NISGS ART Portal",
  description:
    "How the NISGS ART Portal collects, uses and protects your personal information.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold text-green-950">{title}</h2>
      <div className="mt-3 space-y-3 text-slate-700 leading-relaxed">{children}</div>
    </section>
  );
}

export default function PrivacyPolicyPage() {
  const mail = (
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-green-800 font-semibold underline">
      {CONTACT_EMAIL}
    </a>
  );

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white px-6 py-10">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-bold">Privacy Policy</h1>
          <p className="text-green-200 mt-2">Effective {EFFECTIVE_DATE}</p>
          <Link href="/" className="inline-block mt-5 text-white hover:underline">
            ← Back to Home
          </Link>
        </div>
      </header>

      <article className="max-w-3xl mx-auto bg-white px-6 sm:px-10 py-10 my-8 rounded-xl shadow-sm">
        <p className="text-slate-700 leading-relaxed">
          This policy explains how the NISGS ART Portal (&quot;the Portal&quot;, &quot;we&quot;,
          &quot;us&quot;) collects, uses and protects your personal information. The Portal is
          run by the Academic Research Team (ART) of the NISGS UNILAG Chapter for students of
          the Department of Surveying and Geo-informatics, University of Lagos. It covers the
          website at nisgs-art-portal.vercel.app and the NISGS ART apps for Android and
          Windows, which open the same website.
        </p>

        <Section title="1. Information we collect">
          <p>
            <strong>When you create an account:</strong> your full name, matric number,
            department, academic level, email address and password. Your password is stored
            only in encrypted (hashed) form by our authentication provider; we cannot see it.
          </p>
          <p>
            <strong>While you use the Portal:</strong> your account role and verification
            status, and any academic materials you upload (the file, its title, description
            and course), which are linked to your account.
          </p>
          <p>
            <strong>Content published by the team:</strong> names, roles and photos of
            executives, and Spotlight posts, which may include student names, achievements
            and photos.
          </p>
          <p>
            <strong>Technical information:</strong> to keep you signed in, a session token is
            stored on your device. The app also stores some of the Portal&apos;s own files on
            your device so it opens faster and can show an offline screen. Our hosting
            providers keep standard server logs (such as IP address, browser type and time
            of request) for security and to keep the service running.
          </p>
          <p>
            We do <strong>not</strong> use advertising, analytics or tracking cookies, and we do
            not collect your location, contacts, camera, microphone or other device data. A
            file is only read when you choose it yourself to upload.
          </p>
        </Section>

        <Section title="2. How we use your information">
          <ul className="list-disc pl-6 space-y-2">
            <li>To create and manage your account and sign you in.</li>
            <li>
              To confirm that you are a student of the department before giving you access to
              academic materials.
            </li>
            <li>To review, publish and organise the materials you upload.</li>
            <li>To send emails about your account, such as confirmation and password reset.</li>
            <li>To keep the Portal secure and prevent misuse.</li>
          </ul>
          <p>We never sell your personal information or use it for advertising.</p>
        </Section>

        <Section title="3. Who can see your information">
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong>Portal administrators</strong> (members of the Academic Research Team) can
              see your name, matric number, academic level and verification status so they
              can verify accounts and review uploads.
            </li>
            <li>
              <strong>Signed-in students</strong> can see approved materials, the executives
              page and Spotlight posts.
            </li>
            <li>
              <strong>Service providers</strong> who run the Portal for us:{" "}
              <a href="https://supabase.com/privacy" className="text-green-800 underline">
                Supabase
              </a>{" "}
              (accounts, database, file storage and account emails) and{" "}
              <a href="https://vercel.com/legal/privacy-policy" className="text-green-800 underline">
                Vercel
              </a>{" "}
              (website hosting). They process data only to provide their services and may
              store it on servers outside Nigeria.
            </li>
            <li>
              <strong>Authorities</strong>, only if the law requires us to share information.
            </li>
          </ul>
        </Section>

        <Section title="4. How we protect your information">
          <p>
            All connections to the Portal are encrypted (HTTPS). Access to student records and
            uploads is limited to signed-in users with the right permissions, and administrator
            access is restricted to the Academic Research Team. No system is perfectly
            secure, but we take reasonable steps to protect your information.
          </p>
        </Section>

        <Section title="5. How long we keep it">
          <p>
            We keep your account information while your account is active. When you delete your
            account, your profile, sign-in details and any uploads that were not approved are
            deleted immediately. Approved materials stay available to other students but are no
            longer linked to you, unless you ask us to remove them too.
          </p>
        </Section>

        <Section title="6. Your rights and deleting your account">
          <p>
            Under the Nigeria Data Protection Act 2023 and similar laws, you can ask us to see,
            correct or delete your personal information, or to remove materials you uploaded.
          </p>
          <p>
            <strong>To delete your account</strong>, sign in and go to{" "}
            <Link href="/account" className="text-green-800 font-semibold underline">
              My Account
            </Link>
            , then choose <strong>Delete my account</strong>. The deletion happens straight away.
          </p>
          <p>
            If you can&apos;t sign in, email {mail} from the email address you registered with,
            with the subject &quot;Delete my account&quot;. We will confirm and complete the request
            within 30 days.
          </p>
        </Section>

        <Section title="7. Children">
          <p>
            The Portal is intended for university students. It is not directed at children
            under 13, and we do not knowingly collect their information.
          </p>
        </Section>

        <Section title="8. Changes to this policy">
          <p>
            If we change this policy, we will update this page and the effective date above.
            For significant changes, we will let registered users know.
          </p>
        </Section>

        <Section title="9. Contact us">
          <p>
            For any questions about this policy or your information, email {mail}.
          </p>
        </Section>
      </article>
    </main>
  );
}
