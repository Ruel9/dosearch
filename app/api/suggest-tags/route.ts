import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI, Type } from "@google/genai";
import { extractHwpxText } from "@/lib/extract-text";
import { mergeSuggestion, pickFromList } from "@/lib/extract-metadata";

export const maxDuration = 60;

const MAX_PDF_BYTES = 15 * 1024 * 1024;

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

interface Suggestion {
  tags: string[];
  levels: string[];
  year: number | null;
  department: string | null;
  schoolDepartment: string | null;
}

function buildPrompt(departments: string[], schoolDepartments: string[]) {
  return `당신은 교육청·학교 행정문서 분류 전문가입니다.
주어진 문서의 파일명과 본문(있는 경우)을 분석하여 다음을 추출하세요.

1. tags: 검색용 핵심 키워드 5~8개 (한국어 명사형, 구체적 주제어 위주)
   - "계획", "안내", "공문" 같은 형식어는 1개 이하
   - 년도, 기관명(교육청·학교 이름)은 태그에 넣지 말 것
2. levels: 대상 학교급 (유아/초등/중등/특수, 복수 가능)
   - 파일명·본문에 "유아", "초등", "중등", "특수"가 보이면 반드시 포함
   - "유치원", "초등학교", "중학교" 등도 해당 학교급으로 판단
3. year: 문서 생산년도 (예: 2026)
   - 파일명의 "2026학년도", "2026년", "2026." 등에서 추출
4. department: 발신·관련 교육청 과 (아래 목록 중 정확히 하나, 해당 없으면 null)
   목록: ${departments.join(", ")}
   - 파일명 끝 "-초등교육과" 형태, 본문 발신 기관명 참고
5. schoolDepartment: 학교 내부 부서 (아래 목록 중 정확히 하나, 해당 없으면 null)
   목록: ${schoolDepartments.join(", ")}`;
}

function buildResponseSchema(departments: string[], schoolDepartments: string[]) {
  return {
    type: Type.OBJECT,
    properties: {
      tags: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "검색용 핵심 키워드 태그 5~8개",
      },
      levels: {
        type: Type.ARRAY,
        items: {
          type: Type.STRING,
          enum: ["유아", "초등", "중등", "특수"],
        },
        description: "대상 학교급",
      },
      year: {
        type: Type.INTEGER,
        nullable: true,
        description: "문서 생산년도",
      },
      department: {
        type: Type.STRING,
        nullable: true,
        enum: departments,
        description: "교육청 과 (목록 중 하나, 없으면 null)",
      },
      schoolDepartment: {
        type: Type.STRING,
        nullable: true,
        enum: schoolDepartments,
        description: "학교 부서 (목록 중 하나, 없으면 null)",
      },
    },
    required: ["tags", "levels"],
  };
}

async function loadOptionLists(admin: ReturnType<typeof getAdminClient>) {
  const [deps, schoolDeps] = await Promise.all([
    admin.from("departments").select("name").order("sort_order"),
    admin.from("school_departments").select("name").order("sort_order"),
  ]);
  return {
    departments: (deps.data ?? []).map((r) => r.name as string),
    schoolDepartments: (schoolDeps.data ?? []).map((r) => r.name as string),
  };
}

async function callGemini(
  fileName: string,
  bodyText: string | null,
  pdfBase64: string | null,
  departments: string[],
  schoolDepartments: string[]
): Promise<Suggestion> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: `${buildPrompt(departments, schoolDepartments)}\n\n파일명: ${fileName}` }];

  if (pdfBase64) {
    parts.push({
      inlineData: { mimeType: "application/pdf", data: pdfBase64 },
    });
  } else if (bodyText) {
    parts.push({ text: `\n본문:\n${bodyText}` });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: [{ role: "user", parts }],
    config: {
      responseMimeType: "application/json",
      responseSchema: buildResponseSchema(departments, schoolDepartments),
    },
  });

  const parsed = JSON.parse(response.text ?? "{}");
  const raw: Suggestion = {
    tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 8) : [],
    levels: Array.isArray(parsed.levels) ? parsed.levels : [],
    year: typeof parsed.year === "number" ? parsed.year : null,
    department: pickFromList(parsed.department, departments),
    schoolDepartment: pickFromList(parsed.schoolDepartment, schoolDepartments),
  };

  return mergeSuggestion(raw, fileName, departments, schoolDepartments);
}

async function analyzeFile(
  fileName: string,
  buffer: ArrayBuffer | null,
  departments: string[],
  schoolDepartments: string[]
) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";

  if (buffer && ext === "pdf" && buffer.byteLength <= MAX_PDF_BYTES) {
    const base64 = Buffer.from(buffer).toString("base64");
    return callGemini(fileName, null, base64, departments, schoolDepartments);
  }
  if (buffer && ext === "hwpx") {
    try {
      const text = await extractHwpxText(buffer);
      return callGemini(fileName, text || null, null, departments, schoolDepartments);
    } catch {
      return callGemini(fileName, null, null, departments, schoolDepartments);
    }
  }
  return callGemini(fileName, null, null, departments, schoolDepartments);
}

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) {
    return NextResponse.json({ error: "인증 필요" }, { status: 401 });
  }
  const admin = getAdminClient();
  const { data: userData, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !userData.user) {
    return NextResponse.json({ error: "인증 실패" }, { status: 401 });
  }

  const { departments, schoolDepartments } = await loadOptionLists(admin);

  try {
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "file 필요" }, { status: 400 });
      }
      const suggestion = await analyzeFile(
        file.name,
        await file.arrayBuffer(),
        departments,
        schoolDepartments
      );
      return NextResponse.json(suggestion);
    }

    const body = await req.json();

    if (body.fileName && !body.documentId) {
      const suggestion = await analyzeFile(
        body.fileName,
        null,
        departments,
        schoolDepartments
      );
      return NextResponse.json(suggestion);
    }

    const { documentId } = body;
    if (!documentId) {
      return NextResponse.json({ error: "documentId 필요" }, { status: 400 });
    }
    const { data: doc } = await admin
      .from("documents")
      .select("file_name, storage_path")
      .eq("id", documentId)
      .single();
    if (!doc) {
      return NextResponse.json({ error: "문서 없음" }, { status: 404 });
    }
    const { data: blob, error: dlErr } = await admin.storage
      .from("documents")
      .download(doc.storage_path);
    if (dlErr || !blob) {
      return NextResponse.json({ error: "파일 다운로드 실패" }, { status: 500 });
    }
    const suggestion = await analyzeFile(
      doc.file_name,
      await blob.arrayBuffer(),
      departments,
      schoolDepartments
    );
    return NextResponse.json(suggestion);
  } catch (err) {
    console.error("suggest-tags error:", err);
    return NextResponse.json(
      { error: "AI 분석 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
