export type Level = "유아" | "초등" | "중등" | "특수";

export const LEVELS: Level[] = ["유아", "초등", "중등", "특수"];

export interface Profile {
  id: string;
  name: string;
  school_name: string;
  role: "user" | "admin";
}

export interface DocumentRow {
  id: string;
  file_name: string;
  storage_path: string;
  file_size: number;
  year: number | null;
  levels: Level[];
  department: string | null;
  school_department: string | null;
  school_name: string;
  uploader_id: string | null;
  uploader_name: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ListOption {
  id: number;
  name: string;
  sort_order: number;
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
