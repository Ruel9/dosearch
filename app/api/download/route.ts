import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(request: NextRequest) {
  try {
    const storagePath = request.nextUrl.searchParams.get("path");
    if (!storagePath || storagePath.includes("..")) {
      return NextResponse.json({ error: "잘못된 경로입니다." }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin()
      .storage.from("documents")
      .createSignedUrl(storagePath, 60 * 10, { download: true });

    if (error) {
      console.error("[api/download]", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ url: data.signedUrl });
  } catch (err) {
    console.error("[api/download]", err);
    return NextResponse.json(
      { error: "다운로드 링크 생성에 실패했습니다." },
      { status: 500 }
    );
  }
}
