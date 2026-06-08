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
  const { data: exams, error } = await supabase.from('exams').select('*');
  if (error) {
    console.error('error fetching exams:', error);
    return;
  }
  console.log(`Found ${exams?.length} exams total`);
  exams?.forEach(e => {
    if (e.title && e.title.includes('Chuyển động thẳng')) {
      console.log('Exam ID:', e.id);
      console.log('Title:', e.title);
      console.log('PDF Url:', e.pdf_url);
      console.log('PDF Drive Url:', e.pdf_drive_url);
      console.log('pdfVariants:', e.pdf_variants);
      console.log('has pdf subcollection:', e.has_pdf_subcollection);
      console.log('is auto generated:', e.is_auto_generated);
      console.log('has questions:', !!e.questions);
    }
  });

  const { data: rooms, error: rErr } = await supabase.from('rooms').select('*');
  if (rErr) {
     console.error('error rooms:', rErr);
     return;
  }
  console.log(`Found ${rooms?.length} rooms total`);
  rooms?.forEach(r => {
    if (r.type === 'practice') {
       console.log(`Practice room found: ID: ${r.id}, Code: ${r.code}, Title: ${r.title || r.exam_title || 'unnamed'}, status: ${r.status}, exam_id: ${r.exam_id}, exam_ids: ${r.exam_ids}`);
    }
  });
}

run();
