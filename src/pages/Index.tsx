import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GraduationCap, Sparkles, Shield, Brain, ClipboardCheck, Users } from "lucide-react";

const Index = () => {
  return (
    <div className="min-h-screen bg-gradient-paper">
      {/* Nav */}
      <header className="container mx-auto flex items-center justify-between py-6">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-hero shadow-glow">
            <GraduationCap className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight">Examly</span>
        </div>
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost"><Link to="/student/login">Student</Link></Button>
          <Button asChild variant="outline"><Link to="/teacher/login">Teacher Sign in</Link></Button>
        </nav>
      </header>

      {/* Hero */}
      <section className="container mx-auto grid gap-12 px-4 pt-12 pb-24 md:grid-cols-2 md:items-center">
        <div className="animate-fade-up">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card/60 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            AI-powered exam creation & marking
          </div>
          <h1 className="font-display text-5xl font-black leading-[0.95] tracking-tight text-balance md:text-7xl">
            Exams,<br/>
            <span className="bg-gradient-hero bg-clip-text text-transparent">re-imagined.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground text-balance">
            Build a class. Generate a curriculum-grade exam in seconds. Hand students a username and password.
            Let AI grade everything — even essays.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="rounded-full bg-gradient-hero px-8 text-base shadow-elegant hover:opacity-95">
              <Link to="/teacher/login">Start as Teacher →</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-8 text-base">
              <Link to="/student/login">I'm a Student</Link>
            </Button>
          </div>
        </div>

        {/* Visual */}
        <div className="relative animate-fade-up" style={{ animationDelay: "120ms" }}>
          <div className="absolute -inset-8 -z-10 rounded-[3rem] bg-gradient-warm opacity-30 blur-3xl" />
          <div className="relative rounded-3xl border bg-card p-6 shadow-elegant">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-sm font-bold uppercase tracking-widest text-muted-foreground">Algebra · Grade 9</span>
              <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">Auto-graded</span>
            </div>
            <h3 className="font-display text-2xl font-bold">Solve for x: 2x + 7 = 19</h3>
            <div className="mt-4 space-y-2">
              {["x = 5", "x = 6", "x = 7", "x = 12"].map((o, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${i===1?"border-success bg-success/5":""}`}>
                  <span className="grid h-6 w-6 place-items-center rounded-full border text-xs font-bold">{String.fromCharCode(65+i)}</span>
                  {o}
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-xl bg-gradient-warm p-4 text-sm text-primary">
              <Sparkles className="mb-1 inline h-4 w-4" /> AI feedback: Excellent — you isolated x correctly.
            </div>
          </div>
          <div className="absolute -bottom-6 -left-6 hidden rounded-2xl border bg-card px-4 py-3 shadow-soft md:block">
            <div className="text-xs text-muted-foreground">Class average</div>
            <div className="font-display text-3xl font-black text-accent">87%</div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y bg-card/40">
        <div className="container mx-auto grid gap-8 px-4 py-20 md:grid-cols-3">
          {[
            { icon: Brain, title: "AI exam author", desc: "Pick a topic or upload notes — generate MCQ, short, and essay questions instantly." },
            { icon: Users, title: "Class & credentials", desc: "Create a class, add students. Each gets a unique username & password automatically." },
            { icon: ClipboardCheck, title: "Auto-marking", desc: "Multiple choice, short answer, and essays all graded by AI with rubric-based feedback." },
            { icon: Shield, title: "Fullscreen lock", desc: "Exams launch in fullscreen and track tab-switching to keep things fair." },
            { icon: Sparkles, title: "Curriculum aware", desc: "Pull from built-in subjects, your own syllabus, or free-form topics." },
            { icon: GraduationCap, title: "Built for teachers", desc: "From draft to graded results, less admin and more teaching." },
          ].map((f, i) => (
            <div key={i} className="rounded-2xl border bg-background p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-elegant">
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gradient-warm">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-display text-xl font-bold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="container mx-auto py-10 text-center text-sm text-muted-foreground">
        Built with care for educators.
      </footer>
    </div>
  );
};

export default Index;
