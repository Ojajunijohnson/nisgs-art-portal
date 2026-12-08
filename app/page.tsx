
"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      setIsLoggedIn(!!session);
      setAuthLoading(false);
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
      setAuthLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    setLoggingOut(false);

    if (error) {
      alert("Unable to log out. Please try again.");
      return;
    }

    setIsLoggedIn(false);
    window.location.href = "/";
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      {/* Navigation */}
      <nav className="bg-green-950 text-white px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Image
              src="/nisgs-logo.png"
              alt="NISGS ART Logo"
              width={55}
              height={55}
              className="w-[55px] h-[55px] object-contain shrink-0"
              priority
            />

            <div>
              <h1 className="text-xl font-bold tracking-wide">
                NISGS ART
              </h1>
              <p className="text-xs text-green-200">
                UNILAG CHAPTER
              </p>
            </div>
          </div>

          <div className="flex gap-3 md:gap-7 items-center text-sm">
            <div className="hidden md:flex gap-7 items-center">
              <a href="#home">Home</a>
              <a href="#materials">Materials</a>
              <a href="#executives">Executives</a>
              <a href="#spotlight">Spotlight</a>
            </div>

            {!authLoading && (
              <>
                {!isLoggedIn ? (
                  <>
                    <a
                      href="/login"
                      className="bg-white text-green-950 px-4 md:px-5 py-2 rounded-lg font-semibold"
                    >
                      Student Login
                    </a>

                    <a
                      href="/signup"
                      className="bg-green-500 hover:bg-green-400 text-white px-4 md:px-5 py-2 rounded-lg font-semibold"
                    >
                      Sign Up
                    </a>
                  </>
                ) : (
                  <>
                    <a
                      href="/account"
                      className="border border-green-300 text-white px-4 md:px-5 py-2 rounded-lg font-semibold"
                    >
                      My Account
                    </a>

                    <button
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className="bg-white text-green-950 px-4 md:px-5 py-2 rounded-lg font-semibold disabled:opacity-50"
                    >
                      {loggingOut ? "Logging Out..." : "Logout"}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="home" className="bg-green-950 text-white px-6 py-24">
        <div className="max-w-7xl mx-auto">
          <p className="text-green-300 font-semibold mb-4 tracking-widest">
            ACADEMIC RESEARCH TEAM
          </p>

          <h2 className="text-4xl md:text-6xl font-bold max-w-3xl leading-tight">
            Learn. Research.
            <span className="text-green-300"> Share.</span>
          </h2>

          <p className="mt-6 text-green-100 max-w-xl text-lg leading-relaxed">
            Your academic resource centre for Surveying and
            Geo-informatics students at the University of Lagos.
            Access learning materials, share knowledge and grow
            together.
          </p>

          <div className="flex flex-wrap gap-4 mt-9">
            {!authLoading && !isLoggedIn && (
              <a
                href="/signup"
                className="bg-white text-green-950 px-7 py-3 rounded-lg font-bold hover:bg-green-100"
              >
                Get Started →
              </a>
            )}

            <a
              href="#materials"
              className="border border-green-300 px-7 py-3 rounded-lg font-semibold hover:bg-green-900"
            >
              Explore Materials
            </a>

            <a
              href="/download"
              className="bg-green-500 hover:bg-green-400 text-white px-7 py-3 rounded-lg font-bold"
            >
              📱 Get the App
            </a>
          </div>
        </div>
      </section>

      {/* Welcome */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-green-700 font-bold text-sm tracking-widest">
            WELCOME TO NISGS ART
          </p>

          <h2 className="text-3xl font-bold mt-3">
            Your Academic Community
          </h2>

          <p className="text-slate-600 mt-4 leading-relaxed">
            A central platform created to help students access
            academic resources, exchange knowledge and stay
            connected with the Academic Research Team.
          </p>
        </div>
      </section>

      {/* Academic Materials */}
      <section id="materials" className="bg-white px-6 py-16">
        <div className="max-w-7xl mx-auto">
          <div className="mb-10">
            <p className="text-green-700 font-bold text-sm">
              RESOURCE CENTRE
            </p>
            <h2 className="text-3xl font-bold mt-2">
              Academic Materials
            </h2>
            <p className="text-slate-600 mt-2">
              Find learning resources based on your curriculum.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-7">
            <div className="border border-slate-200 rounded-2xl p-8 hover:shadow-lg transition">
              <div className="text-4xl mb-5">📚</div>
              <h3 className="text-2xl font-bold">Old Curriculum</h3>
              <p className="text-slate-600 mt-3 leading-relaxed">
                Access past questions, lecture notes,
                textbooks and other academic resources
                for students under the old curriculum.
              </p>
              <a
                href="/materials/old"
                className="inline-block mt-7 bg-green-900 text-white px-6 py-3 rounded-lg font-semibold"
              >
                Explore Materials →
              </a>
            </div>

            <div className="border border-slate-200 rounded-2xl p-8 hover:shadow-lg transition">
              <div className="text-4xl mb-5">🎓</div>
              <h3 className="text-2xl font-bold">New Curriculum</h3>
              <p className="text-slate-600 mt-3 leading-relaxed">
                Explore lecture materials, study guides,
                past questions and resources for students
                under the new curriculum.
              </p>
              <a
                href="/materials/new"
                className="inline-block mt-7 bg-green-900 text-white px-6 py-3 rounded-lg font-semibold"
              >
                Explore Materials →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Executives */}
      <section id="executives" className="max-w-7xl mx-auto px-6 py-16">
        <div className="bg-green-50 border border-green-100 rounded-2xl p-9">
          <p className="text-green-700 font-bold text-sm">LEADERSHIP</p>
          <h2 className="text-3xl font-bold mt-3">
            Meet the ART Executives
          </h2>
          <p className="text-slate-600 mt-4 max-w-2xl leading-relaxed">
            Get to know the individuals responsible for
            coordinating the Academic Research Team and
            supporting academic development.
          </p>
          <a
            href="/executives"
            className="inline-block mt-6 bg-green-900 text-white px-6 py-3 rounded-lg font-semibold"
          >
            Meet the Team →
          </a>
        </div>
      </section>

      {/* Spotlight */}
      <section id="spotlight" className="bg-white px-6 py-16">
        <div className="max-w-7xl mx-auto text-center">
          <p className="text-green-700 font-bold text-sm">
            RECOGNITION & UPDATES
          </p>
          <h2 className="text-3xl font-bold mt-3">ART Spotlight</h2>
          <p className="text-slate-600 mt-4 max-w-xl mx-auto">
            Celebrating student achievements, outstanding
            contributions, research and important announcements.
          </p>
          <a
            href="/spotlight"
            className="inline-block mt-7 border border-green-900 text-green-900 px-7 py-3 rounded-lg font-semibold"
          >
            View Spotlight →
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-green-950 text-white px-6 py-10">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-xl font-bold">NISGS ART</h2>
          <p className="text-green-200 text-sm mt-2">
            Academic Research Team | UNILAG Chapter
          </p>
          <div className="flex justify-center gap-6 mt-5">
            <a
              href="/download"
              className="text-green-200 text-sm hover:text-white underline"
            >
              Download the App
            </a>
            <a
              href="/privacy"
              className="text-green-200 text-sm hover:text-white underline"
            >
              Privacy Policy
            </a>
          </div>
          <p className="text-green-300 text-xs mt-4">
            © 2026 NISGS ART. All rights reserved.
          </p>
        </div>
      </footer>

    </main>
  );
}
