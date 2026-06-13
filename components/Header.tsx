"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

const authNavItems = [
  { href: "/upload", label: "문서 등록" },
];

export default function Header() {
  const { session, profile, signOut } = useAuth();
  const pathname = usePathname();

  if (pathname === "/login") return null;

  const isSearchHome = pathname === "/";

  return (
    <header
      className={
        isSearchHome
          ? "border-b border-slate-200/60 bg-white/70 backdrop-blur-md"
          : "border-b border-slate-200 bg-white"
      }
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-lg font-bold text-blue-700">
            DoSearch
          </Link>
          {session && (
            <nav className="flex items-center gap-1">
              {authNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                    pathname === item.href
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              {profile?.role === "admin" && (
                <Link
                  href="/admin"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                    pathname.startsWith("/admin")
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  관리자
                </Link>
              )}
            </nav>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          {session && profile ? (
            <>
              <span className="hidden text-slate-600 sm:inline">
                {profile.school_name} · <b>{profile.name}</b>
              </span>
              <button
                onClick={signOut}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-600 hover:bg-slate-100"
              >
                로그아웃
              </button>
            </>
          ) : (
            <Link
              href={`/login${pathname !== "/" ? `?redirect=${encodeURIComponent(pathname)}` : ""}`}
              className="rounded-md bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-700"
            >
              로그인
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
