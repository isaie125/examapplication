// Teacher-facing AI grading preview for a single question + sample answer.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { type, prompt, model_answer, rubric, max_points, student_answer } = await req.json();
    if (!prompt || !student_answer) return json({ error: "prompt and student_answer required" }, 400);

    if (type === "mcq") {
      const correct = (model_answer || "").trim();
      const score = student_answer.trim() === correct ? Number(max_points || 1) : 0;
      return json({ score, max: Number(max_points || 1), feedback: score ? "Correct." : `Correct answer: ${correct}` });
    }

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "You are a fair, encouraging grader. Award partial credit. Use the tool to return a single grade." },
          { role: "user", content: JSON.stringify({ type, prompt, model_answer, rubric, max_points, student_answer }, null, 2) },
        ],
        tools: [{
          type: "function",
          function: {
            name: "grade",
            parameters: {
              type: "object",
              properties: {
                score: { type: "number" },
                feedback: { type: "string" },
              },
              required: ["score", "feedback"],
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "grade" } },
      }),
    });
    if (aiResp.status === 429) return json({ error: "Rate limit, try again." }, 429);
    if (aiResp.status === 402) return json({ error: "AI credits exhausted." }, 402);
    if (!aiResp.ok) return json({ error: "Grader unavailable" }, 500);
    const d = await aiResp.json();
    const tc = d.choices?.[0]?.message?.tool_calls?.[0];
    if (!tc) return json({ error: "No grade returned" }, 500);
    const args = JSON.parse(tc.function.arguments);
    const score = Math.max(0, Math.min(Number(max_points || 1), Number(args.score)));
    return json({ score, max: Number(max_points || 1), feedback: args.feedback });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

function json(b: unknown, status = 200) {
  return new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
