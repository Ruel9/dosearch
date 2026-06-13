import type { Level } from "@/lib/types";

export type RowStatus =
  | "pending"
  | "analyzing"
  | "ready"
  | "error"
  | "uploading"
  | "done";

export interface UploadRow {
  id: string;
  file: File;
  fileName: string;
  fileSize: number;
  levels: Level[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
  tags: string[];
  status: RowStatus;
  error?: string;
}

export const ALLOWED_EXTENSIONS = new Set([
  ".hwp",
  ".hwpx",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".zip",
  ".txt",
]);

export const YEAR_OPTIONS = Array.from(
  { length: 15 },
  (_, i) => new Date().getFullYear() + 1 - i
);

export function createUploadRow(file: File): UploadRow {
  return {
    id: crypto.randomUUID(),
    file,
    fileName: file.name,
    fileSize: file.size,
    levels: [],
    year: null,
    department: null,
    schoolDepartment: null,
    tags: [],
    status: "pending",
  };
}

export function isAllowedFile(file: File): boolean {
  const ext = file.name.includes(".")
    ? "." + file.name.split(".").pop()!.toLowerCase()
    : "";
  return ALLOWED_EXTENSIONS.has(ext);
}

export function canRegister(row: UploadRow): boolean {
  return row.status === "ready" || row.status === "error";
}

export const STATUS_LABEL: Record<RowStatus, string> = {
  pending: "대기",
  analyzing: "분석 중",
  ready: "완료",
  error: "분석 실패",
  uploading: "등록 중",
  done: "등록됨",
};
