-- Curriculum storage for teachers
CREATE TABLE public.curriculum (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INT,
  content TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.curriculum ENABLE ROW LEVEL SECURITY;
CREATE POLICY "teacher manages own curriculum" ON public.curriculum FOR ALL
  USING (auth.uid() = teacher_id) WITH CHECK (auth.uid() = teacher_id);

CREATE INDEX ON public.curriculum(teacher_id);
CREATE INDEX ON public.curriculum(class_id);