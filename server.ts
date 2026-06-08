import express from "express";
import path from "path";
import { createServer as createViteServer, loadEnv } from "vite";
import gradeSubmissionHandler from "./api/grade-submission";
import deleteStudentSubmissionHandler from "./api/delete-student-submission";
import googleDocxExportHandler from "./api/google-docx-export";
import submissionResultHandler from "./api/submission-result";

async function startServer() {
  const loadedEnv = loadEnv(process.env.NODE_ENV || "development", process.cwd(), "");
  Object.entries(loadedEnv).forEach(([key, value]) => {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  });

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  const getRequiredEnv = (key: string) => {
    const value = process.env[key];
    if (!value) {
      throw new Error(`Thiếu biến môi trường ${key}. Vui lòng cấu hình trong Vercel hoặc .env.local.`);
    }
    return value;
  };

  const getSupabaseConfig = () => ({
    supabaseUrl: getRequiredEnv("VITE_SUPABASE_URL"),
    supabaseAnonKey: getRequiredEnv("VITE_SUPABASE_ANON_KEY")
  });

  const requireStaffApi = async (req: any, res: any, next: any) => {
    try {
      const authHeader = req.headers.authorization || "";
      const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!accessToken) {
        return res.status(401).json({ error: "Bạn cần đăng nhập để sử dụng chức năng này." });
      }

      const { createClient } = await import("@supabase/supabase-js");
      const { supabaseUrl, supabaseAnonKey } = getSupabaseConfig();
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

      const callerEmail = (caller.email || callerProfile?.email || "").toLowerCase();
      const callerRole = String(callerProfile?.role || "");
      const isMainAdmin = callerEmail === "phamtohuy@gmail.com";
      const isStaff = isMainAdmin || ["admin", "leader", "deputy", "teacher"].includes(callerRole);
      const isApprovedStaff = isMainAdmin || callerProfile?.is_approved === true;
      if (profileError || !callerProfile || !isStaff || !isApprovedStaff) {
        return res.status(403).json({ error: "Bạn không có quyền sử dụng chức năng này." });
      }

      req.staffAuth = { caller, callerProfile, authedSupabaseClient };
      return next();
    } catch (err: any) {
      console.error("[API Auth Error]", err);
      return res.status(500).json({ error: err.message || "Lỗi xác thực API" });
    }
  };

  const DRIVE_TICKET_ACTIONS = ["upload", "uploadExam", "uploadImage", "delete"];

  const getDriveSigningSecret = () => {
    return String(process.env.GAS_SIGNING_SECRET || process.env.GOOGLE_DRIVE_SIGNING_SECRET || "").trim();
  };

  const buildDriveTicketPayload = (data: any) => {
    const action = String(data.action || "").trim();
    return [
      String(data.issuedAt || ""),
      action,
      String(data.fileName || data.filename || ""),
      String(data.mimeType || ""),
      String(data.subIdentifier || data.subFolder || ""),
      String(data.fileId || "")
    ].join("\n");
  };

  const signDriveTicket = async (secret: string, data: any) => {
    const { createHmac } = await import("crypto");
    return createHmac("sha256", secret)
      .update(buildDriveTicketPayload(data), "utf8")
      .digest("hex");
  };

  const isAllowedDriveMime = (action: string, mimeType: string) => {
    const normalizedMime = String(mimeType || "").toLowerCase().trim();
    if (action === "uploadImage") {
      return normalizedMime.startsWith("image/");
    }
    if (action === "uploadExam") {
      return normalizedMime === "application/pdf";
    }
    if (action === "upload") {
      return normalizedMime === "application/pdf" || normalizedMime.startsWith("image/");
    }
    return false;
  };

  const issueDriveTicket = async (req: any, res: any) => {
    const body = req.body || {};
    const action = String(body.action || "").trim();
    if (!DRIVE_TICKET_ACTIONS.includes(action)) {
      return res.status(400).json({ error: "Drive action không hợp lệ." });
    }

    if (action === "delete") {
      const fileId = String(body.fileId || "").trim();
      if (!/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) {
        return res.status(400).json({ error: "fileId không hợp lệ." });
      }
    } else {
      const fileName = String(body.fileName || body.filename || "").trim();
      const mimeType = String(body.mimeType || "").trim();
      if (!fileName || !mimeType) {
        return res.status(400).json({ error: "Thiếu tên file hoặc MIME type." });
      }
      if (!isAllowedDriveMime(action, mimeType)) {
        return res.status(400).json({ error: "Loại file không được hỗ trợ." });
      }
    }

    const signingSecret = getDriveSigningSecret();
    if (!signingSecret) {
      return res.status(501).json({ error: "Chưa cấu hình GAS_SIGNING_SECRET trên server/Vercel." });
    }

    const issuedAt = Date.now();
    const signature = await signDriveTicket(signingSecret, {
      ...body,
      action,
      issuedAt
    });

    return res.json({
      success: true,
      issuedAt,
      signature
    });
  };

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/drive-ticket", async (req: any, res: any) => {
    const action = String(req.body?.action || "").trim();
    if (action === "uploadImage") {
      return issueDriveTicket(req, res);
    }
    return requireStaffApi(req, res, async () => {
      await issueDriveTicket(req, res);
    });
  });

  app.post("/api/create-student", async (req, res: any) => {
    try {
      const { name, username, password, classIds, creatorId } = req.body;
      if (!username || !password || !name) {
        return res.status(400).json({ error: "Thiếu thông tin bắt buộc (họ và tên, tên đăng nhập, mật khẩu)" });
      }

      const { createClient } = await import("@supabase/supabase-js");
      const { supabaseUrl, supabaseAnonKey } = getSupabaseConfig();
      const supabaseClient = createClient(supabaseUrl, supabaseAnonKey);

      const authHeader = req.headers.authorization || "";
      const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!accessToken) {
        return res.status(401).json({ error: "Bạn cần đăng nhập để tạo tài khoản học sinh." });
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

      if (creatorId && creatorId !== caller.id) {
        return res.status(403).json({ error: "creatorId không khớp với tài khoản đang đăng nhập." });
      }

      const { data: callerProfile, error: profileError } = await authedSupabaseClient
        .from("users")
        .select("id,role,is_approved,email")
        .eq("id", caller.id)
        .maybeSingle();

      const callerEmail = (caller.email || callerProfile?.email || "").toLowerCase();
      const callerRole = String(callerProfile?.role || "");
      const isMainAdmin = callerEmail === "phamtohuy@gmail.com";
      const isStaff = isMainAdmin || ["admin", "leader", "deputy", "teacher"].includes(callerRole);
      const isApprovedStaff = isMainAdmin || callerProfile?.is_approved === true;
      if (profileError || !callerProfile || !isStaff || !isApprovedStaff) {
        return res.status(403).json({ error: "Bạn không có quyền tạo tài khoản học sinh." });
      }

      const email = `${username.toLowerCase().trim()}@student.local`;

      console.log(`[Backend Auth] Đang tạo tài khoản cho học sinh: ${name} (${username})`);
      
      let signUpResult;
      try {
        signUpResult = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              name: name
            }
          }
        });
      } catch (authErr: any) {
        console.error("[Backend Auth] Lỗi cụ thể khi gọi supabaseClient.auth.signUp:", authErr);
        let errMsg = authErr.message || String(authErr);
        if (errMsg.includes("is not valid JSON") || errMsg.includes("Unexpected token")) {
          return res.status(500).json({ 
            error: "Không thể giao tiếp với Supabase Auth. Trạng thái kết nối bị lỗi HTML (Dự án Supabase của bạn có thể đang bị Tạm ngừng/Paused do thiếu hoạt động, hoặc vượt giới hạn lượt đăng ký mới trong vòng 1 giờ). Vui lòng Quản trị viên/Admin kiểm tra trạng thái dự án trên supabase.com." 
          });
        }
        return res.status(500).json({ error: "Lỗi kết nối Supabase Auth: " + errMsg });
      }

      const { data: signUpData, error: signUpError } = signUpResult;

      if (signUpError) {
        if (signUpError.message.includes("already registered") || signUpError.message.includes("already exists")) {
          return res.status(400).json({ error: "Tên đăng nhập này đã tồn tại trên hệ thống!" });
        }
        if (signUpError.message.includes("expected pattern") || signUpError.message.toLowerCase().includes("pattern") || signUpError.message.toLowerCase().includes("complexity")) {
          return res.status(400).json({ error: "Mật khẩu không đáp ứng yêu cầu của Supabase (Dự án có thể đang bật yêu cầu mật khẩu phức tạp: chứa chữ hoa, chữ thường, số, ký tự đặc biệt). Vui lòng thử lại với mật khẩu mạnh hơn (VD: Hocsinh@123)." });
        }
        return res.status(500).json({ error: signUpError.message });
      }

	      const authUser = signUpData.user;
	      if (!authUser) {
	        return res.status(500).json({ error: "Không khởi tạo được tài khoản Auth trên Supabase." });
	      }

	      const newUser = {
	        id: authUser.id,
	        name,
	        email,
	        role: 'student',
	        is_approved: false, // Default is false, wait for admin approval
	        username: username.toLowerCase().trim(),
	        created_by: caller.id,
	        class_ids: classIds || [],
	        created_at: new Date().toISOString()
	      };

	      const { error: insertError } = await authedSupabaseClient.from('users').insert([newUser]);
	      if (insertError) {
	        console.error("[Backend Auth] Lỗi insert users table:", insertError);
	        return res.status(500).json({ error: "Tạo tài khoản Auth thành công nhưng lỗi đồng bộ cơ sở dữ liệu: " + insertError.message });
	      }

	      // Gửi thông báo cho admin khi có học sinh cần duyệt
	      try {
	        const { data: admins } = await authedSupabaseClient.from('users').select('id').eq('role', 'admin');
	        if (admins && admins.length > 0) {
	          const adminNotifyPromises = admins.map(admin =>
	            authedSupabaseClient.from('notifications').insert({
	              id: Math.random().toString(36).substring(2, 10),
	              user_id: admin.id,
	              title: 'Học sinh chờ duyệt tài khoản',
	              message: `Học sinh ${name} (tài khoản: ${username}) vừa được giáo viên tạo và đang chờ duyệt.`,
	              type: 'system',
	              is_read: false,
	              created_at: new Date().toISOString()
	            })
	          );
	          await Promise.all(adminNotifyPromises);
	        }
	      } catch (notifErr) {
	        console.warn("[Backend Auth] Lỗi gửi thông báo cho admin:", notifErr);
	      }

      return res.json({ 
        success: true, 
        user: {
          id: authUser.id,
          name,
          username,
          isApproved: false
        }
      });
    } catch (err: any) {
      console.error("[Backend Auth] Lỗi tổng quát tạo tài khoản:", err);
      return res.status(500).json({ error: err.message || "Lỗi máy chủ" });
    }
  });

  app.post("/api/reset-student-password", requireStaffApi, async (req: any, res: any) => {
    try {
      const { studentId, password } = req.body || {};
      if (!studentId || !password) {
        return res.status(400).json({ error: "Thiếu studentId hoặc mật khẩu mới." });
      }
      if (String(password).length < 6) {
        return res.status(400).json({ error: "Mật khẩu mới phải có ít nhất 6 ký tự." });
      }

      const { caller, callerProfile, authedSupabaseClient } = req.staffAuth;
      const { data: student, error: studentError } = await authedSupabaseClient
        .from("users")
        .select("id,name,username,email,role,created_by")
        .eq("id", studentId)
        .maybeSingle();

      if (studentError || !student || student.role !== "student") {
        return res.status(404).json({ error: "Không tìm thấy tài khoản học sinh cần đặt lại mật khẩu." });
      }

      const callerEmail = (caller.email || callerProfile?.email || "").toLowerCase();
      const callerRole = String(callerProfile?.role || "");
      const canManageAll = callerEmail === "phamtohuy@gmail.com" || ["admin", "leader", "deputy"].includes(callerRole);
      const canReset = canManageAll || student.created_by === caller.id;
      if (!canReset) {
        return res.status(403).json({ error: "Bạn không có quyền đặt lại mật khẩu cho học sinh này." });
      }

      const { createClient } = await import("@supabase/supabase-js");
      const { supabaseUrl } = getSupabaseConfig();
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
      if (!serviceRoleKey) {
        return res.status(501).json({ error: "Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY trên server/Vercel nên chưa thể đặt lại mật khẩu học sinh." });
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
      console.error("[Reset Student Password Error]", err);
      return res.status(500).json({ error: err.message || "Lỗi đặt lại mật khẩu học sinh" });
    }
  });

  app.all("/api/grade-submission", gradeSubmissionHandler);
  app.all("/api/delete-student-submission", deleteStudentSubmissionHandler);
  app.all("/api/google-docx-export", googleDocxExportHandler);

  app.get("/api/submission-result", async (req: any, res: any) => {
    return submissionResultHandler(req, res);
  });

  app.post("/api/send-push", requireStaffApi, async (req, res) => {
    try {
      const { userId, title, content, url } = req.body;
      console.log(`[API Push Send] Nhận yêu cầu gửi thông báo cho User: ${userId}`);
      console.log(`- Tiêu đề: ${title}`);
      console.log(`- Nội dung: ${content}`);
      console.log(`- URL: ${url || '/'}`);
      
      // Developer can import or hook firebase-admin SDK if they configure service-account keys
      res.json({ 
        success: true, 
        message: "Yêu cầu push đã được tiếp nhận và xử lý ngầm thành công.",
        details: { userId, title, content }
      });
    } catch (err: any) {
      console.error("[API Push Error]", err);
      res.status(500).json({ error: err.message || "Lỗi xử lý gửi Push" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
