// Create students in bulk: generate username (firstname+classcode) and a random password.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function slug(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}
function randPwd(n = 8) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  const arr = new Uint32Array(n);
  crypto.getRandomValues(arr);
  for (let i = 0; i < n; i++) s += chars[arr[i] % chars.length];
  return s;
}
async function sha(p: string) {
  const data = new TextEncoder().encode(p + "::lovable-exam-salt");
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing auth" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { classId, names } = await req.json() as { classId: string; names: string[] };
    if (!classId || !Array.isArray(names) || names.length === 0)
      return json({ error: "classId and names required" }, 400);

    const { data: cls, error: cErr } = await supabase.from("classes").select("*").eq("id", classId).single();
    if (cErr || !cls) return json({ error: "Class not found" }, 404);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const created: any[] = [];
    for (const raw of names) {
      const fullName = raw.trim();
      if (!fullName) continue;
      const first = slug(fullName.split(/\s+/)[0]);
      let username = `${first}.${cls.class_code.toLowerCase()}`;
      // ensure unique
      let suffix = 0;
      while (true) {
        const candidate = suffix === 0 ? username : `${username}${suffix}`;
        const { data: exists } = await admin.from("students").select("id").eq("username", candidate).maybeSingle();
        if (!exists) { username = candidate; break; }
        suffix++;
      }
      const password = randPwd(8);
      const password_hash = await sha(password);
      const { data, error } = await admin.from("students").insert({
        class_id: classId, full_name: fullName, username, password_hash, password_plain: password,
      }).select().single();
      if (!error && data) created.push(data);
    }
    return json({ created });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
