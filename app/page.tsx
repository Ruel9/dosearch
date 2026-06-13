"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FilterOptions,
  getDownloadUrl,
  loadFilterOptions,
  searchDocuments,
} from "@/lib/documents";
import { DocumentRow, LEVELS, Level, formatFileSize } from "@/lib/types";

const PAGE_SIZE = 20;

function SearchIcon({ className }: { className?: string }) {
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
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

function FilterIcon({ className }: { className?: string }) {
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
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  );
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [levels, setLevels] = useState<Level[]>([]);
  const [year, setYear] = useState<number | null>(null);
  const [department, setDepartment] = useState<string | null>(null);
  const [schoolDepartment, setSchoolDepartment] = useState<string | null>(null);
  const [schoolName, setSchoolName] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);

  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadFilterOptions().then(setOptions).catch(console.error);
  }, []);

  const runSearch = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const result = await searchDocuments({
          query,
          levels,
          year,
          department,
          schoolDepartment,
          schoolName,
          page: targetPage,
          pageSize: PAGE_SIZE,
        });
        setRows(result.rows);
        setTotal(result.total);
        setPage(targetPage);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "알 수 없는 오류";
        setError(`검색 중 오류가 발생했습니다. (${msg})`);
      } finally {
        setLoading(false);
      }
    },
    [query, levels, year, department, schoolDepartment, schoolName]
  );

  const hasQuery = query.trim().length > 0;

  useEffect(() => {
    if (!hasQuery) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(1), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [hasQuery, runSearch]);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (!value.trim()) {
      setRows([]);
      setTotal(0);
      setError(null);
      setLoading(false);
    }
  }

  function toggleLevel(level: Level) {
    setLevels((prev) =>
      prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]
    );
  }

  function resetFilters() {
    setLevels([]);
    setYear(null);
    setDepartment(null);
    setSchoolDepartment(null);
    setSchoolName(null);
  }

  const activeFilterCount =
    levels.length +
    (year ? 1 : 0) +
    (department ? 1 : 0) +
    (schoolDepartment ? 1 : 0) +
    (schoolName ? 1 : 0);

  async function handleDownload(doc: DocumentRow) {
    try {
      const url = await getDownloadUrl(doc.storage_path);
      window.open(url, "_blank");
    } catch {
      alert("다운로드 링크 생성에 실패했습니다.");
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const filterPanel = (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      <div className="flex items-center gap-1">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => toggleLevel(level)}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              levels.includes(level)
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            {level}
          </button>
        ))}
      </div>

      <select
        value={year ?? ""}
        onChange={(e) =>
          setYear(e.target.value ? Number(e.target.value) : null)
        }
        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-400 focus:outline-none"
      >
        <option value="">년도 전체</option>
        {options?.years.map((y) => (
          <option key={y} value={y}>
            {y}년
          </option>
        ))}
      </select>

      <select
        value={department ?? ""}
        onChange={(e) => setDepartment(e.target.value || null)}
        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-400 focus:outline-none"
      >
        <option value="">과 전체</option>
        {options?.departments.map((d) => (
          <option key={d.id} value={d.name}>
            {d.name}
          </option>
        ))}
      </select>

      <select
        value={schoolDepartment ?? ""}
        onChange={(e) => setSchoolDepartment(e.target.value || null)}
        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-400 focus:outline-none"
      >
        <option value="">부서 전체</option>
        {options?.schoolDepartments.map((d) => (
          <option key={d.id} value={d.name}>
            {d.name}
          </option>
        ))}
      </select>

      <select
        value={schoolName ?? ""}
        onChange={(e) => setSchoolName(e.target.value || null)}
        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-blue-400 focus:outline-none"
      >
        <option value="">학교 전체</option>
        {options?.schoolNames.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="text-sm text-slate-500 hover:text-red-600 hover:underline"
        >
          필터 초기화
        </button>
      )}
    </div>
  );

  return (
    <>
      {!hasQuery && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-14 bottom-0 z-0"
          style={{
            background:
              "radial-gradient(ellipse 90% 65% at 50% 42%, #e8f0fe 0%, #f0f4fa 55%, #f4f7fb 100%)",
          }}
        />
      )}

      <div
        className={
          hasQuery
            ? "relative z-10 space-y-5"
            : "relative z-10 -mt-6 flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center pb-16 pt-8"
        }
      >
      <div className={`w-full ${hasQuery ? "" : "max-w-2xl"}`}>
        {!hasQuery && (
          <h1 className="mb-10 text-center text-[1.75rem] font-normal leading-snug tracking-tight text-slate-600 sm:text-4xl">
            찾고자 하는{" "}
            <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-500 bg-clip-text text-transparent">
              학교 문서
            </span>
            가 있나요?
          </h1>
        )}

        {/* 검색창 */}
        <div
          className={
            hasQuery
              ? "rounded-2xl border border-slate-200/80 bg-white p-3 shadow-sm"
              : ""
          }
        >
          <div
            className={`flex items-center gap-3 bg-white transition-shadow ${
              hasQuery
                ? "rounded-xl px-3 py-2"
                : "rounded-full px-5 py-4 shadow-[0_2px_16px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/70 focus-within:shadow-[0_4px_24px_rgba(59,130,246,0.12)] focus-within:ring-blue-300/60"
            }`}
          >
            <SearchIcon
              className={`shrink-0 text-slate-400 ${hasQuery ? "h-4 w-4" : "h-5 w-5"}`}
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={
                hasQuery
                  ? "파일명 또는 태그로 검색"
                  : "파일명 또는 태그로 검색해 보세요"
              }
              className={`min-w-0 flex-1 bg-transparent text-slate-800 placeholder:text-slate-400 focus:outline-none ${
                hasQuery ? "text-base" : "text-lg"
              }`}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border transition-colors ${
                filterOpen || activeFilterCount > 0
                  ? "border-blue-200 bg-blue-50 text-blue-700"
                  : "border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50"
              } ${hasQuery ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"}`}
            >
              <FilterIcon className={hasQuery ? "h-3.5 w-3.5" : "h-4 w-4"} />
              <span className="hidden sm:inline">필터</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {filterOpen && (
            <div
              className={`mt-3 ${
                hasQuery
                  ? "border-t border-slate-100 pt-3"
                  : "rounded-2xl bg-white/80 p-4 shadow-sm ring-1 ring-slate-200/60 backdrop-blur-sm"
              }`}
            >
              {filterPanel}
            </div>
          )}
        </div>

        {!hasQuery && !filterOpen && (
          <p className="mt-5 text-center text-sm text-slate-400">
            예: 자살예방, 늘봄학교, 정보보안, 초등교육과
          </p>
        )}
      </div>

      {/* 결과 */}
      {hasQuery && (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm text-slate-600">
              총 <b className="text-blue-700">{total.toLocaleString()}</b>건
              {loading && (
                <span className="ml-2 text-slate-400">검색 중...</span>
              )}
            </p>
          </div>

          {error && <p className="px-4 py-6 text-sm text-red-600">{error}</p>}

          {!error && rows.length === 0 && !loading && (
            <p className="px-4 py-10 text-center text-sm text-slate-400">
              검색 결과가 없습니다.
            </p>
          )}

          <ul className="divide-y divide-slate-100">
            {rows.map((doc) => (
              <li key={doc.id} className="px-4 py-3 hover:bg-slate-50/80">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/documents/${doc.id}`}
                      className="block truncate font-medium text-slate-800 hover:text-blue-700 hover:underline"
                      title={doc.file_name}
                    >
                      {doc.file_name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      {doc.levels.length > 0 && (
                        <span>{doc.levels.join("·")}</span>
                      )}
                      {doc.year && <span>{doc.year}년</span>}
                      {doc.department && <span>{doc.department}</span>}
                      {doc.school_department && (
                        <span>{doc.school_department}</span>
                      )}
                      <span>
                        {doc.school_name} {doc.uploader_name}
                      </span>
                      <span>{formatFileSize(doc.file_size)}</span>
                    </div>
                    {doc.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {doc.tags.map((tag) => (
                          <button
                            key={tag}
                            onClick={() => handleQueryChange(tag)}
                            className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700 transition-colors hover:bg-blue-100"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => handleDownload(doc)}
                    className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-100"
                  >
                    다운로드
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 border-t border-slate-100 px-4 py-3">
              <button
                disabled={page <= 1 || loading}
                onClick={() => runSearch(page - 1)}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-sm transition-colors hover:bg-slate-50 disabled:opacity-40"
              >
                이전
              </button>
              <span className="text-sm text-slate-600">
                {page} / {totalPages}
              </span>
              <button
                disabled={page >= totalPages || loading}
                onClick={() => runSearch(page + 1)}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-sm transition-colors hover:bg-slate-50 disabled:opacity-40"
              >
                다음
              </button>
            </div>
          )}
        </div>
      )}
      </div>
    </>
  );
}
