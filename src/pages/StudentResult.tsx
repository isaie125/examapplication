import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { studentApi, studentSession } from "@/lib/studentApi";
import { CheckCircle2, XCircle, Sparkles, Trophy } from "lucide-react";

export default function StudentResult() {
  const { attemptId } = useParams();
  const nav = useNavigate();
  const sess = studentSession.get();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!sess) { nav("/student/login"); return; }
    studentApi("result", { attemptId }).then(setData);
  }, [attemptId]);

  if (!data) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;

  const pct = data.attempt.max_score ? Math.round((Number(data.attempt.total_score) / Number(data.attempt.max_score)) * 100) : 0;

  return (
    <div className="min-h-screen bg-gradient-paper">
      <header className="border-b bg-card/60 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/student" className="font-display text-xl font-bold">← Back to dashboard</Link>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-4 py-10">
        <Card className="rounded-3xl bg-gradient-hero p-10 text-center text-primary-foreground shadow-elegant">
          <Trophy className="mx-auto h-12 w-12" />
          <p className="mt-3 text-sm uppercase tracking-widest opacity-80">Your score</p>
          <div className="font-display text-7xl font-black">{pct}%</div>
          <p className="mt-1 text-lg opacity-90">{data.attempt.total_score} / {data.attempt.max_score} points</p>
        </Card>

        <h2 className="mt-10 font-display text-2xl font-black">Question breakdown</h2>
        <div className="mt-4 space-y-4">
          {data.questions.map((q: any, i: number) => {
            const a = data.answers.find((x: any) => x.question_id === q.id);
            const score = Number(a?.score || 0);
            const max = Number(q.points);
            const correct = score === max;
            return (
              <Card key={q.id} className="rounded-2xl p-5 shadow-soft">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="text-xs uppercase tracking-wide text-muted-foreground">Q{i+1} · {q.type}</div>
                    <div className="mt-1 font-medium">{q.prompt}</div>
                  </div>
                  <div className={`flex items-center gap-1 text-sm font-bold ${correct ? "text-success" : score > 0 ? "text-secondary" : "text-destructive"}`}>
                    {correct ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {score} / {max}
                  </div>
                </div>
                {a?.response && (
                  <div className={`mt-3 rounded-lg p-3 text-sm ${q.type === "coding" ? "bg-muted/50 font-mono text-xs" : "bg-muted/50"}`}>
                    <div className="text-xs font-semibold uppercase text-muted-foreground">Your answer</div>
                    <div className="mt-1 whitespace-pre-wrap">{a.response}</div>
                  </div>
                )}
                {a?.ai_feedback && (
                  <div className="mt-2 flex gap-2 rounded-lg bg-gradient-warm p-3 text-sm text-primary">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <div>{a.ai_feedback}</div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <Button asChild className="mt-8 w-full rounded-full bg-gradient-hero">
          <Link to="/student">Back to dashboard</Link>
        </Button>
      </main>
    </div>
  );
}
