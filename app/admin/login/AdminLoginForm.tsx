"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error === "wrong_password" ? "Falsches Passwort." : "Anmeldung fehlgeschlagen.");
        setLoading(false);
        return;
      }
      const back = searchParams?.get("back") ?? "/admin";
      const safeBack = back.startsWith("/admin") ? back : "/admin";
      router.push(safeBack);
      router.refresh();
    } catch {
      setError("Verbindung fehlgeschlagen.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-3xl border border-royal-700/10 bg-white p-8 shadow-plate"
    >
      <label className="grid gap-1.5">
        <span className="text-[12px] font-medium text-neutral-700">Passwort</span>
        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            required
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-royal-700/15 bg-white px-4 py-2.5 pr-12 text-[14px] outline-none focus:border-gold-400"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Passwort verbergen" : "Passwort anzeigen"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-neutral-500 transition hover:text-royal-800"
          >
            {showPassword ? (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M3 3l18 18" />
                <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" />
                <path d="M9.88 5.09A10.7 10.7 0 0 1 12 5c6 0 10 7 10 7a18.5 18.5 0 0 1-3.22 4.31" />
                <path d="M6.61 6.61A18.5 18.5 0 0 0 2 12s4 7 10 7a10.7 10.7 0 0 0 5.17-1.39" />
              </svg>
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </label>
      {error && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">
          {error}
        </div>
      )}
      <button
        type="submit"
        disabled={loading}
        className="btn-primary mt-6 w-full disabled:opacity-60"
      >
        {loading ? "Anmelden …" : "Anmelden"}
      </button>
    </form>
  );
}
