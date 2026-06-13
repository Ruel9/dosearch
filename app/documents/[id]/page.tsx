"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getSupabase } from "@/lib/supabase";
import { getDownloadUrl, loadFilterOptions, logEdit } from "@/lib/documents";
import { suggestTagsForDocument, applySuggestion } from "@/lib/suggest";
import { DocumentRow, ListOption, formatFileSize } from "@/lib/types";
import MetadataFields, { Metadata } from "@/components/MetadataFields";

interface EditLog {
  id: number;
  user_name: string;
  action: string;
  detail: Record<string, unknown> | null;
  created_at: string;
}

export default function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { session, profile } = useAuth();

  const [doc, setDoc] = useState<DocumentRow | null>(null);
  const [meta, setMeta] = useState<Metadata | null>(null);
  const [departments, setDepartments] = useState<ListOption[]>([]);
  const [schoolDepartments, setSchoolDepartments] = useState<ListOption[]>([]);
  const [logs, setLogs] = useState<EditLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    if (!session) return;
    const supabase = getSupabase();
    supabase
      .from("documents")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        if (!data) return;
        const d = data as DocumentRow;
        setDoc(d);
        setMeta({
          levels: d.levels,
          year: d.year,
          department: d.department,
          schoolDepartment: d.school_department,
          tags: d.tags,
        });
      });
    loadFilterOptions().then((opts) => {
      setDepartments(opts.departments);
      setSchoolDepartments(opts.schoolDepartments);
    });
    supabase
      .from("edit_logs")
      .select("*")
      .eq("document_id", id)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => setLogs((data ?? []) as EditLog[]));
  }, [session, id]);

  async function handleSave() {
    if (!doc || !meta || !profile) return;
    setSaving(true);
    setMessage(null);
    const { error } = await getSupabase()
      .from("documents")
      .update({
        year: meta.year,
        levels: meta.levels,
        department: meta.department,
        school_department: meta.schoolDepartment,
        tags: meta.tags,
      })
      .eq("id", doc.id);
    if (error) {
      setMessage("저장에 실패했습니다. 다시 시도해주세요.");
    } else {
      await logEdit(doc.id, profile.id, profile.name, "update", {
        levels: meta.levels,
        year: meta.year,
        department: meta.department,
        school_department: meta.schoolDepartment,
        tags: meta.tags,
      });
      setMessage("저장되었습니다.");
    }
    setSaving(false);
  }

  async function handleAiSuggest() {
    if (!doc || !session) return;
    setAnalyzing(true);
    setMessage(null);
    try {
      const suggestion = await suggestTagsForDocument(
        doc.id,
        session.access_token
      );
      setMeta((prev) =>
        prev ? applySuggestion(prev, suggestion, true) : prev
      );
      setMessage("AI 추천 분류·태그를 반영했습니다. 확인 후 저장하세요.");
    } catch {
      setMessage("AI 분석에 실패했습니다.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDownload() {
    if (!doc) return;
    const url = await getDownloadUrl(doc.storage_path);
    window.open(url, "_blank");
  }

  async function handleDelete() {
    if (!doc || !profile) return;
    if (!confirm(`"${doc.file_name}" 문서를 삭제하시겠습니까?`)) return;
    const supabase = getSupabase();
    const { error } = await supabase.from("documents").delete().eq("id", doc.id);
    if (error) {
      alert("삭제 권한이 없거나 삭제에 실패했습니다.");
      return;
    }
    await supabase.storage.from("documents").remove([doc.storage_path]);
    await logEdit(null, profile.id, profile.name, "delete", {
      file_name: doc.file_name,
    });
    router.push("/");
  }

  if (!session || !doc || !meta) return null;

  const canDelete = profile?.role === "admin" || profile?.id === doc.uploader_id;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="break-all text-lg font-bold">{doc.file_name}</h1>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
          <span>
            등록: {doc.school_name} {doc.uploader_name}
          </span>
          <span>{new Date(doc.created_at).toLocaleDateString("ko-KR")}</span>
          <span>{formatFileSize(doc.file_size)}</span>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            onClick={handleDownload}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            다운로드
          </button>
          {canDelete && (
            <button
              onClick={handleDelete}
              className="rounded-md border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              삭제
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">태그 · 분류 편집</h2>
          <button
            onClick={handleAiSuggest}
            disabled={analyzing}
            className="rounded-md border border-violet-300 bg-violet-50 px-3 py-1.5 text-sm text-violet-700 hover:bg-violet-100 disabled:opacity-50"
          >
            {analyzing ? "AI 분석 중..." : "AI 태그 추천"}
          </button>
        </div>
        <MetadataFields
          value={meta}
          onChange={setMeta}
          departments={departments}
          schoolDepartments={schoolDepartments}
        />
        <div className="mt-4 flex items-center gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "저장 중..." : "저장"}
          </button>
          {message && <span className="text-sm text-slate-600">{message}</span>}
        </div>
      </div>

      {logs.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-3 font-semibold">수정 이력</h2>
          <ul className="space-y-1.5 text-sm text-slate-600">
            {logs.map((log) => (
              <li key={log.id} className="flex gap-3">
                <span className="shrink-0 text-slate-400">
                  {new Date(log.created_at).toLocaleString("ko-KR")}
                </span>
                <span>
                  <b>{log.user_name}</b>
                  {log.action === "create" && " 님이 등록"}
                  {log.action === "update" && " 님이 태그/분류 수정"}
                  {log.action === "delete" && " 님이 삭제"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
