"use client";

import { getSupabase } from "@/lib/supabase";
import type { DocumentRow, Level, ListOption } from "@/lib/types";

export interface SearchParams {
  query: string;
  levels: Level[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
  schoolName: string | null;
  page: number;
  pageSize: number;
}

export interface SearchResult {
  rows: DocumentRow[];
  total: number;
}

export async function searchDocuments(
  params: SearchParams
): Promise<SearchResult> {
  const sp = new URLSearchParams({
    q: params.query,
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.levels.length > 0) sp.set("levels", params.levels.join(","));
  if (params.year !== null) sp.set("year", String(params.year));
  if (params.department) sp.set("department", params.department);
  if (params.schoolDepartment) sp.set("schoolDepartment", params.schoolDepartment);
  if (params.schoolName) sp.set("schoolName", params.schoolName);

  const res = await fetch(`/api/search?${sp.toString()}`);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "검색 요청 실패");
  return body as SearchResult;
}

export interface FilterOptions {
  departments: ListOption[];
  schoolDepartments: ListOption[];
  schoolNames: string[];
  years: number[];
}

export async function loadFilterOptions(): Promise<FilterOptions> {
  const res = await fetch("/api/filter-options");
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "필터 목록 로드 실패");
  return body as FilterOptions;
}

export async function getDownloadUrl(storagePath: string): Promise<string> {
  const res = await fetch(
    `/api/download?path=${encodeURIComponent(storagePath)}`
  );
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "다운로드 링크 생성 실패");
  return body.url as string;
}

export async function logEdit(
  documentId: string | null,
  userId: string,
  userName: string,
  action: "create" | "update" | "delete",
  detail: Record<string, unknown>
) {
  await getSupabase().from("edit_logs").insert({
    document_id: documentId,
    user_id: userId,
    user_name: userName,
    action,
    detail,
  });
}
