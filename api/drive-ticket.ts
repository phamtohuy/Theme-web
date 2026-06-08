import { createHmac } from "crypto";
import { createClient } from "@supabase/supabase-js";

const STAFF_ROLES = ["admin", "leader", "deputy", "teacher"];
const DRIVE_TICKET_ACTIONS = ["upload", "uploadExam", "uploadImage", "delete"];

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
  return { supabaseUrl, supabaseAnonKey };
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

const signDriveTicket = (secret: string, data: any) => {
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

const validateTicketRequest = (body: any) => {
  const action = String(body.action || "").trim();
  if (!DRIVE_TICKET_ACTIONS.includes(action)) {
    return "Drive action không hợp lệ.";
  }

  if (action === "delete") {
    const fileId = String(body.fileId || "").trim();
    if (!/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) {
      return "fileId không hợp lệ.";
    }
    return "";
  }

  const fileName = String(body.fileName || body.filename || "").trim();
  const mimeType = String(body.mimeType || "").trim();
  if (!fileName || !mimeType) {
    return "Thiếu tên file hoặc MIME type.";
  }
  if (!isAllowedDriveMime(action, mimeType)) {
    return "Loại file không được hỗ trợ.";
  }
  return "";
};

const authorizeStaff = async (req: any) => {
  const { supabaseUrl, supabaseAnonKey } = getSupabaseConfig();
  const accessToken = getBearerToken(req.headers.authorization);
  if (!accessToken) {
    return { ok: false, status: 401, error: "Bạn cần đăng nhập để upload/xóa file Drive." };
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
    return { ok: false, status: 401, error: "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại." };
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
    return { ok: false, status: 403, error: "Bạn không có quyền upload/xóa file Drive." };
  }

  return { ok: true, status: 200, error: "" };
};

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = readRequestBody(req);
    const action = String(body.action || "").trim();
    const validationError = validateTicketRequest(body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    if (action !== "uploadImage") {
      const auth = await authorizeStaff(req);
      if (!auth.ok) {
        return res.status(auth.status).json({ error: auth.error });
      }
    }

    const signingSecret = getDriveSigningSecret();
    if (!signingSecret) {
      return res.status(501).json({ error: "Chưa cấu hình GAS_SIGNING_SECRET trên Vercel." });
    }

    const issuedAt = Date.now();
    const signature = signDriveTicket(signingSecret, {
      ...body,
      action,
      issuedAt
    });

    return res.json({
      success: true,
      issuedAt,
      signature
    });
  } catch (err: any) {
    console.error("[Drive Ticket API Error]", err);
    return res.status(500).json({ error: err?.message || "Lỗi cấp vé upload Drive" });
  }
}
