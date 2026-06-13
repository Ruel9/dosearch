"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getSupabase } from "@/lib/supabase";

function safeRedirect(path: string | null): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return "/";
  return path;
}

function MailIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </svg>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useAuth();
  const redirectTo = safeRedirect(searchParams.get("redirect"));

  useEffect(() => {
    if (session) router.replace(redirectTo);
  }, [session, redirectTo, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await getSupabase().auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      setError("이메일 또는 비밀번호가 올바르지 않습니다.");
      return;
    }
    router.replace(redirectTo);
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-800 placeholder:text-slate-400 transition-shadow focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100";

  return (
    <div className="w-full max-w-md rounded-2xl bg-white/90 p-8 shadow-[0_8px_32px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70 backdrop-blur-sm sm:p-10">
      <div className="mb-8 text-center">
        <Link
          href="/"
          className="inline-block text-xl font-bold text-blue-700 hover:text-blue-800"
        >
          DoSearch
        </Link>
        <h1 className="mt-6 text-2xl font-normal tracking-tight text-slate-700">
          <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-500 bg-clip-text text-transparent">
            로그인
          </span>
          하세요
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          문서 등록·태그 편집을 위해 계정이 필요합니다.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
            이메일
          </label>
          <div className="relative">
            <MailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@school.go.kr"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
            비밀번호
          </label>
          <div className="relative">
            <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호 입력"
              className={inputClass}
            />
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 ring-1 ring-red-100">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-full bg-blue-600 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "로그인 중..." : "로그인"}
        </button>
      </form>
    </div>
  );
}

function LoginFallback() {
  return (
    <div className="w-full max-w-md rounded-2xl bg-white/90 p-10 text-center text-sm text-slate-400 shadow-[0_8px_32px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70">
      로딩 중...
    </div>
  );
}

export default function LoginPage() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 bottom-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 65% at 50% 42%, #e8f0fe 0%, #f0f4fa 55%, #f4f7fb 100%)",
        }}
      />

      <div className="relative z-10 -mx-4 -mt-6 flex min-h-[calc(100dvh-3rem)] flex-col items-center justify-center px-4 py-12">
        <Suspense fallback={<LoginFallback />}>
          <LoginForm />
        </Suspense>

        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-blue-700"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
          검색 화면으로 돌아가기
        </Link>
      </div>
    </>
  );
}
