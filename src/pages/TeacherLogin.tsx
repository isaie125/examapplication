import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { GraduationCap } from "lucide-react";

export default function TeacherLogin() {
  const nav = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loadingAction, setLoadingAction] = useState(false);

  useEffect(() => {
    if (!loading && user) nav("/teacher");
  }, [loading, user, nav]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAction(true);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
        },
      });
      if (error) {
        toast.error(error.message);
      } else if (data?.session) {
        toast.success("Welcome! Redirecting to your dashboard.");
        nav("/teacher");
      } else {
        toast.success("Check your email to confirm your account, then sign in.");
        setMode("signin");
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast.error(error.message);
      } else if (data?.session) {
        toast.success("Signed in! Redirecting to your dashboard.");
        nav("/teacher");
      } else {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData?.session) {
          toast.error("Unable to sign in. Please try again.");
        } else {
          toast.success("Signed in! Redirecting to your dashboard.");
          nav("/teacher");
        }
      }
    }
    setLoadingAction(false);
  };

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-paper p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-hero">
            <GraduationCap className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold">Examly</span>
        </Link>
        <Card className="rounded-2xl border bg-card p-8 shadow-elegant">
          <h1 className="font-display text-3xl font-black">{mode === "signin" ? "Welcome back" : "Create teacher account"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "signin" ? "Sign in to manage your classes." : "Start building exams in minutes."}
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <div>
                <Label>Full name</Label>
                <Input value={name} onChange={e => setName(e.target.value)} required maxLength={100} />
              </div>
            )}
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            {mode === "signup" && (
              <p className="text-sm text-muted-foreground">If your account needs email confirmation, you’ll be able to sign in after confirming.</p>
            )}
            <div>
              <Label>Password</Label>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
            </div>
            <Button type="submit" disabled={loading || loadingAction} className="w-full rounded-full bg-gradient-hero">
              {loadingAction ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <button
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="mt-4 w-full text-sm text-muted-foreground hover:text-foreground"
          >
            {mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"}
          </button>
        </Card>
      </div>
    </div>
  );
}
