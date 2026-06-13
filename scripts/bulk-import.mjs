/**
 * 기존 파일 일괄 등록 스크립트
 *
 * 사용법:
 *   1. docsearch/.env.local 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 설정
 *   2. 관리자 화면에서 등록자로 사용할 계정을 먼저 발급
 *   3. 실행:
 *      node scripts/bulk-import.mjs --dir "../" --email "uploader@example.com"
 *
 * 옵션:
 *   --dir    업로드할 파일이 있는 폴더 (기본: 현재 폴더)
 *   --email  등록자로 기록할 계정 이메일 (필수)
 *   --dry    실제 업로드 없이 어떤 파일/태그가 등록될지 미리보기
 */
import { createClient } from "@supabase/supabase-js";
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: new URL("../.env.local", import.meta.url).pathname });

const ALLOWED_EXT = new Set([".hwp", ".hwpx", ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip", ".txt"]);

// 태그로 의미 없는 단어들
const STOPWORDS = new Set([
  "붙임", "첨부", "참고", "발송용", "안내용", "최종", "수정", "공문",
  "관련", "및", "등", "통한", "위한", "대한", "안내", "알림",
  "학년도", "년도", "년",
]);

function parseArgs() {
  const args = process.argv.slice(2);
  const result = { dir: ".", email: null, dry: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--dir") result.dir = args[++i];
    else if (args[i] === "--email") result.email = args[++i];
    else if (args[i] === "--dry") result.dry = true;
  }
  return result;
}

/** 파일명에서 년도 추출 (예: "2026년", "2026학년도", "2026.") */
function extractYear(name) {
  const m = name.match(/(20\d{2})/);
  return m ? Number(m[1]) : null;
}

/** 번호·괄호(기관명 등)를 제거한 제목 부분만 남김 */
function cleanTitle(name) {
  let base = name.replace(extname(name), "");
  // 앞쪽 번호("1. ", "12-3.") 및 괄호 안 기관명 제거 (중첩 괄호 대응 위해 반복)
  base = base.replace(/^[\d\s.\-]+/, "");
  for (let i = 0; i < 3; i++) {
    base = base.replace(/[(\[][^()\[\]]*[)\]]/g, " ");
  }
  return base.replace(/[()\[\]]/g, " ");
}

/** 제목에서 구분(유아/초등/중등/특수) 추출 */
function extractLevels(name) {
  const title = cleanTitle(name);
  const levels = [];
  if (/유아|유치원/.test(title)) levels.push("유아");
  if (/초등/.test(title)) levels.push("초등");
  if (/중등|중학/.test(title)) levels.push("중등");
  if (/특수/.test(title)) levels.push("특수");
  return levels;
}

/** 파일명에서 키워드 태그 후보 추출 */
function extractTags(name) {
  const tokens = cleanTitle(name)
    .split(/[\s_.,·~★/]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const tags = [];
  for (const rawToken of tokens) {
    const token = rawToken.replace(/^-+|-+$/g, "");
    if (token.length < 2 || token.length > 20) continue;
    if (/^\d+$/.test(token)) continue;
    if (/^20\d{2}/.test(token)) continue; // 년도는 별도 필드로
    if (STOPWORDS.has(token)) continue;
    if (!tags.includes(token)) tags.push(token);
    if (tags.length >= 8) break;
  }
  return tags;
}

const CONTENT_TYPES = {
  ".pdf": "application/pdf",
  ".hwp": "application/x-hwp",
  ".hwpx": "application/x-hwpx",
};

async function main() {
  const { dir, email, dry } = parseArgs();
  if (!email && !dry) {
    console.error("오류: --email 옵션이 필요합니다. (등록자 계정 이메일)");
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dry && (!url || !key)) {
    console.error("오류: .env.local 에 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 를 설정하세요.");
    process.exit(1);
  }

  const entries = await readdir(dir, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile() && ALLOWED_EXT.has(extname(e.name).toLowerCase()))
    .map((e) => e.name)
    .sort();
  // macOS는 한글 파일명을 자모 분리형(NFD)으로 저장하므로 NFC로 정규화해 처리
  // (디스크 읽기는 원본 이름, DB 저장·태그 추출은 정규화된 이름 사용)
  const nameMap = new Map(files.map((f) => [f.normalize("NFC"), f]));
  const normalizedFiles = [...nameMap.keys()];

  console.log(`대상 파일: ${normalizedFiles.length}개\n`);

  if (dry) {
    for (const name of normalizedFiles) {
      console.log(`${name}`);
      console.log(`  년도: ${extractYear(name) ?? "-"} | 구분: ${extractLevels(name).join(",") || "-"} | 태그: ${extractTags(name).join(", ")}\n`);
    }
    return;
  }

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 등록자 계정 조회
  const { data: usersData, error: userErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (userErr) throw userErr;
  const user = usersData.users.find((u) => u.email === email);
  if (!user) {
    console.error(`오류: ${email} 계정을 찾을 수 없습니다. 관리자 화면에서 먼저 발급하세요.`);
    process.exit(1);
  }
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) {
    console.error(`오류: ${email} 계정의 프로필이 없습니다.`);
    process.exit(1);
  }
  console.log(`등록자: ${profile.school_name} ${profile.name} (${email})\n`);

  let success = 0;
  let failed = 0;

  for (const [i, name] of normalizedFiles.entries()) {
    const ext = extname(name).toLowerCase();
    const storagePath = `${randomUUID()}${ext}`;
    process.stdout.write(`[${i + 1}/${normalizedFiles.length}] ${name} ... `);

    try {
      // 이미 같은 파일명이 등록되어 있으면 건너뜀 (재실행 안전)
      const { count } = await supabase
        .from("documents")
        .select("id", { count: "exact", head: true })
        .eq("file_name", name);
      if (count && count > 0) {
        console.log("건너뜀 (이미 등록됨)");
        continue;
      }

      const buffer = await readFile(join(dir, nameMap.get(name)));
      const { error: upErr } = await supabase.storage
        .from("documents")
        .upload(storagePath, buffer, {
          contentType: CONTENT_TYPES[ext] ?? "application/octet-stream",
        });
      if (upErr) throw upErr;

      const { error: insErr } = await supabase.from("documents").insert({
        file_name: name,
        storage_path: storagePath,
        file_size: buffer.length,
        year: extractYear(name),
        levels: extractLevels(name),
        department: null,
        school_department: null,
        school_name: profile.school_name,
        uploader_id: profile.id,
        uploader_name: profile.name,
        tags: extractTags(name),
      });
      if (insErr) throw insErr;

      console.log("완료");
      success++;
    } catch (err) {
      console.log(`실패: ${err.message}`);
      failed++;
    }
  }

  console.log(`\n완료: 성공 ${success}건, 실패 ${failed}건`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
