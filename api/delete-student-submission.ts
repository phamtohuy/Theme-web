import { createClient } from "@supabase/supabase-js";

const getRequiredEnv = (key: string) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing server environment variable: ${key}`);
  }
  return value;
};

const getSupabaseServerConfig = () => {
  const supabaseUrl = getRequiredEnv("VITE_SUPABASE_URL");
  const supabaseAnonKey = getRequiredEnv("VITE_SUPABASE_ANON_KEY");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  if (!serviceRoleKey) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY on Vercel.");
  }
  return { supabaseUrl, supabaseAnonKey, serviceRoleKey };
};

const getBearerToken = (authorization: unknown) => {
  const value = String(authorization || "");
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
};

const readRequestBody = (req: any) => {
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body || "{}");
    } catch (err) {
      return {};
    }
  }
  return req.body || {};
};

const getSubmissionOwnerMatches = (submission: any, callerId: string) => {
  const studentInfo = submission?.student_info || {};
  return (
    submission?.student_id === callerId ||
    studentInfo?.id === callerId ||
    studentInfo?.studentId === callerId
  );
};

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      route: "delete-student-submission",
      method: "POST required"
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const accessToken = getBearerToken(req.headers.authorization);
    if (!accessToken) {
      return res.status(401).json({ error: "Bạn cần đăng nhập để xoá lịch sử bài làm." });
    }

    const body = readRequestBody(req);
    const submissionId = String(body.submissionId || "").trim();
    if (!submissionId) {
      return res.status(400).json({ error: "Thiếu submissionId." });
    }

    const { supabaseUrl, supabaseAnonKey, serviceRoleKey } = getSupabaseServerConfig();
    const authedSupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });

    const { data: authData, error: authError } = await authedSupabaseClient.auth.getUser(accessToken);
    const caller = authData?.user;
    if (authError || !caller) {
      return res.status(401).json({ error: "Phiên đăng nhập không hợp lệ." });
    }

    const adminSupabaseClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });

    const { data: submission, error: submissionError } = await adminSupabaseClient
      .from("submissions")
      .select("id, student_id, student_info, hidden_from_student")
      .eq("id", submissionId)
      .maybeSingle();

    if (submissionError) {
      throw submissionError;
    }

    if (!submission) {
      return res.status(404).json({ error: "Không tìm thấy bài làm." });
    }

    if (!getSubmissionOwnerMatches(submission, caller.id)) {
      return res.status(403).json({ error: "Bạn không có quyền xoá lịch sử bài làm này." });
    }

    if (submission.hidden_from_student === true) {
      return res.status(200).json({ success: true, alreadyHidden: true });
    }

    const { error: updateError } = await adminSupabaseClient
      .from("submissions")
      .update({
        hidden_from_student: true,
        student_hidden_at: new Date().toISOString()
      })
      .eq("id", submissionId);

    if (updateError) {
      throw updateError;
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error("[Delete Student Submission History Error]", err);
    return res.status(500).json({
      error: err?.message || "Không thể xoá lịch sử bài làm."
    });
  }
}
