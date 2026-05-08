import { supabase } from "@/integrations/supabase/client";

const URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/student-portal`;

export type StudentSession = {
  token: string;
  student: { id: string; full_name: string; username: string; class: { id: string; name: string; class_code: string } };
};

export const studentSession = {
  get(): StudentSession | null {
    const raw = sessionStorage.getItem("student_session");
    return raw ? JSON.parse(raw) : null;
  },
  set(s: StudentSession) { sessionStorage.setItem("student_session", JSON.stringify(s)); },
  clear() { sessionStorage.removeItem("student_session"); },
};

export async function studentApi(action: string, body: any = {}) {
  const sess = studentSession.get();
  const res = await fetch(`${URL}/${action}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      ...(sess && action !== "login" ? { "x-student-token": sess.token } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
