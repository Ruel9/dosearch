import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

/** 요청자의 토큰을 검증하고 admin 인지 확인. admin이면 admin client 반환 */
async function authorize(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;

  const admin = getAdminClient();
  const { data: userData, error } = await admin.auth.getUser(token);
  if (error || !userData.user) return null;

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .single();
  if (profile?.role !== "admin") return null;

  return admin;
}

// 사용자 목록 조회
export async function GET(req: NextRequest) {
  const admin = await authorize(req);
  if (!admin) return NextResponse.json({ error: "권한 없음" }, { status: 403 });

  const { data: profiles } = await admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  const { data: usersData } = await admin.auth.admin.listUsers({
    perPage: 1000,
  });
  const emailById = new Map(usersData.users.map((u) => [u.id, u.email]));

  const result = (profiles ?? []).map((p) => ({
    ...p,
    email: emailById.get(p.id) ?? "",
  }));
  return NextResponse.json({ users: result });
}

// 계정 생성
export async function POST(req: NextRequest) {
  const admin = await authorize(req);
  if (!admin) return NextResponse.json({ error: "권한 없음" }, { status: 403 });

  const body = await req.json();
  const { email, password, name, school_name, role } = body;
  if (!email || !password || !name || !school_name) {
    return NextResponse.json(
      { error: "필수 항목이 누락되었습니다." },
      { status: 400 }
    );
  }

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    name,
    school_name,
    role: role === "admin" ? "admin" : "user",
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

// 계정 삭제
export async function DELETE(req: NextRequest) {
  const admin = await authorize(req);
  if (!admin) return NextResponse.json({ error: "권한 없음" }, { status: 403 });

  const { userId } = await req.json();
  if (!userId) {
    return NextResponse.json({ error: "userId 필요" }, { status: 400 });
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
