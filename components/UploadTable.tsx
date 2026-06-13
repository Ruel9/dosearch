"use client";

import { useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import {
  LEVELS,
  Level,
  ListOption,
  formatFileSize,
} from "@/lib/types";
import {
  STATUS_LABEL,
  UploadRow,
  YEAR_OPTIONS,
} from "@/lib/upload-rows";

interface Props {
  rows: UploadRow[];
  departments: ListOption[];
  schoolDepartments: ListOption[];
  onUpdate: (id: string, patch: Partial<UploadRow>) => void;
  onRemove: (id: string) => void;
  onReanalyze: (id: string) => void;
  disabled?: boolean;
}

function TableTagInput({
  tags,
  onChange,
  disabled,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
}) {
  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const term = input.trim();
    debounceRef.current = setTimeout(async () => {
      if (!term) {
        setSuggestions([]);
        return;
      }
      const { data } = await getSupabase().rpc("suggest_tags", {
        prefix: term,
      });
      const list = ((data ?? []) as { tag: string }[])
        .map((r) => r.tag)
        .filter((t) => !tags.includes(t));
      setSuggestions(list.slice(0, 5));
    }, 250);
  }, [input, tags]);

  function addTag(tag: string) {
    const t = tag.trim();
    if (!t || tags.includes(t)) return;
    onChange([...tags, t]);
    setInput("");
    setSuggestions([]);
  }

  return (
    <div className="relative min-w-0">
      <div className="flex flex-wrap items-center gap-1 rounded border border-slate-200 bg-white px-1 py-0.5">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex max-w-full items-center gap-0.5 truncate rounded bg-blue-50 px-1 py-0.5 text-[10px] text-blue-700"
          >
            #{tag}
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(tags.filter((t) => t !== tag))}
                className="text-blue-400 hover:text-blue-700"
              >
                ×
              </button>
            )}
          </span>
        ))}
        {!disabled && (
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addTag(input);
              }
            }}
            onBlur={() => setTimeout(() => setSuggestions([]), 150)}
            placeholder={tags.length === 0 ? "태그" : ""}
            className="min-w-[32px] flex-1 border-0 py-0.5 text-[10px] focus:outline-none"
          />
        )}
      </div>
      {suggestions.length > 0 && (
        <ul className="absolute z-20 mt-0.5 w-full rounded border border-slate-200 bg-white py-0.5 shadow-lg">
          {suggestions.map((s) => (
            <li key={s}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => addTag(s)}
                className="block w-full px-2 py-1 text-left text-xs hover:bg-blue-50"
              >
                #{s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LevelToggles({
  levels,
  onChange,
  disabled,
}: {
  levels: Level[];
  onChange: (levels: Level[]) => void;
  disabled?: boolean;
}) {
  function toggle(level: Level) {
    onChange(
      levels.includes(level)
        ? levels.filter((l) => l !== level)
        : [...levels, level]
    );
  }

  return (
    <div className="flex flex-nowrap items-center gap-0.5">
      {LEVELS.map((level) => (
        <button
          key={level}
          type="button"
          disabled={disabled}
          onClick={() => toggle(level)}
          className={`shrink-0 whitespace-nowrap rounded px-1 py-0.5 text-[11px] ${
            levels.includes(level)
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          } disabled:opacity-50`}
        >
          {level}
        </button>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: UploadRow["status"] }) {
  const styles: Record<UploadRow["status"], string> = {
    pending: "bg-slate-100 text-slate-600",
    analyzing: "bg-violet-100 text-violet-700",
    ready: "bg-green-100 text-green-700",
    error: "bg-red-100 text-red-700",
    uploading: "bg-blue-100 text-blue-700",
    done: "bg-slate-200 text-slate-700",
  };
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

const selectClass =
  "w-full max-w-full rounded border border-slate-200 bg-white px-1 py-0.5 text-[11px] disabled:opacity-50";

const compactCell = "px-1 py-2";
const defaultCell = "px-1.5 py-2";
const tagCell = "px-1.5 py-2";

export default function UploadTable({
  rows,
  departments,
  schoolDepartments,
  onUpdate,
  onRemove,
  onReanalyze,
  disabled,
}: Props) {
  if (rows.length === 0) return null;

  const cellDisabled = (row: UploadRow) =>
    disabled || row.status === "analyzing" || row.status === "uploading" || row.status === "done";

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full table-fixed text-sm">
        <colgroup>
          <col style={{ width: "14%" }} />
          <col style={{ width: 132 }} />
          <col style={{ width: 56 }} />
          <col style={{ width: 88 }} />
          <col style={{ width: 76 }} />
          <col style={{ width: "26%" }} />
          <col style={{ width: 46 }} />
          <col style={{ width: 36 }} />
        </colgroup>
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
            <th className={`${defaultCell} py-2.5 font-medium`}>파일명</th>
            <th className={`${compactCell} py-2.5 font-medium`}>구분</th>
            <th className={`${compactCell} py-2.5 font-medium`}>년도</th>
            <th className={`${compactCell} py-2.5 font-medium`}>과</th>
            <th className={`${compactCell} py-2.5 font-medium`}>부서</th>
            <th className={`${tagCell} py-2.5 font-medium`}>태그</th>
            <th className={`${compactCell} py-2.5 font-medium`}>상태</th>
            <th className={`${compactCell} py-2.5 font-medium`}></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => {
            const locked = cellDisabled(row);
            return (
              <tr key={row.id} className="align-top hover:bg-slate-50/50">
                <td className={defaultCell}>
                  <p
                    className="truncate font-medium text-slate-800"
                    title={row.fileName}
                  >
                    {row.fileName}
                  </p>
                  <p className="text-xs text-slate-400">
                    {formatFileSize(row.fileSize)}
                  </p>
                </td>
                <td className={compactCell}>
                  <LevelToggles
                    levels={row.levels}
                    disabled={locked}
                    onChange={(levels) => onUpdate(row.id, { levels })}
                  />
                </td>
                <td className={compactCell}>
                  <select
                    value={row.year ?? ""}
                    disabled={locked}
                    onChange={(e) =>
                      onUpdate(row.id, {
                        year: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className={selectClass}
                  >
                    <option value="">-</option>
                    {YEAR_OPTIONS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={compactCell}>
                  <select
                    value={row.department ?? ""}
                    disabled={locked}
                    onChange={(e) =>
                      onUpdate(row.id, {
                        department: e.target.value || null,
                      })
                    }
                    className={selectClass}
                  >
                    <option value="">-</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={compactCell}>
                  <select
                    value={row.schoolDepartment ?? ""}
                    disabled={locked}
                    onChange={(e) =>
                      onUpdate(row.id, {
                        schoolDepartment: e.target.value || null,
                      })
                    }
                    className={selectClass}
                  >
                    <option value="">-</option>
                    {schoolDepartments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className={`${tagCell} overflow-hidden`}>
                  <TableTagInput
                    tags={row.tags}
                    disabled={locked}
                    onChange={(tags) => onUpdate(row.id, { tags })}
                  />
                </td>
                <td className={compactCell}>
                  <StatusBadge status={row.status} />
                  {row.error && (
                    <p className="mt-0.5 text-xs text-red-500">{row.error}</p>
                  )}
                </td>
                <td className={compactCell}>
                  <div className="flex flex-col gap-0.5">
                    {(row.status === "ready" ||
                      row.status === "error") && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onReanalyze(row.id)}
                        className="whitespace-nowrap text-xs text-violet-600 hover:underline disabled:opacity-50"
                      >
                        재분석
                      </button>
                    )}
                    {row.status !== "uploading" && row.status !== "done" && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onRemove(row.id)}
                        className="whitespace-nowrap text-xs text-red-500 hover:underline disabled:opacity-50"
                      >
                        삭제
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
