import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { DocumentRow, Level } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const query = sp.get("q") ?? "";
    const page = Math.max(1, Number(sp.get("page") ?? "1"));
    const pageSize = Math.min(50, Math.max(1, Number(sp.get("pageSize") ?? "20")));
    const levels = (sp.get("levels") ?? "")
      .split(",")
      .filter(Boolean) as Level[];
    const yearRaw = sp.get("year");
    const year = yearRaw ? Number(yearRaw) : null;
    const department = sp.get("department") || null;
    const schoolDepartment = sp.get("schoolDepartment") || null;
    const schoolName = sp.get("schoolName") || null;

    const supabase = getSupabaseAdmin();
    let q = supabase
      .from("documents")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    const term = query.trim();
    if (term) {
      for (const word of term.split(/\s+/)) {
        q = q.ilike("search_text", `%${word}%`);
      }
    }
    if (levels.length > 0) q = q.overlaps("levels", levels);
    if (year !== null && !Number.isNaN(year)) q = q.eq("year", year);
    if (department) q = q.eq("department", department);
    if (schoolDepartment) q = q.eq("school_department", schoolDepartment);
    if (schoolName) q = q.eq("school_name", schoolName);

    const from = (page - 1) * pageSize;
    q = q.range(from, from + pageSize - 1);

    const { data, error, count } = await q;
    if (error) {
      console.error("[api/search]", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      rows: (data ?? []) as DocumentRow[],
      total: count ?? 0,
    });
  } catch (err) {
    console.error("[api/search]", err);
    return NextResponse.json(
      { error: "검색 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
