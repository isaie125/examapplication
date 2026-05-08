import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, ArrowDown, ArrowUp, GraduationCap, Plus, Save, Send, Trash2, Users, Sparkles, CalendarClock } from "lucide-react";

function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalInput(v: string) {
  return v ? new Date(v).toISOString() : null;
}

type Q = {
  id: string;
  exam_id: string;
  type: "mcq" | "short" | "essay" | "coding" | "matching";
  prompt: string;
  options: string[] | null;
  correct_answer: string | null;
  rubric: string | null;
  points: number;
  position: number;
};

export default function ExamBuilder() {
  const { examId } = useParams();
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [exam, setExam] = useState<any>(null);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [studentCount, setStudentCount] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!loading && !user) nav("/teacher/login"); }, [loading, user, nav]);

  const load = async () => {
    if (!examId) return;
    const [{ data: e }, { data: q }, { data: c }] = await Promise.all([
      supabase.from("exams").select("*, classes(name)").eq("id", examId).single(),
      supabase.from("questions").select("*").eq("exam_id", examId).order("position"),
      supabase.from("classes").select("*").order("created_at", { ascending: false }),
    ]);
    setExam(e);
    setQuestions((q || []) as any);
    setClasses(c || []);
    if (e?.class_id) {
      const { count } = await supabase.from("students").select("*", { count: "exact", head: true }).eq("class_id", e.class_id);
      setStudentCount(count || 0);
    } else setStudentCount(0);
  };

  useEffect(() => { if (user) load(); }, [user, examId]);

  const updateQ = (id: string, patch: Partial<Q>) =>
    setQuestions(qs => qs.map(q => (q.id === id ? { ...q, ...patch } : q)));

  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= questions.length) return;
    const next = [...questions];
    [next[idx], next[j]] = [next[j], next[idx]];
    setQuestions(next.map((q, i) => ({ ...q, position: i })));
  };

  const addQuestion = async (type: Q["type"]) => {
    const position = questions.length;
    const base: any = {
      exam_id: examId, type, prompt: "New question", points: type === "essay" ? 5 : type === "coding" ? 5 : type === "matching" ? 5 : type === "short" ? 2 : 1, position,
    };
    if (type === "mcq") { base.options = ["Option A", "Option B", "Option C", "Option D"]; base.correct_answer = "Option A"; }
    if (type === "coding") { base.correct_answer = "# Sample solution\nprint('Hello')"; }
    if (type === "matching") {
      base.options = ["Term 1", "Term 2", "Term 3", "Term 4"];
      base.correct_answer = JSON.stringify({
        "Term 1": "Definition 1",
        "Term 2": "Definition 2",
        "Term 3": "Definition 3",
        "Term 4": "Definition 4"
      });
    }
    const { data, error } = await supabase.from("questions").insert(base).select().single();
    if (error) return toast.error(error.message);
    setQuestions(qs => [...qs, data as any]);
  };

  const removeQuestion = async (id: string) => {
    const { error } = await supabase.from("questions").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setQuestions(qs => qs.filter(q => q.id !== id).map((q, i) => ({ ...q, position: i })));
  };

  const saveAll = async () => {
    setSaving(true);
    const updates = questions.map((q, i) =>
      supabase.from("questions").update({
        prompt: q.prompt, options: q.options, correct_answer: q.correct_answer,
        rubric: q.rubric, points: Number(q.points) || 1, position: i,
      }).eq("id", q.id)
    );
    const examUpdate = supabase.from("exams").update({
      title: exam.title, subject: exam.subject, duration_minutes: Number(exam.duration_minutes) || 30,
      class_id: exam.class_id, description: exam.description,
      available_from: exam.available_from || null,
      available_until: exam.available_until || null,
    }).eq("id", exam.id);
    const results = await Promise.all([...updates, examUpdate]);
    setSaving(false);
    const err = results.find(r => r.error);
    if (err?.error) toast.error(err.error.message); else toast.success("Saved");
  };

  const publish = async () => {
    if (!exam.class_id) return toast.error("Assign a class first so students get the exam");
    if (!questions.length) return toast.error("Add at least one question");
    await saveAll();
    const next = exam.status === "published" ? "draft" : "published";
    const { error } = await supabase.from("exams").update({ status: next }).eq("id", exam.id);
    if (error) return toast.error(error.message);
    setExam({ ...exam, status: next });
    toast.success(next === "published"
      ? `Published — auto-assigned to ${studentCount} student${studentCount === 1 ? "" : "s"}`
      : "Unpublished");
  };

  if (loading || !exam) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;

  const totalPoints = questions.reduce((s, q) => s + (Number(q.points) || 0), 0);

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
            <Button size="sm" variant="outline" onClick={saveAll} disabled={saving}><Save className="mr-2 h-4 w-4" />{saving ? "Saving…" : "Save"}</Button>
            <Button size="sm" onClick={publish} className={exam.status === "published" ? "" : "bg-gradient-hero"}>
              <Send className="mr-2 h-4 w-4" />{exam.status === "published" ? "Unpublish" : "Publish"}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={exam.status === "published" ? "default" : "secondary"} className={exam.status === "published" ? "bg-success" : ""}>
            {exam.status}
          </Badge>
          <span className="text-sm text-muted-foreground">{questions.length} questions · {totalPoints} pts total</span>
          {exam.class_id && (
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />Auto-assigned to {studentCount} student{studentCount === 1 ? "" : "s"}
            </span>
          )}
        </div>

        <Card className="rounded-2xl p-6 shadow-soft">
          <h2 className="mb-4 font-display text-lg font-bold">Exam details</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <div><Label>Title</Label><Input value={exam.title || ""} onChange={e => setExam({ ...exam, title: e.target.value })} /></div>
            <div><Label>Subject</Label><Input value={exam.subject || ""} onChange={e => setExam({ ...exam, subject: e.target.value })} /></div>
            <div><Label>Duration (min)</Label><Input type="number" value={exam.duration_minutes || 30} onChange={e => setExam({ ...exam, duration_minutes: +e.target.value })} /></div>
            <div>
              <Label>Class (auto-assigns to all students)</Label>
              <Select value={exam.class_id || ""} onValueChange={v => setExam({ ...exam, class_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="flex items-center gap-1"><CalendarClock className="h-3 w-3" />Opens at</Label>
              <Input type="datetime-local" value={toLocalInput(exam.available_from)} onChange={e => setExam({ ...exam, available_from: fromLocalInput(e.target.value) })} />
            </div>
            <div>
              <Label className="flex items-center gap-1"><CalendarClock className="h-3 w-3" />Closes at</Label>
              <Input type="datetime-local" value={toLocalInput(exam.available_until)} onChange={e => setExam({ ...exam, available_until: fromLocalInput(e.target.value) })} />
            </div>
            <div className="md:col-span-2"><Label>Description</Label><Textarea rows={2} value={exam.description || ""} onChange={e => setExam({ ...exam, description: e.target.value })} /></div>
          </div>
        </Card>

        <div className="space-y-4">
          {questions.map((q, idx) => (
            <Card key={q.id} className="rounded-2xl p-5 shadow-soft">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">Q{idx + 1}</Badge>
                  <Badge variant="outline">{q.type}</Badge>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" onClick={() => move(idx, -1)} disabled={idx === 0}><ArrowUp className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => move(idx, 1)} disabled={idx === questions.length - 1}><ArrowDown className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => removeQuestion(q.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>

              <div className="space-y-3">
                <div><Label>Prompt</Label><Textarea rows={2} value={q.prompt} onChange={e => updateQ(q.id, { prompt: e.target.value })} /></div>

                {q.type === "mcq" && q.options && (
                  <div className="space-y-2">
                    <Label>Options (mark the correct one)</Label>
                    {q.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${q.id}`}
                          checked={q.correct_answer === opt}
                          onChange={() => updateQ(q.id, { correct_answer: opt })}
                        />
                        <Input
                          value={opt}
                          onChange={e => {
                            const next = [...(q.options || [])];
                            const old = next[oi];
                            next[oi] = e.target.value;
                            updateQ(q.id, { options: next, correct_answer: q.correct_answer === old ? e.target.value : q.correct_answer });
                          }}
                        />
                        <Button size="icon" variant="ghost" onClick={() => updateQ(q.id, { options: (q.options || []).filter((_, i) => i !== oi) })}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button size="sm" variant="outline" onClick={() => updateQ(q.id, { options: [...(q.options || []), `Option ${String.fromCharCode(65 + (q.options?.length || 0))}`] })}>
                      <Plus className="mr-1 h-3 w-3" />Add option
                    </Button>
                  </div>
                )}

                {q.type === "coding" && (
                  <>
                    <div><Label>Sample solution</Label><Textarea rows={6} className="font-mono text-xs" value={q.correct_answer || ""} onChange={e => updateQ(q.id, { correct_answer: e.target.value })} placeholder="# Sample Python solution\nprint('Hello World')" /></div>
                    <div><Label>Rubric (optional)</Label><Textarea rows={3} value={q.rubric || ""} onChange={e => updateQ(q.id, { rubric: e.target.value })} placeholder="e.g. Check for correct output, proper syntax, efficient algorithm..." /></div>
                  </>
                )}
                {q.type === "matching" && (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <Label>Left Column (Terms/Questions)</Label>
                        <div className="space-y-2">
                          {(q.options || []).map((term, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <Input
                                value={term}
                                onChange={e => {
                                  const next = [...(q.options || [])];
                                  next[idx] = e.target.value;
                                  updateQ(q.id, { options: next });
                                }}
                                placeholder={`Term ${idx + 1}`}
                              />
                              <Button size="icon" variant="ghost" onClick={() => {
                                const next = (q.options || []).filter((_, i) => i !== idx);
                                updateQ(q.id, { options: next });
                              }}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                          <Button size="sm" variant="outline" onClick={() => {
                            const next = [...(q.options || []), `Term ${(q.options?.length || 0) + 1}`];
                            updateQ(q.id, { options: next });
                          }}>
                            <Plus className="mr-1 h-3 w-3" />Add term
                          </Button>
                        </div>
                      </div>
                      <div>
                        <Label>Right Column (Definitions/Answers)</Label>
                        <div className="space-y-2">
                          {(() => {
                            const mapping = q.correct_answer ? JSON.parse(q.correct_answer) : {};
                            const terms = q.options || [];
                            return terms.map((term, idx) => (
                              <Input
                                key={idx}
                                value={mapping[term] || ""}
                                onChange={e => {
                                  const nextMapping = { ...mapping, [term]: e.target.value };
                                  updateQ(q.id, { correct_answer: JSON.stringify(nextMapping) });
                                }}
                                placeholder={`Definition for ${term}`}
                              />
                            ));
                          })()}
                        </div>
                      </div>
                    </div>
                    <div><Label>Rubric (optional)</Label><Textarea rows={2} value={q.rubric || ""} onChange={e => updateQ(q.id, { rubric: e.target.value })} placeholder="e.g. Award points for each correct match..." /></div>
                  </div>
                )}
                {q.type === "short" && (
                  <>
                    <div><Label>Model answer (used by AI grader)</Label><Textarea rows={2} value={q.correct_answer || ""} onChange={e => updateQ(q.id, { correct_answer: e.target.value })} /></div>
                    <div><Label>Rubric (optional)</Label><Textarea rows={2} value={q.rubric || ""} onChange={e => updateQ(q.id, { rubric: e.target.value })} placeholder="e.g. Award full marks for..." /></div>
                  </>
                )}
                {q.type === "essay" && (
                  <>
                    <div><Label>Model answer (used by AI grader)</Label><Textarea rows={2} value={q.correct_answer || ""} onChange={e => updateQ(q.id, { correct_answer: e.target.value })} /></div>
                    <div><Label>Rubric (optional)</Label><Textarea rows={2} value={q.rubric || ""} onChange={e => updateQ(q.id, { rubric: e.target.value })} placeholder="e.g. Award full marks for clear thesis, supporting evidence, correct conclusion." /></div>
                  </>
                )}

                <div className="flex items-end justify-between gap-3">
                  <div className="w-32"><Label>Points</Label><Input type="number" value={q.points} onChange={e => updateQ(q.id, { points: +e.target.value })} /></div>
                  <GradePreview q={q} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="rounded-2xl border-dashed p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-muted-foreground">Add a new question:</div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => addQuestion("mcq")}><Plus className="mr-1 h-4 w-4" />MCQ</Button>
              <Button size="sm" variant="outline" onClick={() => addQuestion("short")}><Plus className="mr-1 h-4 w-4" />Short</Button>
              <Button size="sm" variant="outline" onClick={() => addQuestion("essay")}><Plus className="mr-1 h-4 w-4" />Essay</Button>
              <Button size="sm" variant="outline" onClick={() => addQuestion("coding")}><Plus className="mr-1 h-4 w-4" />Code</Button>
              <Button size="sm" variant="outline" onClick={() => addQuestion("matching")}><Plus className="mr-1 h-4 w-4" />Matching</Button>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}

function GradePreview({ q }: { q: Q }) {
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ score: number; max: number; feedback: string } | null>(null);

  const run = async () => {
    setLoading(true);
    setResult(null);
    const { data, error } = await supabase.functions.invoke("preview-grade", {
      body: {
        type: q.type,
        prompt: q.prompt,
        model_answer: q.correct_answer,
        rubric: q.rubric,
        max_points: q.points,
        student_answer: answer,
      },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    if (data?.error) return toast.error(data.error);
    setResult(data);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Sparkles className="mr-1 h-3.5 w-3.5" />Preview AI marking</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Test how the AI grades this question</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="rounded-lg bg-muted p-3 text-sm"><span className="font-semibold">Q:</span> {q.prompt}</div>
          {q.type === "mcq" && q.options ? (
            <Select value={answer} onValueChange={setAnswer}>
              <SelectTrigger><SelectValue placeholder="Pick a sample answer" /></SelectTrigger>
              <SelectContent>{q.options.map((o, i) => <SelectItem key={i} value={o}>{o}</SelectItem>)}</SelectContent>
            </Select>
          ) : (
            <Textarea rows={4} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Type a sample student answer…" />
          )}
          <Button onClick={run} disabled={loading || !answer} className="w-full bg-gradient-hero">
            {loading ? "Grading…" : "Run AI grader"}
          </Button>
          {result && (
            <div className="rounded-xl border p-4">
              <div className="text-sm text-muted-foreground">Score</div>
              <div className="font-display text-3xl font-black">{result.score} <span className="text-base font-normal text-muted-foreground">/ {result.max}</span></div>
              <div className="mt-2 text-sm"><span className="font-semibold">Feedback:</span> {result.feedback}</div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

