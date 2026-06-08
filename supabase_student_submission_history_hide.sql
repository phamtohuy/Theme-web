alter table public.submissions
  add column if not exists hidden_from_student boolean not null default false,
  add column if not exists student_hidden_at timestamptz;

create index if not exists idx_submissions_student_history_visible
  on public.submissions (student_id, hidden_from_student, created_at desc);
