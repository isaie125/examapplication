import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, GraduationCap, Send, Eye, Clock, AlertTriangle, CheckCircle2, MinusCircle, UserPlus } from "lucide-react";

type Attempt = {
  id: string;
  status: string;
  total_score: number | null;
  max_score: number | null;
  fullscreen_violations: number;
  started_at: string | null;
  submitted_at: string | null;
};

export default function TeacherResults() {
  const { examId } = useParams();
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [exam, setExam] = useState<any>(null);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<any[]>([]);

  useEffect(() => { if (!loading && !user) nav("/teacher/login"); }, [loading, user, nav]);

  const load = async () => {
    if (!examId) return;
    const { data: e } = await supabase.from("exams").select("*, classes(name)").eq("id", examId).single();
    setExam(e);
    const [{ data: c }, { data: q }] = await Promise.all([
      supabase.from("classes").select("*").order("created_at", { ascending: false }),
      supabase.from("questions").select("*").eq("exam_id", examId).order("position"),
    ]);
    setClasses(c || []);
    setQuestions(q || []);
    if (e?.class_id) {
      const { data: st } = await supabase.from("students").select("*").eq("class_id", e.class_id).order("full_name");
      setStudents(st || []);
    } else setStudents([]);
    const { data: at } = await supabase.from("attempts").select("*").eq("exam_id", examId);
    setAttempts((at || []) as any);
    const ids = (at || []).map(a => a.id);
    if (ids.length) {
      const { data: ans } = await supabase.from("answers").select("*").in("attempt_id", ids);
      setAnswers(ans || []);
    } else setAnswers([]);
  };

  useEffect(() => { if (user) load(); }, [user, examId]);

  const rows = useMemo(() => {
    return students.map(s => {
      const a = attempts.find(at => (at as any).student_id === s.id) || null;
      return { student: s, attempt: a as Attempt | null };
    });
  }, [students, attempts]);

  const stats = useMemo(() => {
    const submitted = rows.filter(r => r.attempt && (r.attempt.status === "submitted" || r.attempt.status === "graded"));
    const avg = submitted.length
      ? submitted.reduce((s, r) => s + ((r.attempt!.total_score || 0) / Math.max(1, r.attempt!.max_score || 1)), 0) / submitted.length * 100
      : 0;
    return { total: rows.length, submitted: submitted.length, avg: Math.round(avg) };
  }, [rows]);

  const assignToClass = async (classId: string) => {
    const { error } = await supabase.from("exams").update({ class_id: classId, status: "published" }).eq("id", examId!);
    if (error) return toast.error(error.message);
    toast.success("Exam assigned & published to class");
    load();
  };

  if (loading || !exam) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;

  const fmt = (iso: string | null) => iso ? new Date(iso).toLocaleString() : "—";

  return (
    <div className="min-h-screen bg-gradient-paper">
      <header className="border-b bg-card/60 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/teacher" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-hero">
              <GraduationCap className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-display text-xl font-bold">Examly</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild><Link to="/teacher"><ArrowLeft className="mr-2 h-4 w-4" />Dashboard</Link></Button>
            <Button variant="outline" size="sm" asChild><Link to={`/teacher/exam/${examId}`}>Edit exam</Link></Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-black">{exam.title} · Results</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {exam.subject} · {exam.classes?.name || "no class assigned"} · {exam.duration_minutes} min
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={exam.status === "published" ? "default" : "secondary"} className={exam.status === "published" ? "bg-success" : ""}>{exam.status}</Badge>
            <AssignDialog classes={classes} currentClassId={exam.class_id} onAssign={assignToClass} />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="rounded-2xl p-6 shadow-soft">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Assigned</div>
            <div className="font-display text-3xl font-black">{stats.total}</div>
            <div className="text-xs text-muted-foreground">students in class</div>
          </Card>
          <Card className="rounded-2xl p-6 shadow-soft">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Submitted</div>
            <div className="font-display text-3xl font-black">{stats.submitted}</div>
            <div className="text-xs text-muted-foreground">{stats.total ? Math.round(stats.submitted / stats.total * 100) : 0}% completion</div>
          </Card>
          <Card className="rounded-2xl p-6 shadow-soft">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Average score</div>
            <div className="font-display text-3xl font-black">{stats.avg}%</div>
            <div className="text-xs text-muted-foreground">across submissions</div>
          </Card>
        </div>

        <Card className="rounded-2xl p-6 shadow-soft">
          <h2 className="mb-4 font-display text-lg font-bold">Student attempts</h2>
          {rows.length === 0 && (
            <p className="text-sm text-muted-foreground">No students in this class yet. Assign the exam to a class with students.</p>
          )}
          {rows.length > 0 && (
            <div className="overflow-hidden rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="p-3">Student</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Started</th>
                    <th className="p-3">Submitted</th>
                    <th className="p-3">Flags</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ student, attempt }) => {
                    const pct = attempt?.total_score != null && attempt.max_score
                      ? Math.round((attempt.total_score / attempt.max_score) * 100) : null;
                    return (
                      <tr key={student.id} className="border-t">
                        <td className="p-3">
                          <div className="font-medium">{student.full_name}</div>
                          <div className="text-xs text-muted-foreground font-mono">{student.username}</div>
                        </td>
                        <td className="p-3">
                          {!attempt && <span className="inline-flex items-center gap-1 text-muted-foreground"><MinusCircle className="h-3.5 w-3.5" />Not started</span>}
                          {attempt?.status === "in_progress" && <span className="inline-flex items-center gap-1 text-warning"><Clock className="h-3.5 w-3.5" />In progress</span>}
                          {(attempt?.status === "submitted" || attempt?.status === "graded") && <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="h-3.5 w-3.5" />{attempt.status}</span>}
                        </td>
                        <td className="p-3 font-semibold">
                          {attempt?.total_score != null ? `${attempt.total_score}/${attempt.max_score}` : "—"}
                          {pct != null && <span className="ml-2 text-xs font-normal text-muted-foreground">({pct}%)</span>}
                        </td>
                        <td className="p-3 text-xs text-muted-foreground">{fmt(attempt?.started_at || null)}</td>
                        <td className="p-3 text-xs text-muted-foreground">{fmt(attempt?.submitted_at || null)}</td>
                        <td className="p-3">
                          {attempt && attempt.fullscreen_violations > 0 ? (
                            <span className="inline-flex items-center gap-1 text-destructive">
                              <AlertTriangle className="h-3.5 w-3.5" />{attempt.fullscreen_violations}
                            </span>
                          ) : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="p-3 text-right">
                          {attempt ? (
                            <AttemptDetailDialog
                              attempt={attempt}
                              student={student}
                              questions={questions}
                              answers={answers.filter(a => a.attempt_id === attempt.id)}
                            />
                          ) : <span className="text-xs text-muted-foreground">awaiting</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

function AssignDialog({ classes, currentClassId, onAssign }: { classes: any[]; currentClassId: string | null; onAssign: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(currentClassId || "");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="rounded-full"><UserPlus className="mr-1 h-4 w-4" />Assign to class</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Assign exam to a class</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Every student in the selected class will see this exam in their dashboard.</p>
        <Select value={pick} onValueChange={setPick}>
          <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
          <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
        </Select>
        <Button disabled={!pick} className="w-full bg-gradient-hero" onClick={() => { onAssign(pick); setOpen(false); }}>
          <Send className="mr-2 h-4 w-4" />Assign &amp; publish
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function AttemptDetailDialog({ attempt, student, questions, answers }: any) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Eye className="mr-1 h-3.5 w-3.5" />View</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{student.full_name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1 text-sm text-muted-foreground">
          <div>Started: {attempt.started_at ? new Date(attempt.started_at).toLocaleString() : "—"}</div>
          <div>Submitted: {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : "—"}</div>
          <div>Fullscreen violations: <span className={attempt.fullscreen_violations ? "text-destructive font-semibold" : ""}>{attempt.fullscreen_violations}</span></div>
          <div className="font-display text-2xl font-black text-foreground mt-2">
            {attempt.total_score != null ? `${attempt.total_score} / ${attempt.max_score}` : attempt.status}
          </div>
        </div>
        <div className="space-y-3">
          {questions.map((q: any, i: number) => {
            const a = answers.find((x: any) => x.question_id === q.id);
            return (
              <Card key={q.id} className="rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">Q{i + 1} · {q.type}</Badge>
                  <span className="text-sm font-semibold">{a?.score ?? 0} / {q.points}</span>
                </div>
                <div className="mt-2 text-sm font-medium">{q.prompt}</div>
                <div className={`mt-2 rounded-md p-2 text-sm ${q.type === "coding" ? "bg-muted font-mono text-xs" : "bg-muted"}`}>
                  <span className="text-xs font-semibold uppercase text-muted-foreground">Answer</span>
                  <div className="mt-1 whitespace-pre-wrap">{a?.response || <em className="text-muted-foreground">No answer</em>}</div>
                </div>
                {a?.ai_feedback && (
                  <div className="mt-2 rounded-md border border-primary/20 bg-primary/5 p-2 text-sm">
                    <span className="text-xs font-semibold uppercase text-primary">AI feedback</span>
                    <div className="mt-1 whitespace-pre-wrap">{a.ai_feedback}</div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
