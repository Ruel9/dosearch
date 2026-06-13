"use client";

import { LEVELS, Level, ListOption } from "@/lib/types";
import TagInput from "@/components/TagInput";

export interface Metadata {
  levels: Level[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
  tags: string[];
}

interface Props {
  value: Metadata;
  onChange: (value: Metadata) => void;
  departments: ListOption[];
  schoolDepartments: ListOption[];
}

const YEARS = Array.from(
  { length: 15 },
  (_, i) => new Date().getFullYear() + 1 - i
);

export default function MetadataFields({
  value,
  onChange,
  departments,
  schoolDepartments,
}: Props) {
  function toggleLevel(level: Level) {
    const levels = value.levels.includes(level)
      ? value.levels.filter((l) => l !== level)
      : [...value.levels, level];
    onChange({ ...value, levels });
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium">
          구분 <span className="text-slate-400">(복수 선택 가능)</span>
        </label>
        <div className="flex gap-2">
          {LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => toggleLevel(level)}
              className={`rounded-full border px-4 py-1.5 text-sm ${
                value.levels.includes(level)
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-sm font-medium">생산년도</label>
          <select
            value={value.year ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                year: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
          >
            <option value="">선택 안 함</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">과 (교육청)</label>
          <select
            value={value.department ?? ""}
            onChange={(e) =>
              onChange({ ...value, department: e.target.value || null })
            }
            className="w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
          >
            <option value="">선택 안 함</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">부서 (학교)</label>
          <select
            value={value.schoolDepartment ?? ""}
            onChange={(e) =>
              onChange({ ...value, schoolDepartment: e.target.value || null })
            }
            className="w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
          >
            <option value="">선택 안 함</option>
            {schoolDepartments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">키워드 태그</label>
        <TagInput
          tags={value.tags}
          onChange={(tags) => onChange({ ...value, tags })}
        />
      </div>
    </div>
  );
}
