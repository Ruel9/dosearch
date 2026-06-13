import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ListOption } from "@/lib/types";

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const [deps, schoolDeps, schools, years] = await Promise.all([
      supabase.from("departments").select("*").order("sort_order"),
      supabase.from("school_departments").select("*").order("sort_order"),
      supabase.rpc("list_school_names"),
      supabase.rpc("list_years"),
    ]);

    if (deps.error) throw deps.error;
    if (schoolDeps.error) throw schoolDeps.error;
    if (schools.error) throw schools.error;
    if (years.error) throw years.error;

    return NextResponse.json({
      departments: (deps.data ?? []) as ListOption[],
      schoolDepartments: (schoolDeps.data ?? []) as ListOption[],
      schoolNames: ((schools.data ?? []) as { school_name: string }[]).map(
        (r) => r.school_name
      ),
      years: ((years.data ?? []) as { year: number }[]).map((r) => r.year),
    });
  } catch (err) {
    console.error("[api/filter-options]", err);
    return NextResponse.json(
      { error: "필터 목록을 불러오지 못했습니다." },
      { status: 500 }
    );
  }
}
