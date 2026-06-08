import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';

const loadedEnv = loadEnv(process.env.NODE_ENV || 'development', process.cwd(), '');

const getRequiredEnv = (key: string) => {
  const value = process.env[key] || loadedEnv[key];
  if (!value) {
    throw new Error(`Thiếu biến môi trường ${key}.`);
  }
  return value;
};

const supabaseUrl = getRequiredEnv('VITE_SUPABASE_URL');
const supabaseAnonKey = getRequiredEnv('VITE_SUPABASE_ANON_KEY');

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function run() {
  console.log("=== DB QUERY START ===");
  const { data: users, error: uErr } = await supabase.from('users').select('id, name, email, role');
  if (uErr) console.error("users error:", uErr);
  else console.log("USERS:", users);

  const { data: exams, error: exErr } = await supabase.from('exams').select('id, title, created_by');
  if (exErr) console.error("exams error:", exErr);
  else console.log("EXAMS COUNT:", exams?.length, exams);

  const { data: rooms, error: rErr } = await supabase.from('rooms').select('id, exam_title, teacher_id');
  if (rErr) console.error("rooms error:", rErr);
  else console.log("ROOMS COUNT:", rooms?.length, rooms);

  const { data: lessons, error: lErr } = await supabase.from('lessons').select('id, title, teacher_id');
  if (lErr) console.error("lessons error:", lErr);
  else console.log("LESSONS COUNT:", lessons?.length, lessons);
}

run();
