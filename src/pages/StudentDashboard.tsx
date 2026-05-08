import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { studentApi, studentSession } from "@/lib/studentApi";
import { GraduationCap, LogOut, Clock, CheckCircle2, PlayCircle } from "lucide-react";

export default function StudentDashboard() {
  const nav = useNavigate();
  const sess = studentSession.get();
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sess) { nav("/student/login"); return; }
    studentApi("exams").then(d => setExams(d.exams || [])).finally(() => setLoading(false));
  }, []);

  if (!sess) return null;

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
            <span className="text-sm text-muted-foreground">{sess.student.full_name} · {sess.student.class.name}</span>
            <Button variant="outline" size="sm" onClick={() => { studentSession.clear(); nav("/"); }}>
              <LogOut className="mr-2 h-4 w-4" />Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-10">
        <h1 className="font-display text-4xl font-black">Hi {sess.student.full_name.split(" ")[0]} 👋</h1>
        <p className="mt-1 text-muted-foreground">Here are your exams.</p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {loading && <p className="text-muted-foreground">Loading exams…</p>}
          {!loading && exams.length === 0 && (
            <Card className="rounded-2xl p-8 text-center shadow-soft">
              <p className="text-muted-foreground">No exams available right now. Check back later.</p>
            </Card>
          )}
          {exams.map(e => {
            const done = e.attempt && (e.attempt.status === "submitted" || e.attempt.status === "graded");
            return (
              <Card key={e.id} className="rounded-2xl p-6 shadow-soft">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold">{e.title}</h3>
                    <p className="text-sm text-muted-foreground">{e.subject}</p>
                  </div>
                  {done && <Badge className="bg-success">Submitted</Badge>}
                </div>
                <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{e.duration_minutes} min</span>
                  {done && e.attempt?.total_score != null && (
                    <span className="flex items-center gap-1 font-semibold text-success">
                      <CheckCircle2 className="h-4 w-4" />{e.attempt.total_score} / {e.attempt.max_score}
                    </span>
                  )}
                </div>
                <div className="mt-5">
                  {done ? (
                    <Button asChild variant="outline" className="w-full rounded-full">
                      <Link to={`/student/result/${e.attempt.id}`}>View results</Link>
                    </Button>
                  ) : (
                    <Button asChild className="w-full rounded-full bg-gradient-hero">
                      <Link to={`/student/exam/${e.id}`}><PlayCircle className="mr-2 h-4 w-4" />Start exam</Link>
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
