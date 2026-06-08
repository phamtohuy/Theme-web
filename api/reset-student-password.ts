import { createClient } from "@supabase/supabase-js";

const STAFF_ROLES = ["admin", "leader", "deputy", "teacher"];
const ADMIN_ROLES = ["admin", "leader", "deputy"];

const getRequiredEnv = (key: string) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Chưa cấu hình biến môi trường ${key} trên Vercel.`);
  }
  return value;
};

const getSupabaseConfig = () => {
  const supabaseUrl = getRequiredEnv("VITE_SUPABASE_URL");
  const supabaseAnonKey = getRequiredEnv("VITE_SUPABASE_ANON_KEY");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
  return { supabaseUrl, supabaseAnonKey, serviceRoleKey };
};

const getBearerToken = (authorization: unknown) => {
  const value = String(authorization || "");
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
};

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { studentId, password } = req.body || {};
    if (!studentId || !password) {
      return res.status(400).json({ error: "Thiếu studentId hoặc mật khẩu mới." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: "Mật khẩu mới phải có ít nhất 6 ký tự." });
    }

    const { supabaseUrl, supabaseAnonKey, serviceRoleKey } = getSupabaseConfig();
    const accessToken = getBearerToken(req.headers.authorization);
    if (!accessToken) {
      return res.status(401).json({ error: "Bạn cần đăng nhập để đặt lại mật khẩu học sinh." });
    }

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
      return res.status(401).json({ error: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại." });
    }

    const { data: callerProfile, error: profileError } = await authedSupabaseClient
      .from("users")
      .select("id,role,is_approved,email")
      .eq("id", caller.id)
      .maybeSingle();

    const callerEmail = String(caller.email || callerProfile?.email || "").toLowerCase();
    const callerRole = String(callerProfile?.role || "");
    const isMainAdmin = callerEmail === "phamtohuy@gmail.com";
    const isStaff = isMainAdmin || STAFF_ROLES.includes(callerRole);
    const isApprovedStaff = isMainAdmin || callerProfile?.is_approved === true;
    if (profileError || !callerProfile || !isStaff || !isApprovedStaff) {
      return res.status(403).json({ error: "Bạn không có quyền đặt lại mật khẩu học sinh." });
    }

    const { data: student, error: studentError } = await authedSupabaseClient
      .from("users")
      .select("id,name,username,email,role,created_by")
      .eq("id", studentId)
      .maybeSingle();

    if (studentError || !student || student.role !== "student") {
      return res.status(404).json({ error: "Không tìm thấy tài khoản học sinh cần đặt lại mật khẩu." });
    }

    const canManageAll = isMainAdmin || ADMIN_ROLES.includes(callerRole);
    const canReset = canManageAll || student.created_by === caller.id;
    if (!canReset) {
      return res.status(403).json({ error: "Bạn không có quyền đặt lại mật khẩu cho học sinh này." });
    }

    if (!serviceRoleKey) {
      return res.status(501).json({ error: "Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên Vercel nên chưa thể đặt lại mật khẩu học sinh." });
    }

    const adminSupabaseClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });

    const { error: updateAuthError } = await adminSupabaseClient.auth.admin.updateUserById(student.id, {
      password
    });

    if (updateAuthError) {
      const msg = updateAuthError.message || "Không thể đặt lại mật khẩu.";
      if (msg.includes("expected pattern") || msg.toLowerCase().includes("pattern") || msg.toLowerCase().includes("complexity")) {
        return res.status(400).json({ error: "Mật khẩu không đáp ứng chính sách mật khẩu của Supabase. Vui lòng thử mật khẩu mạnh hơn." });
      }
      return res.status(500).json({ error: msg });
    }

    await adminSupabaseClient
      .from("users")
      .update({ raw_password: null, updated_at: new Date().toISOString() })
      .eq("id", student.id);

    return res.json({
      success: true,
      user: {
        id: student.id,
        name: student.name,
        username: student.username
      }
    });
  } catch (err: any) {
    console.error("[Reset Student Password API Error]", err);
    return res.status(500).json({ error: err?.message || "Lỗi đặt lại mật khẩu học sinh" });
  }
}
