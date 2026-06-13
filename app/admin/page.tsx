"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { getSupabase } from "@/lib/supabase";
import { ListOption } from "@/lib/types";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  school_name: string;
  role: "user" | "admin";
  created_at: string;
}

export default function AdminPage() {
  const { session, profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  if (!session) return null;
  if (profile && !isAdmin) {
    return (
      <p className="py-10 text-center text-slate-500">
        관리자만 접근할 수 있는 페이지입니다.
      </p>
    );
  }
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">관리자</h1>
      <UserManager />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ListManager table="departments" title="과 (교육청) 목록" />
        <ListManager table="school_departments" title="부서 (학교) 목록" />
      </div>
    </div>
  );
}

function UserManager() {
  const { session } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [form, setForm] = useState({
    email: "",
    password: "",
    name: "",
    school_name: "",
    role: "user",
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const authHeader = useCallback(
    () => ({
      Authorization: `Bearer ${session?.access_token}`,
      "Content-Type": "application/json",
    }),
    [session]
  );

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/admin/users", { headers: authHeader() });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
    }
  }, [authHeader]);

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(loadUsers, 0);
    return () => clearTimeout(timer);
  }, [session, loadUsers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: authHeader(),
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(`생성 실패: ${data.error}`);
    } else {
      setMessage(`계정이 생성되었습니다: ${form.email}`);
      setForm({ email: "", password: "", name: "", school_name: "", role: "user" });
      loadUsers();
    }
    setBusy(false);
  }

  async function handleDelete(user: AdminUser) {
    if (!confirm(`${user.name} (${user.email}) 계정을 삭제하시겠습니까?`)) return;
    const res = await fetch("/api/admin/users", {
      method: "DELETE",
      headers: authHeader(),
      body: JSON.stringify({ userId: user.id }),
    });
    if (res.ok) loadUsers();
    else alert("삭제에 실패했습니다.");
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 font-semibold">계정 관리</h2>

      <form
        onSubmit={handleCreate}
        className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          type="email"
          required
          placeholder="이메일"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm lg:col-span-2"
        />
        <input
          type="text"
          required
          minLength={6}
          placeholder="초기 비밀번호"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          required
          placeholder="이름"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          required
          placeholder="소속 학교"
          value={form.school_name}
          onChange={(e) => setForm({ ...form, school_name: e.target.value })}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-md border border-slate-300 px-2 py-2 text-sm"
          >
            <option value="user">일반</option>
            <option value="admin">관리자</option>
          </select>
          <button
            type="submit"
            disabled={busy}
            className="flex-1 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            발급
          </button>
        </div>
      </form>
      {message && <p className="mb-4 text-sm text-slate-600">{message}</p>}

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-slate-500">
            <th className="py-2 font-medium">이메일</th>
            <th className="py-2 font-medium">이름</th>
            <th className="py-2 font-medium">소속 학교</th>
            <th className="py-2 font-medium">권한</th>
            <th className="py-2"></th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b border-slate-100">
              <td className="py-2">{u.email}</td>
              <td className="py-2">{u.name}</td>
              <td className="py-2">{u.school_name}</td>
              <td className="py-2">
                {u.role === "admin" ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
                    관리자
                  </span>
                ) : (
                  "일반"
                )}
              </td>
              <td className="py-2 text-right">
                <button
                  onClick={() => handleDelete(u)}
                  className="text-xs text-red-500 hover:underline"
                >
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListManager({
  table,
  title,
}: {
  table: "departments" | "school_departments";
  title: string;
}) {
  const [items, setItems] = useState<ListOption[]>([]);
  const [newName, setNewName] = useState("");

  const load = useCallback(async () => {
    const { data } = await getSupabase()
      .from(table)
      .select("*")
      .order("sort_order")
      .order("name");
    setItems((data ?? []) as ListOption[]);
  }, [table]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const { error } = await getSupabase()
      .from(table)
      .insert({ name, sort_order: items.length + 1 });
    if (error) {
      alert("추가에 실패했습니다. (중복 여부를 확인하세요)");
      return;
    }
    setNewName("");
    load();
  }

  async function handleRemove(item: ListOption) {
    if (!confirm(`"${item.name}" 항목을 삭제하시겠습니까?`)) return;
    await getSupabase().from(table).delete().eq("id", item.id);
    load();
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 font-semibold">{title}</h2>
      <form onSubmit={handleAdd} className="mb-3 flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="새 항목 이름"
          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          추가
        </button>
      </form>
      <ul className="divide-y divide-slate-100">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between py-2 text-sm"
          >
            <span>{item.name}</span>
            <button
              onClick={() => handleRemove(item)}
              className="text-xs text-red-500 hover:underline"
            >
              삭제
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
