import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { GraduationCap } from "lucide-react";
import { studentApi, studentSession } from "@/lib/studentApi";

export default function StudentLogin() {
  const nav = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await studentApi("login", { username: username.toLowerCase().trim(), password });
      studentSession.set({ token: data.token, student: data.student });
      toast.success(`Welcome, ${data.student.full_name.split(" ")[0]}!`);
      nav("/student");
    } catch (e: any) { toast.error(e.message); }
    setLoading(false);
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
        <Card className="rounded-2xl p-8 shadow-elegant">
          <h1 className="font-display text-3xl font-black">Student sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">Use the username and password your teacher gave you.</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div><Label>Username</Label><Input value={username} onChange={e => setUsername(e.target.value)} required autoComplete="username" /></div>
            <div><Label>Password</Label><Input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" /></div>
            <Button type="submit" disabled={loading} className="w-full rounded-full bg-gradient-hero">{loading ? "Signing in…" : "Sign in"}</Button>
          </form>
          <p className="mt-4 text-sm text-muted-foreground">Forgot your password? Ask your teacher to regenerate your student credentials and share them with you.</p>
        </Card>
      </div>
    </div>
  );
}
