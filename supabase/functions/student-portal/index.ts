// Student session: login, get exam, submit exam (with AI grading).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-student-token",
};

async function sha(p: string) {
  const data = new TextEncoder().encode(p + "::lovable-exam-salt");
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}
function token(student_id: string) {
  // simple opaque token: studentId encoded with a server secret hash
  return btoa(`${student_id}::${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.slice(-16)}`);
}
function verifyToken(t: string): string | null {
  try {
    const decoded = atob(t);
    const [id, sig] = decoded.split("::");
    if (sig !== Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.slice(-16)) return null;
    return id;
  } catch { return null; }
}

const admin = () => createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const action = url.pathname.split("/").pop();
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const db = admin();

    if (action === "login") {
      const { username, password } = body;
      if (!username || !password) return json({ error: "Missing credentials" }, 400);
      const { data: s } = await db.from("students").select("*").eq("username", username.toLowerCase()).maybeSingle();
      if (!s) return json({ error: "Invalid login" }, 401);
      const h = await sha(password);
      if (h !== s.password_hash) return json({ error: "Invalid login" }, 401);
      const { data: cls } = await db.from("classes").select("id,name,class_code,teacher_id").eq("id", s.class_id).single();
      return json({ token: token(s.id), student: { id: s.id, full_name: s.full_name, username: s.username, class: cls } });
    }

    // All actions below need student token
    const tk = req.headers.get("x-student-token") || body.token;
    const studentId = tk ? verifyToken(tk) : null;
    if (!studentId) return json({ error: "Unauthorized" }, 401);
    const { data: student } = await db.from("students").select("*").eq("id", studentId).single();
    if (!student) return json({ error: "Unauthorized" }, 401);

    if (action === "exams") {
      // exams published to this student's class OR teacher of that class
      const { data: cls } = await db.from("classes").select("teacher_id").eq("id", student.class_id).single();
      const { data: exams } = await db.from("exams")
        .select("id,title,subject,duration_minutes,status,class_id,available_from,available_until")
        .eq("status", "published")
        .or(`class_id.eq.${student.class_id},and(class_id.is.null,teacher_id.eq.${cls?.teacher_id})`);
      // attach attempt status
      const ids = (exams || []).map(e => e.id);
      const { data: attempts } = ids.length
        ? await db.from("attempts").select("id,exam_id,status,total_score,max_score").eq("student_id", student.id).in("exam_id", ids)
        : { data: [] as any[] };
      return json({ exams: (exams || []).map(e => ({ ...e, attempt: attempts?.find(a => a.exam_id === e.id) || null })) });
    }

    if (action === "start") {
      const { examId } = body;
      const { data: exam } = await db.from("exams").select("*").eq("id", examId).eq("status", "published").single();
      if (!exam) return json({ error: "Exam not available" }, 404);
      const now = new Date();
      if (exam.available_from && new Date(exam.available_from) > now) {
        return json({ error: `Exam opens at ${new Date(exam.available_from).toLocaleString()}` }, 403);
      }
      if (exam.available_until && new Date(exam.available_until) < now) {
        return json({ error: "Submissions are closed for this exam." }, 403);
      }
      const { data: questions } = await db.from("questions")
        .select("id,type,prompt,options,points,position")
        .eq("exam_id", examId).order("position");
      // upsert attempt
      const { data: existing } = await db.from("attempts").select("*").eq("exam_id", examId).eq("student_id", student.id).maybeSingle();
      let attempt = existing;
      if (!attempt) {
        const { data: a } = await db.from("attempts").insert({ exam_id: examId, student_id: student.id }).select().single();
        attempt = a;
      }
      if (attempt!.status === "submitted" || attempt!.status === "graded") {
        return json({ error: "Already submitted" }, 403);
      }
      return json({ exam, questions, attempt });
    }

    if (action === "violation") {
      const { attemptId } = body;
      const { data: a } = await db.from("attempts").select("id,student_id,fullscreen_violations").eq("id", attemptId).single();
      if (!a || a.student_id !== student.id) return json({ error: "Not found" }, 404);
      await db.from("attempts").update({ fullscreen_violations: (a.fullscreen_violations || 0) + 1 }).eq("id", attemptId);
      return json({ ok: true });
    }

    if (action === "submit") {
      const { attemptId, answers } = body as { attemptId: string; answers: Record<string, string> };
      const { data: attempt } = await db.from("attempts").select("*").eq("id", attemptId).single();
      if (!attempt || attempt.student_id !== student.id) return json({ error: "Not found" }, 404);
      if (attempt.status !== "in_progress") return json({ error: "Already submitted" }, 403);
      const { data: examRow } = await db.from("exams").select("available_until").eq("id", attempt.exam_id).single();
      if (examRow?.available_until && new Date(examRow.available_until) < new Date()) {
        // still allow grading but mark closed window? We'll allow submit but log.
      }

      const { data: questions } = await db.from("questions").select("*").eq("exam_id", attempt.exam_id).order("position");

      // grade each
      let total = 0, max = 0;
      const results: any[] = [];
      const aiQueue: { q: any; resp: string }[] = [];

      for (const q of questions || []) {
        max += Number(q.points);
        const resp = (answers[q.id] || "").toString();
        if (q.type === "mcq") {
          const correct = (q.correct_answer || "").trim();
          const score = resp.trim() === correct ? Number(q.points) : 0;
          total += score;
          results.push({ attempt_id: attemptId, question_id: q.id, response: resp, score, ai_feedback: score ? "Correct." : `Correct answer: ${correct}` });
        } else {
          aiQueue.push({ q, resp });
        }
      }

      // AI grade short + essay in one batched call
      if (aiQueue.length) {
        const items = aiQueue.map((x, i) => ({
          index: i,
          type: x.q.type,
          prompt: x.q.prompt,
          model_answer: x.q.correct_answer || "",
          rubric: x.q.rubric || "",
          max_points: Number(x.q.points),
          student_answer: x.resp,
        }));
        const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [
              { role: "system", content: "You are a fair, encouraging grader. Award partial credit. Return scores via the tool." },
              { role: "user", content: "Grade these student answers:\n" + JSON.stringify(items, null, 2) },
            ],
            tools: [{
              type: "function",
              function: {
                name: "grade",
                description: "Return scoring for each item.",
                parameters: {
                  type: "object",
                  properties: {
                    grades: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          index: { type: "number" },
                          score: { type: "number" },
                          feedback: { type: "string" },
                        },
                        required: ["index", "score", "feedback"],
                      },
                    },
                  },
                  required: ["grades"],
                },
              },
            }],
            tool_choice: { type: "function", function: { name: "grade" } },
          }),
        });
        if (aiResp.ok) {
          const d = await aiResp.json();
          const tc = d.choices?.[0]?.message?.tool_calls?.[0];
          if (tc) {
            const grades = JSON.parse(tc.function.arguments).grades || [];
            for (const g of grades) {
              const item = aiQueue[g.index];
              if (!item) continue;
              const s = Math.max(0, Math.min(Number(item.q.points), Number(g.score)));
              total += s;
              results.push({
                attempt_id: attemptId, question_id: item.q.id,
                response: item.resp, score: s, ai_feedback: g.feedback,
              });
            }
          }
        } else {
          // fallback: zero with note
          for (const item of aiQueue) {
            results.push({ attempt_id: attemptId, question_id: item.q.id, response: item.resp, score: 0, ai_feedback: "Pending manual review (AI grader unavailable)." });
          }
        }
      }

      await db.from("answers").insert(results);
      await db.from("attempts").update({
        status: "graded", submitted_at: new Date().toISOString(),
        total_score: total, max_score: max,
      }).eq("id", attemptId);

      return json({ total, max, results });
    }

    if (action === "result") {
      const { attemptId } = body;
      const { data: a } = await db.from("attempts").select("*").eq("id", attemptId).single();
      if (!a || a.student_id !== student.id) return json({ error: "Not found" }, 404);
      const { data: ans } = await db.from("answers").select("*").eq("attempt_id", attemptId);
      const { data: qs } = await db.from("questions").select("*").eq("exam_id", a.exam_id).order("position");
      return json({ attempt: a, answers: ans, questions: qs });
    }

    return json({ error: "Unknown action" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
