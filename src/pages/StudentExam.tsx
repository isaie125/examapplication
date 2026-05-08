import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { studentApi, studentSession } from "@/lib/studentApi";
import { toast } from "sonner";
import { AlertTriangle, Clock, Maximize, ShieldAlert } from "lucide-react";

export default function StudentExam() {
  const { examId } = useParams();
  const nav = useNavigate();
  const sess = studentSession.get();

  const [exam, setExam] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [attempt, setAttempt] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [started, setStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [violations, setViolations] = useState(0);
  const [showWarning, setShowWarning] = useState(false);
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!sess) { nav("/student/login"); return; }
    studentApi("start", { examId }).then(d => {
      setExam(d.exam); setQuestions(d.questions || []); setAttempt(d.attempt);
      setTimeLeft(d.exam.duration_minutes * 60);
    }).catch(e => { toast.error(e.message); nav("/student"); });
  }, [examId]);

  // Fullscreen handling once started
  useEffect(() => {
    if (!started) return;
    const onFsChange = () => {
      if (!document.fullscreenElement && !submittedRef.current) {
        setViolations(v => v + 1);
        setShowWarning(true);
        if (attempt) studentApi("violation", { attemptId: attempt.id }).catch(() => {});
      }
    };
    const onVis = () => {
      if (document.hidden && !submittedRef.current) {
        setViolations(v => v + 1);
        if (attempt) studentApi("violation", { attemptId: attempt.id }).catch(() => {});
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("visibilitychange", onVis);
    const blockKeys = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.preventDefault();
    };
    window.addEventListener("keydown", blockKeys);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", blockKeys);
    };
  }, [started, attempt]);

  // Timer
  useEffect(() => {
    if (!started) return;
    const t = setInterval(() => {
      setTimeLeft(s => {
        if (s <= 1) { submit(); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [started]);

  const enterFullscreen = async () => {
    try { await document.documentElement.requestFullscreen(); } catch {}
    setStarted(true);
  };
  const reenterFullscreen = async () => {
    try { await document.documentElement.requestFullscreen(); } catch {}
    setShowWarning(false);
  };

  const submit = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      await studentApi("submit", { attemptId: attempt.id, answers });
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      toast.success("Submitted! Calculating results…");
      nav(`/student/result/${attempt.id}`);
    } catch (e: any) {
      toast.error(e.message);
      submittedRef.current = false;
      setSubmitting(false);
    }
  };

  if (!exam) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading exam…</div>;

  // Pre-start screen
  if (!started) {
    return (
      <div className="grid min-h-screen place-items-center bg-gradient-paper p-4">
        <Card className="max-w-lg rounded-2xl p-8 shadow-elegant">
          <h1 className="font-display text-3xl font-black">{exam.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{exam.subject} · {exam.duration_minutes} minutes · {questions.length} questions</p>

          <div className="mt-6 space-y-3 rounded-xl border bg-muted/30 p-4 text-sm">
            <p className="flex items-start gap-2"><Maximize className="mt-0.5 h-4 w-4 text-primary" /><span>The exam will open in <b>fullscreen</b>. Don't exit — leaving fullscreen or switching tabs is recorded as a violation.</span></p>
            <p className="flex items-start gap-2"><Clock className="mt-0.5 h-4 w-4 text-primary" /><span>You have <b>{exam.duration_minutes} minutes</b>. The exam auto-submits when time runs out.</span></p>
            <p className="flex items-start gap-2"><ShieldAlert className="mt-0.5 h-4 w-4 text-primary" /><span>Answer carefully. AI grades your work right after you submit.</span></p>
          </div>

          <Button onClick={enterFullscreen} size="lg" className="mt-6 w-full rounded-full bg-gradient-hero">
            Start exam in fullscreen
          </Button>
          <Button variant="ghost" onClick={() => nav("/student")} className="mt-2 w-full">Cancel</Button>
        </Card>
      </div>
    );
  }

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  return (
    <div className="min-h-screen bg-background">
      {/* Fixed exam bar */}
      <div className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <div>
            <div className="font-display text-lg font-bold">{exam.title}</div>
            <div className="text-xs text-muted-foreground">{questions.length} questions</div>
          </div>
          <div className="flex items-center gap-4">
            {violations > 0 && (
              <span className="flex items-center gap-1 text-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" /> {violations} violation{violations > 1 ? "s" : ""}
              </span>
            )}
            <div className={`rounded-full px-4 py-1.5 font-mono text-sm font-bold ${timeLeft < 60 ? "bg-destructive text-destructive-foreground" : "bg-primary text-primary-foreground"}`}>
              {String(mins).padStart(2,"0")}:{String(secs).padStart(2,"0")}
            </div>
            <Button onClick={submit} disabled={submitting} className="rounded-full bg-gradient-hero">
              {submitting ? "Submitting…" : "Submit"}
            </Button>
          </div>
        </div>
      </div>

      <main className="container mx-auto max-w-3xl space-y-6 px-4 py-8">
        {questions.map((q, i) => (
          <Card key={q.id} className="rounded-2xl p-6 shadow-soft">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Question {i + 1} · {q.points} pts</div>
            <h3 className="mt-1 font-display text-xl font-bold">{q.prompt}</h3>
            <div className="mt-4">
              {q.type === "mcq" && q.options && (
                <div className="space-y-2">
                  {q.options.map((opt: string) => (
                    <label key={opt} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${answers[q.id] === opt ? "border-primary bg-primary/5" : "hover:bg-muted"}`}>
                      <input type="radio" name={q.id} checked={answers[q.id] === opt} onChange={() => setAnswers(a => ({...a, [q.id]: opt}))} className="accent-primary" />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              )}
              {q.type === "coding" && (
                <div className="space-y-2">
                  <Textarea rows={10} className="font-mono text-xs" value={answers[q.id] || ""} onChange={e => setAnswers(a => ({...a, [q.id]: e.target.value}))} placeholder="# Write your code here\n# (Python, JavaScript, or other language)" />
                </div>
              )}
              {q.type === "matching" && q.options && (() => {
                const mapping = q.correct_answer ? JSON.parse(q.correct_answer) : {};
                const definitions = Object.values(mapping) as string[];
                const studentAnswers = answers[q.id] ? JSON.parse(answers[q.id]) : {};

                return (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <h4 className="font-semibold mb-3">Terms</h4>
                        <div className="space-y-2">
                          {q.options.map((term: string, idx: number) => (
                            <div key={idx} className="flex items-center gap-3 p-2 rounded border">
                              <span className="font-medium min-w-0 flex-1">{term}</span>
                              <span className="text-muted-foreground">→</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-semibold mb-3">Definitions</h4>
                        <div className="space-y-2">
                          {q.options.map((term: string, idx: number) => {
                            const correctDef = mapping[term];
                            return (
                              <div key={idx} className="p-2 rounded border bg-muted/30">
                                <select
                                  className="w-full p-2 border rounded"
                                  value={studentAnswers[term] || ""}
                                  onChange={e => {
                                    const nextAnswers = { ...studentAnswers, [term]: e.target.value };
                                    setAnswers(a => ({...a, [q.id]: JSON.stringify(nextAnswers)}));
                                  }}
                                >
                                  <option value="">Select definition...</option>
                                  {definitions.map((def: string, defIdx: number) => (
                                    <option key={defIdx} value={def}>{def}</option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
              {q.type === "short" && (
                <Textarea rows={3} value={answers[q.id] || ""} onChange={e => setAnswers(a => ({...a, [q.id]: e.target.value}))} placeholder="Your answer…" />
              )}
              {q.type === "essay" && (
                <Textarea rows={8} value={answers[q.id] || ""} onChange={e => setAnswers(a => ({...a, [q.id]: e.target.value}))} placeholder="Write your essay here…" />
              )}
            </div>
          </Card>
        ))}

        <Button onClick={submit} disabled={submitting} size="lg" className="w-full rounded-full bg-gradient-hero">
          {submitting ? "Submitting…" : "Finish & submit exam"}
        </Button>
      </main>

      {/* Fullscreen warning overlay */}
      {showWarning && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/95 p-4 backdrop-blur">
          <Card className="max-w-md rounded-2xl border-destructive p-8 text-center shadow-elegant">
            <AlertTriangle className="mx-auto h-10 w-10 text-destructive" />
            <h2 className="mt-3 font-display text-2xl font-black">Stay in fullscreen</h2>
            <p className="mt-2 text-sm text-muted-foreground">Leaving fullscreen during an exam is recorded. Click below to return immediately.</p>
            <Button onClick={reenterFullscreen} className="mt-5 w-full rounded-full bg-gradient-hero">Return to exam</Button>
          </Card>
        </div>
      )}
    </div>
  );
}
