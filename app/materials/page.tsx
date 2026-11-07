
import Link from "next/link";

export default function MaterialsPage() {
  return (
    <main className="min-h-screen bg-gray-100">
      <header className="bg-green-950 text-white px-6 py-8">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-3xl font-bold">
            Academic Materials
          </h1>

          <p className="text-green-200 mt-2">
            Access your departmental learning resources.
          </p>

          <Link
            href="/"
            className="inline-block mt-5 text-white hover:text-green-300"
          >
            ← Back to Home
          </Link>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-6 py-12">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">
          Select Your Curriculum
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/materials/old"
            className="bg-white rounded-xl shadow p-8 border hover:border-green-700 hover:shadow-lg transition"
          >
            <h3 className="text-xl font-bold text-green-900">
              Old Curriculum
            </h3>

            <p className="text-gray-600 mt-3">
              Access academic materials organised under the Old Curriculum.
            </p>

            <p className="text-green-800 font-semibold mt-6">
              View Materials →
            </p>
          </Link>

          <Link
            href="/materials/new"
            className="bg-white rounded-xl shadow p-8 border hover:border-green-700 hover:shadow-lg transition"
          >
            <h3 className="text-xl font-bold text-green-900">
              New Curriculum
            </h3>

            <p className="text-gray-600 mt-3">
              Access academic materials organised under the New Curriculum.
            </p>

            <p className="text-green-800 font-semibold mt-6">
              View Materials →
            </p>
          </Link>
        </div>
      </section>
    </main>
  );
}
