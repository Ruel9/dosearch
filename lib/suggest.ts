"use client";

import type { Level } from "@/lib/types";

export interface TagSuggestion {
  tags: string[];
  levels: Level[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
}

// Vercel 등 호스팅의 요청 본문 한도(4.5MB)를 고려한 직접 전송 한도
const MAX_DIRECT_UPLOAD = 4 * 1024 * 1024;

/** 등록 전 파일에 대한 AI 태그 추천 (대용량 파일은 파일명만으로 분석) */
export async function suggestTagsForFile(
  file: File,
  accessToken: string
): Promise<TagSuggestion> {
  let res: Response;
  if (file.size <= MAX_DIRECT_UPLOAD) {
    const formData = new FormData();
    formData.append("file", file);
    res = await fetch("/api/suggest-tags", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
    });
  } else {
    res = await fetch("/api/suggest-tags", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ fileName: file.name }),
    });
  }
  if (!res.ok) throw new Error("AI 분석 실패");
  return res.json();
}

/** 이미 등록된 문서에 대한 AI 태그 추천 */
export async function suggestTagsForDocument(
  documentId: string,
  accessToken: string
): Promise<TagSuggestion> {
  const res = await fetch("/api/suggest-tags", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ documentId }),
  });
  if (!res.ok) throw new Error("AI 분석 실패");
  return res.json();
}

/** AI 추천 결과를 Metadata 폼 상태에 반영 */
export function applySuggestion<T extends {
  tags: string[];
  levels: Level[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
}>(prev: T, suggestion: TagSuggestion, mergeTags = false): T {
  return {
    ...prev,
    tags: mergeTags
      ? [...new Set([...prev.tags, ...suggestion.tags])]
      : suggestion.tags,
    levels:
      suggestion.levels.length > 0 ? suggestion.levels : prev.levels,
    year: suggestion.year ?? prev.year,
    department: suggestion.department ?? prev.department,
    schoolDepartment: suggestion.schoolDepartment ?? prev.schoolDepartment,
  };
}
