// Generate exam questions via Lovable AI, then persist
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

    const body = await req.json();
    const {
      title, subject, gradeLevel, topic, duration,
      numMcq = 5, numShort = 2, numEssay = 1, numCoding = 0, numMatching = 0,
      classId, sourceMaterial = "",
    } = body;

    const sys = `You are an expert exam author. Output ONLY valid JSON matching the requested tool schema. Create high-quality, age-appropriate questions.`;
    const user_prompt = `Create an exam:
Title: ${title}
Subject: ${subject}
Grade level: ${gradeLevel || "general"}
Topic / curriculum focus: ${topic}
${sourceMaterial ? `Reference material:\n${sourceMaterial.slice(0, 6000)}` : ""}

Generate exactly:
- ${numMcq} multiple-choice questions (4 options each, 1 correct)
- ${numShort} short-answer questions (concise model answer)
- ${numEssay} essay questions (with marking rubric)
- ${numCoding} coding questions (with sample solution)
- ${numMatching} matching questions (4-6 term-definition pairs each)

Each question must have a "points" field (MCQ=1, short=3, essay=10, coding=10, matching=5).`;

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: sys },
          { role: "user", content: user_prompt },
        ],
        tools: [{
          type: "function",
          function: {
            name: "create_exam",
            description: "Return the generated exam questions.",
            parameters: {
              type: "object",
              properties: {
                questions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string", enum: ["mcq", "short", "essay", "coding", "matching"] },
                      prompt: { type: "string" },
                      options: { type: "array", items: { type: "string" } },
                      correct_answer: { type: "string" },
                      rubric: { type: "string" },
                      points: { type: "number" },
                    },
                    required: ["type", "prompt", "points"],
                  },
                },
              },
              required: ["questions"],
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "create_exam" } },
      }),
    });

    if (!aiResp.ok) {
      const t = await aiResp.text();
      if (aiResp.status === 429) return json({ error: "AI rate limit, try again shortly." }, 429);
      if (aiResp.status === 402) return json({ error: "AI credits exhausted. Add funds in Settings → Workspace → Usage." }, 402);
      return json({ error: "AI error: " + t }, 500);
    }
    const aiData = await aiResp.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) return json({ error: "AI did not return questions" }, 500);
    const parsed = JSON.parse(toolCall.function.arguments);

    // Use service-role to insert questions safely after auth check
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: exam, error: examErr } = await admin
      .from("exams")
      .insert({
        teacher_id: user.id,
        class_id: classId || null,
        title, subject,
        duration_minutes: duration || 30,
        status: "draft",
      })
      .select()
      .single();
    if (examErr) return json({ error: examErr.message }, 500);

    const rows = parsed.questions.map((q: any, i: number) => ({
      exam_id: exam.id,
      type: q.type,
      prompt: q.prompt,
      options: q.options || null,
      correct_answer: q.correct_answer || null,
      rubric: q.rubric || null,
      points: q.points || 1,
      position: i,
    }));
    const { error: qErr } = await admin.from("questions").insert(rows);
    if (qErr) return json({ error: qErr.message }, 500);

    return json({ exam, questionCount: rows.length });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
