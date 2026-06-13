import type { Level } from "@/lib/types";

const LEVELS: Level[] = ["유아", "초등", "중등", "특수"];

/** 번호·괄호(기관명 등)를 제거한 제목 부분만 남김 */
function cleanTitle(fileName: string): string {
  const ext = fileName.lastIndexOf(".");
  let base = ext > 0 ? fileName.slice(0, ext) : fileName;
  base = base.replace(/^[\d\s.\-]+/, "");
  for (let i = 0; i < 3; i++) {
    base = base.replace(/[(\[][^()\[\]]*[)\]]/g, " ");
  }
  return base.replace(/[()\[\]]/g, " ");
}

/** 파일명에서 년도 추출 (예: 2026년, 2026학년도) */
export function extractYearFromFileName(fileName: string): number | null {
  const m = fileName.match(/(20\d{2})/);
  return m ? Number(m[1]) : null;
}

/** 파일명에서 구분(유아/초등/중등/특수) 추출 */
export function extractLevelsFromFileName(fileName: string): Level[] {
  const title = cleanTitle(fileName);
  const levels: Level[] = [];
  if (/유아|유치원/.test(title)) levels.push("유아");
  if (/초등/.test(title)) levels.push("초등");
  if (/중등|중학/.test(title)) levels.push("중등");
  if (/특수/.test(title)) levels.push("특수");
  return levels;
}

/** 목록에서 파일명에 포함된 가장 긴 항목을 찾음 (부분 일치 방지) */
function matchFromList(
  fileName: string,
  options: string[]
): string | null {
  const sorted = [...options].sort((a, b) => b.length - a.length);
  for (const name of sorted) {
    if (name !== "기타" && fileName.includes(name)) return name;
  }
  return null;
}

export function extractDepartmentFromFileName(
  fileName: string,
  departments: string[]
): string | null {
  // 파일명 끝 "-초등교육과" 패턴 우선
  const suffix = fileName.match(/-([^.\-/]+)$/);
  if (suffix) {
    const hit = departments.find((d) => d === suffix[1] || suffix[1].includes(d));
    if (hit) return hit;
  }
  return matchFromList(fileName, departments);
}

export function extractSchoolDepartmentFromFileName(
  fileName: string,
  schoolDepartments: string[]
): string | null {
  return matchFromList(fileName, schoolDepartments);
}

export interface RuleMetadata {
  levels: Level[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
}

export function extractMetadataFromFileName(
  fileName: string,
  departments: string[],
  schoolDepartments: string[]
): RuleMetadata {
  return {
    year: extractYearFromFileName(fileName),
    levels: extractLevelsFromFileName(fileName),
    department: extractDepartmentFromFileName(fileName, departments),
    schoolDepartment: extractSchoolDepartmentFromFileName(
      fileName,
      schoolDepartments
    ),
  };
}

/** AI 응답값이 목록에 있는지 검증 */
export function pickFromList(
  value: unknown,
  options: string[]
): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const hit = options.find((o) => o === value.trim());
  return hit ?? null;
}

/** AI 결과와 파일명 규칙 결과를 병합 (AI 우선, 비어 있으면 규칙으로 보완) */
export function mergeSuggestion<T extends {
  tags: string[];
  levels: string[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
}>(
  ai: T,
  fileName: string,
  departments: string[],
  schoolDepartments: string[]
): T {
  const rules = extractMetadataFromFileName(
    fileName,
    departments,
    schoolDepartments
  );

  const aiLevels = Array.isArray(ai.levels)
    ? ai.levels.filter((l): l is Level => LEVELS.includes(l as Level))
    : [];

  const mergedLevels = [...new Set([...aiLevels, ...rules.levels])];

  return {
    ...ai,
    levels: mergedLevels.length > 0 ? mergedLevels : aiLevels,
    year: ai.year ?? rules.year,
    department:
      pickFromList(ai.department, departments) ?? rules.department,
    schoolDepartment:
      pickFromList(ai.schoolDepartment, schoolDepartments) ??
      rules.schoolDepartment,
  };
}
