import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Upload } from "lucide-react";

export function UploadCurriculumDialog({ classes, onUploaded }: { classes: any[]; onUploaded: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [classId, setClassId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const submit = async () => {
    if (!title.trim()) return toast.error("Title is required");
    if (!file) return toast.error("Select a file");

    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const content = e.target?.result as string;
        const { data: { user } } = await supabase.auth.getUser();

        const { error } = await supabase.from("curriculum").insert({
          teacher_id: user!.id,
          class_id: classId || null,
          title: title.trim(),
          file_path: file.name,
          file_size: file.size,
          content,
        });

        setLoading(false);
        if (error) {
          toast.error(error.message);
        } else {
          toast.success("Curriculum uploaded");
          setTitle("");
          setClassId("");
          setFile(null);
          setOpen(false);
          onUploaded();
        }
      };
      reader.readAsText(file);
    } catch (error: any) {
      setLoading(false);
      toast.error(error.message || "Upload failed");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="rounded-full bg-gradient-hero">
          <Upload className="mr-1 h-4 w-4" />Upload
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload Curriculum</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Chapter 3 Notes - Linear Equations"
            />
          </div>
          <div>
            <Label>Class (optional)</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger>
                <SelectValue placeholder="All classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All classes</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>File (TXT, PDF, or Markdown)</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.pdf,.md"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm file:mr-4 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1 file:text-primary-foreground"
            />
            {file && <p className="mt-1 text-xs text-muted-foreground">{file.name}</p>}
          </div>
          <Button
            onClick={submit}
            disabled={loading}
            className="w-full bg-gradient-hero"
          >
            {loading ? "Uploading…" : "Upload Curriculum"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
