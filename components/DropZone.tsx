"use client";

import { useRef, useState } from "react";
import { isAllowedFile } from "@/lib/upload-rows";

interface Props {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export default function DropZone({ onFiles, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejectMessage, setRejectMessage] = useState<string | null>(null);

  function processFileList(fileList: FileList | File[]) {
    const all = Array.from(fileList);
    const allowed = all.filter(isAllowedFile);
    const rejected = all.length - allowed.length;
    if (rejected > 0) {
      setRejectMessage(
        `${rejected}개 파일은 지원하지 않는 형식이라 제외되었습니다.`
      );
      setTimeout(() => setRejectMessage(null), 4000);
    }
    if (allowed.length > 0) onFiles(allowed);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    processFileList(e.dataTransfer.files);
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 transition-colors ${
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
            : dragging
              ? "border-blue-500 bg-blue-50"
              : "border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50"
        }`}
      >
        <p className="text-base font-medium text-slate-700">
          파일을 여기에 드래그하거나 클릭하여 선택
        </p>
        <p className="mt-1 text-sm text-slate-500">
          hwp, hwpx, pdf 등 · 여러 파일 동시 추가 가능
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            if (e.target.files) processFileList(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {rejectMessage && (
        <p className="mt-2 text-sm text-amber-700">{rejectMessage}</p>
      )}
    </div>
  );
}
