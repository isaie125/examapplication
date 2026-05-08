import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Users, FileText, Sparkles, LogOut, GraduationCap, Copy, Eye, EyeOff, CalendarClock, RefreshCw, Pencil, Trash2, Upload } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";


function classCode() {
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

function randPwd(n = 8) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(n);
  crypto.getRandomValues(arr);
  let s = "";
  for (let i = 0; i < n; i++) s += chars[arr[i] % chars.length];
  return s;
}
async function shaPwd(p: string) {
  const data = new TextEncoder().encode(p + "::lovable-exam-salt");
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}
async function resetStudentPassword(studentId: string) {
  const password = randPwd(8);
  const password_hash = await shaPwd(password);
  const { error } = await supabase.from("students")
    .update({ password_hash, password_plain: password })
    .eq("id", studentId);
  if (error) throw error;
  return password;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.message("Copy blocked", { description: text });
  }
}

export default function TeacherDashboard() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const [classes, setClasses] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [showCreds, setShowCreds] = useState<Record<string, boolean>>({});
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [selectedClass, setSelectedClass] = useState<string>("");

  useEffect(() => {
    if (!loading && !user) nav("/teacher/login");
  }, [loading, user, nav]);

  const load = async () => {
    const [{ data: c }, { data: e }] = await Promise.all([
      supabase.from("classes").select("*").order("created_at", { ascending: false }),
      supabase.from("exams").select("*, classes(name)").order("created_at", { ascending: false }),
    ]);
    setClasses(c || []);
    setExams(e || []);
    if (c && c.length && !selectedClass) setSelectedClass(c[0].id);
  };

  useEffect(() => { if (user) load(); }, [user]);

  useEffect(() => {
    if (!selectedClass) { setStudents([]); return; }
    supabase.from("students").select("*").eq("class_id", selectedClass).order("created_at", { ascending: false })
      .then(({ data }) => setStudents(data || []));
  }, [selectedClass]);

  if (loading || !user) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;

  return (
    <div className="min-h-screen bg-gradient-paper">
      <header className="border-b bg-card/60 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-hero">
              <GraduationCap className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-display text-xl font-bold">Examly</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{user.email}</span>
            <Button variant="outline" size="sm" onClick={async () => { await supabase.auth.signOut(); nav("/"); }}>
              <LogOut className="mr-2 h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto space-y-8 px-4 py-10">
        <div>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="font-display text-4xl font-black tracking-tight">Your classroom</h1>
              <p className="mt-1 text-muted-foreground">Build classes, design AI exams, and review results — all in one place.</p>
            </div>
            <div className="rounded-2xl border border-primary/10 bg-primary/5 px-4 py-3 text-sm text-primary-foreground">
              Welcome back, {user.user_metadata?.full_name || user.email}.
            </div>
          </div>
        </div>

        {/* Stat row */}
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard icon={Users} label="Classes" value={classes.length} />
          <StatCard icon={FileText} label="Exams" value={exams.length} />
          <StatCard icon={Sparkles} label="Students" value={students.length} sub={selectedClass ? "in selected class" : "—"} />
        </div>

        {/* Classes + Students */}
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="rounded-2xl p-6 shadow-soft lg:col-span-1">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Classes</h2>
              <CreateClassDialog onCreated={load} />
            </div>
            <div className="space-y-2">
              {classes.length === 0 && <p className="text-sm text-muted-foreground">No classes yet.</p>}
              {classes.map(c => (
                <button
                  key={c.id}
                  onClick={() => setSelectedClass(c.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${selectedClass === c.id ? "border-primary bg-primary/5" : "hover:bg-muted"}`}
                >
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{c.grade_level} · code <span className="font-mono">{c.class_code}</span></div>
                </button>
              ))}
            </div>
          </Card>

          <Card className="rounded-2xl p-6 shadow-soft lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Students {selectedClass && <span className="text-sm font-normal text-muted-foreground">· {classes.find(c=>c.id===selectedClass)?.name}</span>}</h2>
              <div className="flex gap-2">
                {selectedClass && students.length > 0 && (
                  <Button size="sm" variant="outline" className="rounded-full" onClick={async () => {
                    if (!confirm(`Regenerate passwords for all ${students.length} students? Old passwords will stop working.`)) return;
                    try {
                      const updated = await Promise.all(students.map(async s => {
                        const pwd = await resetStudentPassword(s.id);
                        return { ...s, password_plain: pwd };
                      }));
                      setStudents(updated);
                      const reveal: Record<string, boolean> = {};
                      updated.forEach(s => { reveal[s.id] = true; });
                      setShowCreds(reveal);
                      toast.success(`Reset ${updated.length} passwords`);
                    } catch (e: any) { toast.error(e.message || "Reset failed"); }
                  }}><RefreshCw className="mr-1 h-4 w-4" />Regenerate all</Button>
                )}
                {selectedClass && <AddStudentsDialog classId={selectedClass} onCreated={() => {
                  supabase.from("students").select("*").eq("class_id", selectedClass).order("created_at", { ascending: false })
                    .then(({ data }) => setStudents(data || []));
                }} />}
              </div>
            </div>
            {!selectedClass && <p className="text-sm text-muted-foreground">Select a class to see students.</p>}
            {selectedClass && students.length === 0 && <p className="text-sm text-muted-foreground">No students yet. Add some — usernames & passwords are generated automatically.</p>}
            {students.length > 0 && (
              <div className="overflow-hidden rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="p-3">Name</th>
                      <th className="p-3">Username</th>
                      <th className="p-3">Password</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map(s => (
                      <tr key={s.id} className="border-t">
                        <td className="p-3 font-medium">{s.full_name}</td>
                        <td className="p-3 font-mono text-xs">{s.username}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs">{showCreds[s.id] ? s.password_plain : "••••••••"}</span>
                            <button onClick={() => setShowCreds(p => ({ ...p, [s.id]: !p[s.id] }))} className="text-muted-foreground hover:text-foreground">
                              {showCreds[s.id] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                            <button onClick={() => copyText(`${s.username} / ${s.password_plain}`)} className="text-muted-foreground hover:text-foreground" title="Copy credentials">
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={async () => {
                              try {
                                const pwd = await resetStudentPassword(s.id);
                                setStudents(prev => prev.map(x => x.id === s.id ? { ...x, password_plain: pwd } : x));
                                setShowCreds(p => ({ ...p, [s.id]: true }));
                                toast.success("Password reset");
                              } catch (e: any) { toast.error(e.message || "Reset failed"); }
                            }} className="text-muted-foreground hover:text-foreground" title="Reset password">
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <button onClick={() => setEditingStudent(s)} className="text-muted-foreground hover:text-foreground" title="Edit student">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={async () => {
                              if (!confirm(`Delete ${s.full_name}? This cannot be undone.`)) return;
                              const { error } = await supabase.from("students").delete().eq("id", s.id);
                              if (error) return toast.error(error.message);
                              setStudents(prev => prev.filter(x => x.id !== s.id));
                              toast.success("Student deleted");
                            }} className="text-muted-foreground hover:text-red-600" title="Delete student">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {editingStudent && (
            <EditStudentForm
              student={editingStudent}
              onCancel={() => setEditingStudent(null)}
              onSaved={updated => {
                setStudents(prev => prev.map(s => s.id === updated.id ? updated : s));
                setEditingStudent(null);
              }}
            />
          )}
        </div>

        {/* Exams */}
        <Card className="rounded-2xl p-6 shadow-soft">
          <div className="mb-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold">Exams</h2>
              <p className="text-sm text-muted-foreground">Create exams and schedule them for your classes.</p>
            </div>
            <div className="flex gap-2">
              <BulkScheduleDialog exams={exams} classes={classes} onDone={load} />
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={async () => {
                  const now = new Date();
                  const expiredExams = exams.filter(e => e.available_until && new Date(e.available_until) < now);
                  if (expiredExams.length === 0) {
                    toast.info("No expired exams found");
                    return;
                  }
                  if (!confirm(`Remove ${expiredExams.length} expired exam${expiredExams.length > 1 ? 's' : ''}? This cannot be undone.`)) return;
                  try {
                    const { error } = await supabase.from("exams").delete().in("id", expiredExams.map(e => e.id));
                    if (error) throw error;
                    toast.success(`Removed ${expiredExams.length} expired exam${expiredExams.length > 1 ? 's' : ''}`);
                    load();
                  } catch (e: any) {
                    toast.error(e.message || "Failed to remove expired exams");
                  }
                }}
              >
                <Trash2 className="mr-1 h-4 w-4" />
                Remove Expired
              </Button>
            </div>
          </div>
          <CreateExamForm classes={classes} onCreated={load} />
          {exams.length === 0 && <p className="text-sm text-muted-foreground">No exams yet. Generate your first AI-powered exam.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {exams.map(e => (
              <ExamCard key={e.id} exam={e} onChange={load} />
            ))}
          </div>
        </Card>
      </main>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub }: any) {
  return (
    <Card className="rounded-2xl p-6 shadow-soft">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-warm"><Icon className="h-5 w-5 text-primary" /></div>
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="font-display text-3xl font-black">{value}</div>
          {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
        </div>
      </div>
    </Card>
  );
}

function CreateClassDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const submit = async () => {
    const code = classCode();
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("classes").insert({ teacher_id: user!.id, name, grade_level: grade, class_code: code });
    if (error) toast.error(error.message); else { toast.success("Class created"); setName(""); setGrade(""); setOpen(false); onCreated(); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" className="rounded-full"><Plus className="mr-1 h-4 w-4" />New</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create a class</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Math 9A" /></div>
          <div><Label>Grade level</Label><Input value={grade} onChange={e => setGrade(e.target.value)} placeholder="e.g. Grade 9" /></div>
          <Button onClick={submit} className="w-full bg-gradient-hero">Create class</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function AddStudentsDialog({ classId, onCreated }: { classId: string; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    const names = text.split("\n").map(s => s.trim()).filter(Boolean);
    if (!names.length) return toast.error("Enter at least one name");
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("create-students", { body: { classId, names } });
    setLoading(false);
    if (error) toast.error(error.message);
    else { toast.success(`Added ${data?.created?.length || 0} students`); setText(""); setOpen(false); onCreated(); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline" className="rounded-full"><Plus className="mr-1 h-4 w-4" />Add students</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add students</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">One full name per line. Usernames & passwords are generated automatically.</p>
        <Textarea rows={8} value={text} onChange={e => setText(e.target.value)} placeholder={"Aisha Khan\nDavid Lee\nMaria Garcia"} />
        <Button onClick={submit} disabled={loading} className="w-full bg-gradient-hero">{loading ? "Creating…" : "Generate credentials"}</Button>
      </DialogContent>
    </Dialog>
  );
}

function EditStudentForm({ student, onCancel, onSaved }: { student: any; onCancel: () => void; onSaved: (student: any) => void }) {
  const [name, setName] = useState(student.full_name || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => { setName(student.full_name || ""); }, [student]);

  const submit = async () => {
    if (!name.trim()) return toast.error("Student name is required");
    setSaving(true);
    const { error } = await supabase.from("students").update({ full_name: name.trim() }).eq("id", student.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Student updated");
    onSaved({ ...student, full_name: name.trim() });
  };

  return (
    <Card className="rounded-2xl border p-6 shadow-soft mt-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold">Edit student</h3>
          <p className="text-sm text-muted-foreground">Update full name for {student.full_name}.</p>
        </div>
        <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Label>Full name</Label><Input value={name} onChange={e => setName(e.target.value)} /></div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button onClick={submit} disabled={saving} className="bg-gradient-hero">{saving ? "Saving…" : "Save student"}</Button>
      </div>
    </Card>
  );
}

function CreateExamForm({ classes, onCreated }: { classes: any[]; onCreated: () => void }) {
  const [form, setForm] = useState({
    title: "", subject: "", gradeLevel: "", topic: "", classId: "",
    duration: 30, numMcq: 5, numShort: 2, numEssay: 1, numCoding: 0, numMatching: 0, sourceMaterial: "",
  });
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!form.title || !form.topic) return toast.error("Title and topic are required");
    setLoading(true);
    const { error } = await supabase.functions.invoke("generate-exam", { body: form });
    setLoading(false);
    if (error) return toast.error(error.message);
    setForm({ title: "", subject: "", gradeLevel: "", topic: "", classId: "", duration: 30, numMcq: 5, numShort: 2, numEssay: 1, numCoding: 0, numMatching: 0, sourceMaterial: "" });
    toast.success("Exam generated! Open it to review and publish.");
    onCreated();
  };

  return (
    <Card className="rounded-2xl border p-6 shadow-soft mb-6">
      <div className="mb-4">
        <h3 className="font-display text-lg font-bold">Create exam</h3>
        <p className="text-sm text-muted-foreground">Visible form for everyone to add a new exam quickly.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div><Label>Title</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Exam title" /></div>
        <div><Label>Subject</Label><Input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="e.g. Math" /></div>
        <div><Label>Grade level</Label><Input value={form.gradeLevel} onChange={e => setForm(f => ({ ...f, gradeLevel: e.target.value }))} placeholder="e.g. Grade 9" /></div>
        <div>
          <Label>Class</Label>
          <Select value={form.classId} onValueChange={v => setForm(f => ({ ...f, classId: v }))}>
            <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
            <SelectContent>
              {classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="lg:col-span-2"><Label>Topic / curriculum focus</Label><Input value={form.topic} onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} placeholder="Linear equations and inequalities" /></div>
        <div className="lg:col-span-2"><Label>Reference material (optional)</Label><Textarea rows={4} value={form.sourceMaterial} onChange={e => setForm(f => ({ ...f, sourceMaterial: e.target.value }))} placeholder="Paste syllabus, lesson notes, or excerpt…" /></div>
        <div><Label>Duration (min)</Label><Input type="number" value={form.duration} onChange={e => setForm(f => ({ ...f, duration: +e.target.value }))} /></div>
        <div><Label>MCQ</Label><Input type="number" value={form.numMcq} onChange={e => setForm(f => ({ ...f, numMcq: +e.target.value }))} /></div>
        <div><Label>Short</Label><Input type="number" value={form.numShort} onChange={e => setForm(f => ({ ...f, numShort: +e.target.value }))} /></div>
        <div><Label>Essay</Label><Input type="number" value={form.numEssay} onChange={e => setForm(f => ({ ...f, numEssay: +e.target.value }))} /></div>
        <div><Label>Coding</Label><Input type="number" value={form.numCoding || 0} onChange={e => setForm(f => ({ ...f, numCoding: +e.target.value }))} /></div>
        <div><Label>Matching</Label><Input type="number" value={form.numMatching || 0} onChange={e => setForm(f => ({ ...f, numMatching: +e.target.value }))} /></div>
      </div>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button onClick={submit} disabled={loading} className="w-full sm:w-auto bg-gradient-hero">{loading ? "Generating with AI…" : "Generate exam"}</Button>
      </div>
    </Card>
  );
}

function ExamCard({ exam, onChange }: { exam: any; onChange: () => void }) {
  const nav = useNavigate();
  const [attempts, setAttempts] = useState<any[]>([]);

  useEffect(() => {
    supabase.from("attempts").select("id,status,total_score,max_score,fullscreen_violations,students(full_name)")
      .eq("exam_id", exam.id).then(({ data }) => setAttempts(data || []));
  }, [exam.id]);

  return (
    <div className={`rounded-xl border bg-background p-4 transition hover:-translate-y-0.5 hover:shadow-soft ${exam.status === "published" ? "border-success/30 bg-success/5" : ""}`}>
      <button onClick={() => nav(`/teacher/exam/${exam.id}`)} className="block w-full text-left">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-display text-lg font-bold">{exam.title}</div>
            <div className="text-xs text-muted-foreground">{exam.subject} · {exam.duration_minutes} min · {exam.classes?.name || "no class"}</div>
          </div>
          <Badge variant={exam.status === "published" ? "default" : "secondary"} className={exam.status === "published" ? "bg-success text-success-foreground" : ""}>
            {exam.status === "published" ? "Published" : exam.status === "closed" ? "Closed" : "Draft"}
          </Badge>
        </div>
      </button>
      {attempts.length > 0 && (
        <div className="mt-3 border-t pt-3">
          <div className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">Results</div>
          <div className="space-y-1 text-sm">
            {attempts.slice(0, 4).map(a => (
              <div key={a.id} className="flex items-center justify-between">
                <span className="truncate">{a.students?.full_name}</span>
                <span className="font-semibold">{a.total_score != null ? `${a.total_score}/${a.max_score}` : a.status}</span>
              </div>
            ))}
            {attempts.length > 4 && <div className="text-xs text-muted-foreground">+ {attempts.length - 4} more</div>}
          </div>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" className="flex-1" onClick={() => nav(`/teacher/exam/${exam.id}`)}>Builder</Button>
        <Button size="sm" className="flex-1 bg-gradient-hero" onClick={() => nav(`/teacher/exam/${exam.id}/results`)}>Results</Button>
      </div>
    </div>
  );
}

function BulkScheduleDialog({ exams, classes, onDone }: { exams: any[]; classes: any[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [classId, setClassId] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [publishNow, setPublishNow] = useState(true);
  const [busy, setBusy] = useState(false);

  const ids = Object.keys(selected).filter(k => selected[k]);

  const submit = async () => {
    if (!ids.length) return toast.error("Select at least one exam");
    if (!classId) return toast.error("Pick a class to assign to");
    setBusy(true);
    const patch: any = { class_id: classId };
    if (from) patch.available_from = new Date(from).toISOString();
    if (until) patch.available_until = new Date(until).toISOString();
    if (publishNow) patch.status = "published";
    const { error } = await supabase.from("exams").update(patch).in("id", ids);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`Scheduled ${ids.length} exam${ids.length === 1 ? "" : "s"}`);
    setOpen(false);
    setSelected({});
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="rounded-full"><CalendarClock className="mr-1 h-4 w-4" />Bulk schedule</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Bulk assign &amp; schedule</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Assign to class</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
              <SelectContent>{classes.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Opens at</Label><Input type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} /></div>
            <div><Label>Closes at</Label><Input type="datetime-local" value={until} onChange={e => setUntil(e.target.value)} /></div>
          </div>
          <div>
            <Label>Select exams</Label>
            <div className="mt-1 max-h-60 space-y-1 overflow-y-auto rounded-lg border p-2">
              {exams.length === 0 && <p className="p-2 text-sm text-muted-foreground">No exams to schedule.</p>}
              {exams.map(e => (
                <label key={e.id} className="flex cursor-pointer items-center gap-2 rounded-md p-2 hover:bg-muted">
                  <Checkbox checked={!!selected[e.id]} onCheckedChange={v => setSelected(s => ({ ...s, [e.id]: !!v }))} />
                  <div className="flex-1">
                    <div className="text-sm font-medium">{e.title}</div>
                    <div className="text-xs text-muted-foreground">{e.subject} · {e.duration_minutes} min · {e.status}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={publishNow} onCheckedChange={v => setPublishNow(!!v)} />
            Publish immediately (otherwise stays draft until you publish)
          </label>
          <Button onClick={submit} disabled={busy} className="w-full bg-gradient-hero">
            {busy ? "Scheduling…" : `Schedule ${ids.length} exam${ids.length === 1 ? "" : "s"}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
