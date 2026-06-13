"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getSupabase } from "@/lib/supabase";
import { loadFilterOptions, logEdit } from "@/lib/documents";
import { suggestTagsForFile } from "@/lib/suggest";
import { ListOption } from "@/lib/types";
import {
  UploadRow,
  canRegister,
  createUploadRow,
} from "@/lib/upload-rows";
import DropZone from "@/components/DropZone";
import UploadTable from "@/components/UploadTable";

const ANALYZE_CONCURRENCY = 3;

export default function UploadPage() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [departments, setDepartments] = useState<ListOption[]>([]);
  const [schoolDepartments, setSchoolDepartments] = useState<ListOption[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    loadFilterOptions().then((opts) => {
      setDepartments(opts.departments);
      setSchoolDepartments(opts.schoolDepartments);
    });
  }, [session]);

  const updateRow = useCallback((id: string, patch: Partial<UploadRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  }, []);

  const removeRow = useCallback((id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const analyzeRow = useCallback(
    async (row: UploadRow) => {
      if (!session) return;
      updateRow(row.id, { status: "analyzing", error: undefined });
      try {
        const suggestion = await suggestTagsForFile(
          row.file,
          session.access_token
        );
        updateRow(row.id, {
          tags: suggestion.tags,
          levels: suggestion.levels,
          year: suggestion.year,
          department: suggestion.department,
          schoolDepartment: suggestion.schoolDepartment,
          status: "ready",
        });
      } catch {
        updateRow(row.id, {
          status: "error",
          error: "AI 분석 실패 — 직접 입력 가능",
        });
      }
    },
    [session, updateRow]
  );

  const analyzeBatch = useCallback(
    async (targetRows: UploadRow[]) => {
      for (let i = 0; i < targetRows.length; i += ANALYZE_CONCURRENCY) {
        const batch = targetRows.slice(i, i + ANALYZE_CONCURRENCY);
        await Promise.all(batch.map((row) => analyzeRow(row)));
      }
    },
    [analyzeRow]
  );

  function handleFilesAdded(files: File[]) {
    const existing = new Set(rows.map((r) => r.fileName));
    const newRows = files
      .filter((f) => !existing.has(f.name))
      .map(createUploadRow);

    if (newRows.length === 0) return;

    setRows((prev) => [...prev, ...newRows]);
    analyzeBatch(newRows);
  }

  function handleReanalyze(id: string) {
    const row = rows.find((r) => r.id === id);
    if (row) analyzeRow(row);
  }

  async function handleRegister() {
    if (!session || !profile) return;
    const toUpload = rows.filter(canRegister);
    if (toUpload.length === 0) return;

    setUploading(true);
    setError(null);
    const supabase = getSupabase();
    let failCount = 0;
    const successIds: string[] = [];

    try {
      for (const row of toUpload) {
        updateRow(row.id, { status: "uploading" });
        try {
          const ext = row.fileName.split(".").pop() ?? "bin";
          const storagePath = `${crypto.randomUUID()}.${ext}`;

          const { error: upErr } = await supabase.storage
            .from("documents")
            .upload(storagePath, row.file);
          if (upErr) throw upErr;

          const { data: doc, error: insErr } = await supabase
            .from("documents")
            .insert({
              file_name: row.fileName,
              storage_path: storagePath,
              file_size: row.fileSize,
              year: row.year,
              levels: row.levels,
              department: row.department,
              school_department: row.schoolDepartment,
              school_name: profile.school_name,
              uploader_id: profile.id,
              uploader_name: profile.name,
              tags: row.tags,
            })
            .select("id")
            .single();
          if (insErr) throw insErr;

          await logEdit(doc.id, profile.id, profile.name, "create", {
            file_name: row.fileName,
          });
          updateRow(row.id, { status: "done" });
          successIds.push(row.id);
        } catch (err) {
          console.error(err);
          failCount++;
          updateRow(row.id, {
            status: "error",
            error: "등록 실패",
          });
        }
      }

      const allComplete = rows.every(
        (r) => r.status === "done" || successIds.includes(r.id)
      );
      if (failCount === 0 && allComplete) {
        router.push("/");
      } else if (failCount > 0) {
        setError(`${failCount}건 등록에 실패했습니다. 실패한 행을 확인하세요.`);
      }
    } finally {
      setUploading(false);
    }
  }

  if (!session || !profile) return null;

  const analyzingCount = rows.filter((r) => r.status === "analyzing").length;
  const readyCount = rows.filter(canRegister).length;
  const doneCount = rows.filter((r) => r.status === "done").length;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">문서 등록</h1>

      <DropZone onFiles={handleFilesAdded} disabled={uploading} />

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          <span>
            총 <b>{rows.length}</b>건
            {analyzingCount > 0 && (
              <span className="ml-2 text-violet-600">
                · AI 분석 중 {analyzingCount}건
              </span>
            )}
            {doneCount > 0 && (
              <span className="ml-2 text-green-600">
                · 등록 완료 {doneCount}건
              </span>
            )}
          </span>
        </div>
      )}

      <UploadTable
        rows={rows}
        departments={departments}
        schoolDepartments={schoolDepartments}
        onUpdate={updateRow}
        onRemove={removeRow}
        onReanalyze={handleReanalyze}
        disabled={uploading}
      />

      {rows.length > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-slate-600">
            학교이름 <b>{profile.school_name}</b>, 생산자{" "}
            <b>{profile.name}</b>은(는) 계정 정보로 자동 입력됩니다.
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="button"
            onClick={handleRegister}
            disabled={uploading || readyCount === 0}
            className="w-full rounded-md bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {uploading
              ? "등록 중..."
              : `${readyCount}건 등록하기`}
          </button>
        </div>
      )}
    </div>
  );
}
