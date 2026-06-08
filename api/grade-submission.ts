import { createClient } from "@supabase/supabase-js";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "10mb"
    }
  }
};

const STAFF_ROLES = ["admin", "leader", "deputy", "teacher"];
const ADMIN_ROLES = ["admin", "leader", "deputy"];
let gradingContextRpcAvailable: boolean | null = null;
let saveGradedSubmissionRpcAvailable: boolean | null = null;

const SUBMISSION_LOOKUP_COLUMNS = [
  "id",
  "room_id",
  "room_code",
  "exam_id",
  "student_info",
  "student_id",
  "assigned_code",
  "status",
  "created_at"
].join(",");

const ROOM_LOOKUP_COLUMNS = ["id", "exam_id", "exam_ids", "teacher_id", "submitted_count"].join(",");

const EXAM_GRADING_COLUMNS = ["id", "questions", "answers", "points_config", "pdf_variants"].join(",");

const UPDATED_SUBMISSION_COLUMNS = [
  "id",
  "room_id",
  "room_code",
  "exam_id",
  "student_info",
  "student_id",
  "total_score",
  "essay_score",
  "assigned_code",
  "essay_images",
  "ai_feedback",
  "essay_feedback",
  "tab_switch_count",
  "tab_switch_warnings",
  "focus_status",
  "time_left",
  "total_questions",
  "answered_count",
  "score_breakdown",
  "last_active",
  "submitted_at",
  "created_at",
  "status",
  "answers",
  "score",
  "duration"
].join(",");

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

const getBearerToken = (authorization: unknown) => {
  const value = String(authorization || "");
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
};

const parseJsonValue = (value: any, fallback: any) => {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch (err) {
    return fallback;
  }
};

const isMissingRpcError = (error: any) => error?.code === "42883" || String(error?.message || "").includes("Could not find the function");

const sanitizeJson = (value: any) => JSON.parse(JSON.stringify(value ?? null));

const isAnsweredValue = (value: any) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.some(isAnsweredValue);
  if (typeof value === "object") return Object.values(value).some(isAnsweredValue);
  return true;
};

const countAnswered = (answers: any) => {
  if (!answers || typeof answers !== "object") return 0;
  return Object.values(answers).filter(isAnsweredValue).length;
};

const normalizeToken = (value: any) => {
  return String(value ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0110/g, "D")
    .replace(/\u0111/g, "d")
    .toUpperCase();
};

const parseTFData = (val: any) => {
  const res: Record<string, boolean | null> = {
    a: null,
    b: null,
    c: null,
    d: null,
    e: null,
    f: null,
    g: null,
    h: null
  };
  if (!val || val === "null" || val === "{}") return res;

  let data = val;
  if (typeof val === "string" && val.trim().startsWith("{")) {
    try {
      data = JSON.parse(val);
    } catch (err) {
      data = {};
    }
  }

  const setLetter = (letter: string, raw: any) => {
    const normalized = normalizeToken(raw);
    if (normalized === "D" || normalized === "TRUE" || normalized === "T" || normalized === "DUNG") {
      res[letter] = true;
    } else if (normalized === "S" || normalized === "FALSE" || normalized === "F" || normalized === "SAI") {
      res[letter] = false;
    }
  };

  if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    Object.keys(res).forEach((letter) => {
      const v = data[letter] !== undefined ? data[letter] : data[letter.toUpperCase()];
      setLetter(letter, v);
    });
    return res;
  }

  if (Array.isArray(data)) {
    const keys = Object.keys(res);
    data.forEach((part, idx) => {
      if (idx < keys.length) setLetter(keys[idx], part);
    });
    return res;
  }

  if (typeof val === "string") {
    const parts = val.split(",").map((s: string) => s.trim());
    const keys = Object.keys(res);
    parts.forEach((part: string, idx: number) => {
      if (part.includes(":") || part.includes("=")) {
        const sep = part.includes(":") ? ":" : "=";
        const subParts = part.split(sep).map((x) => x.trim());
        const letter = String(subParts[0] || "").toLowerCase();
        if (keys.includes(letter)) setLetter(letter, subParts[1]);
        return;
      }
      if (idx < keys.length) setLetter(keys[idx], part);
    });
  }

  return res;
};

const calculateScore = (answers: Record<string | number, any>, exam: any) => {
  const pointsConfig = exam?.pointsConfig || { maxScore: 10, sections: [] };
  let totalScore = 0;
  const breakdown = {
    totalScore: 0,
    multipleChoice: { correct: 0, total: 0, points: 0 },
    trueFalse: { details: {} as any, total: 0, totalIdeas: 0, points: 0, correctIdeas: 0 },
    shortAnswer: { correct: 0, total: 0, points: 0 }
  };

  if (!exam || !Array.isArray(exam.questions)) return breakdown;

  const getPartType = (q: any) => {
    if (q.type) return q.type;
    const num = Number(q.number);
    if (num < 200) return "multiple_choice";
    if (num >= 200 && num < 300) return "true_false";
    return "short_answer";
  };

  exam.questions.forEach((q: any) => {
    const qType = getPartType(q);
    const qNumber = q.number;
    const uAns = answers[qNumber];
    const cAns = q.correctAnswer || (exam.answers && exam.answers[qNumber]);
    if (!cAns) return;

    if (qType === "multiple_choice") {
      breakdown.multipleChoice.total += 1;
      const section = pointsConfig.sections?.find((s: any) => s.questionType === "multiple_choice") || {
        pointsPerQuestion: 0.25
      };
      const normalizedUser = normalizeToken(uAns).replace(/[^A-Z]/g, "");
      const normalizedCorrect = normalizeToken(cAns).replace(/[^A-Z]/g, "");
      if (normalizedUser && normalizedUser === normalizedCorrect) {
        breakdown.multipleChoice.correct += 1;
        breakdown.multipleChoice.points += section.pointsPerQuestion;
        totalScore += section.pointsPerQuestion;
      }
    } else if (qType === "true_false") {
      const validLetters =
        q.options && q.options.length > 0 ? q.options.map((o: any) => String(o.letter).toLowerCase()) : ["a", "b", "c", "d"];
      const currentTotalIdeas = validLetters.length;

      breakdown.trueFalse.total += 1;
      breakdown.trueFalse.totalIdeas += currentTotalIdeas;

      const uParsed = parseTFData(uAns);
      const cParsed = parseTFData(cAns);
      let correctIdeas = 0;
      validLetters.forEach((letter: string) => {
        if (uParsed[letter] !== null && uParsed[letter] === cParsed[letter]) correctIdeas += 1;
      });
      breakdown.trueFalse.correctIdeas += correctIdeas;

      const section = pointsConfig.sections?.find((s: any) => s.questionType === "true_false") || {
        pointsPerQuestion: 1
      };
      const maxPts = section.pointsPerQuestion;
      let ptsEarned = 0;
      if (currentTotalIdeas === 4) {
        if (correctIdeas === 1) ptsEarned = Number((0.1 * maxPts).toFixed(2));
        if (correctIdeas === 2) ptsEarned = Number((0.25 * maxPts).toFixed(2));
        if (correctIdeas === 3) ptsEarned = Number((0.5 * maxPts).toFixed(2));
        if (correctIdeas === 4) ptsEarned = maxPts;
      } else {
        ptsEarned = Number(((correctIdeas / currentTotalIdeas) * maxPts).toFixed(2));
      }

      breakdown.trueFalse.details[qNumber] = {
        correctCount: correctIdeas,
        totalIdeas: currentTotalIdeas,
        points: ptsEarned
      };
      breakdown.trueFalse.points += ptsEarned;
      totalScore += ptsEarned;
    } else if (qType === "short_answer") {
      breakdown.shortAnswer.total += 1;
      const section = pointsConfig.sections?.find((s: any) => s.questionType === "short_answer") || {
        pointsPerQuestion: 0.5
      };
      if (uAns && typeof cAns === "string") {
        const normalizedStudentAns = String(uAns).trim().toLowerCase().replace(/\s+/g, " ");
        const possibleCorrectAnswers = cAns.split("|").map((a) => a.trim().toLowerCase().replace(/\s+/g, " "));
        if (possibleCorrectAnswers.includes(normalizedStudentAns)) {
          breakdown.shortAnswer.correct += 1;
          breakdown.shortAnswer.points += section.pointsPerQuestion;
          totalScore += section.pointsPerQuestion;
        }
      }
    }
  });

  breakdown.totalScore = totalScore;
  return breakdown;
};

const mapSubmission = (d: any) => ({
  ...d,
  roomId: d.room_id,
  roomCode: d.room_code,
  examId: d.exam_id,
  studentInfo: d.student_info,
  studentId: d.student_id,
  totalScore: d.total_score,
  essayScore: d.essay_score,
  assignedCode: d.assigned_code,
  essayImages: d.essay_images,
  aiFeedback: d.ai_feedback,
  essayFeedback: d.essay_feedback,
  tabSwitchCount: d.tab_switch_count,
  tabSwitchWarnings: d.tab_switch_warnings,
  focusStatus: d.focus_status,
  timeLeft: d.time_left,
  totalQuestions: d.total_questions,
  answeredCount: d.answered_count,
  scoreBreakdown: d.score_breakdown,
  lastActive: d.last_active,
  submittedAt: d.submitted_at,
  createdAt: d.created_at
});

const getSubmissionOwnerMatches = (submission: any, callerId: string) => {
  const studentInfo = submission?.student_info || {};
  return submission?.student_id === callerId || studentInfo?.id === callerId || studentInfo?.studentId === callerId;
};

const buildGradingExam = (exam: any, assignedCode?: string | null) => {
  const baseExam = {
    ...exam,
    questions: parseJsonValue(exam?.questions, []),
    answers: parseJsonValue(exam?.answers, {}),
    pointsConfig: parseJsonValue(exam?.points_config, exam?.pointsConfig || { maxScore: 10, sections: [] }),
    pdfVariants: parseJsonValue(exam?.pdf_variants, [])
  };

  const variants = Array.isArray(baseExam.pdfVariants) ? baseExam.pdfVariants : [];
  if (assignedCode) {
    const targetVariant = variants.find((variant: any) => String(variant?.code || "") === String(assignedCode));
    if (targetVariant?.questions && targetVariant?.answers) {
      return {
        ...baseExam,
        questions: parseJsonValue(targetVariant.questions, []),
        answers: parseJsonValue(targetVariant.answers, {})
      };
    }
  }

  return baseExam;
};

const loadGradingContextViaRpc = async (
  adminSupabaseClient: any,
  input: {
    submissionId: string;
    callerId: string;
    callerEmail: string;
    requestedExamId: string | null;
  }
) => {
  if (gradingContextRpcAvailable === false) return null;

  const { data, error } = await adminSupabaseClient.rpc("get_submission_grading_context", {
    p_submission_id: input.submissionId,
    p_caller_id: input.callerId,
    p_caller_email: input.callerEmail,
    p_requested_exam_id: input.requestedExamId
  });

  if (error) {
    if (isMissingRpcError(error)) {
      gradingContextRpcAvailable = false;
    } else {
      gradingContextRpcAvailable = false;
      console.warn("[Grade Submission] RPC context unavailable, using fallback:", error.message || error);
    }
    return null;
  }

  gradingContextRpcAvailable = true;
  const result = parseJsonValue(data, null);
  const status = Number(result?.status || 200);
  if (status !== 200) {
    return {
      apiResult: {
        status,
        body: { error: result?.error || "Could not load grading context." }
      }
    };
  }

  if (!result?.submission || !result?.exam) return null;

  return {
    submission: result.submission,
    room: result.room || null,
    exam: result.exam
  };
};

const saveGradedSubmissionViaRpc = async (adminSupabaseClient: any, submissionId: string, updatePayload: any) => {
  if (saveGradedSubmissionRpcAvailable === false) return null;

  const { data, error } = await adminSupabaseClient.rpc("save_graded_submission", {
    p_submission_id: submissionId,
    p_update_payload: sanitizeJson(updatePayload)
  });

  if (error) {
    if (isMissingRpcError(error)) {
      saveGradedSubmissionRpcAvailable = false;
    } else {
      saveGradedSubmissionRpcAvailable = false;
      console.warn("[Grade Submission] RPC save unavailable, using fallback:", error.message || error);
    }
    return null;
  }

  saveGradedSubmissionRpcAvailable = true;
  const result = parseJsonValue(data, null);
  const status = Number(result?.status || 200);
  if (status !== 200) {
    return {
      apiResult: {
        status,
        body: { error: result?.error || "Could not save graded submission." }
      }
    };
  }

  const submission = result?.submission || result;
  return submission ? { submission } : null;
};

const gradeSubmissionServerSide = async (input: any, authorization: unknown) => {
  const startedAt = Date.now();
  const submissionId = String(input?.submissionId || "").trim();
  const requestedExamId = String(input?.examId || input?.exam_id || "").trim() || null;
  if (!submissionId) {
    return { status: 400, body: { error: "Missing submissionId." } };
  }
  if (!input || typeof input.answers !== "object" || input.answers === null || Array.isArray(input.answers)) {
    return { status: 400, body: { error: "Missing valid answers payload." } };
  }

  const accessToken = getBearerToken(authorization);
  if (!accessToken) {
    return { status: 401, body: { error: "Login is required to submit this exam." } };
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
    return { status: 401, body: { error: "Invalid login session. Please sign in again." } };
  }

  const adminSupabaseClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });

  let usedContextRpc = false;
  let usedSaveRpc = false;
  let submission: any = null;
  let room: any = null;
  let exam: any = null;

  const rpcContext = await loadGradingContextViaRpc(adminSupabaseClient, {
    submissionId,
    callerId: caller.id,
    callerEmail: String(caller.email || ""),
    requestedExamId
  });
  if (rpcContext?.apiResult) return rpcContext.apiResult;
  if (rpcContext?.submission && rpcContext?.exam) {
    usedContextRpc = true;
    submission = rpcContext.submission;
    room = rpcContext.room || null;
    exam = rpcContext.exam;
  }

  if (!submission || !exam) {
    const submissionPromise = adminSupabaseClient
      .from("submissions")
      .select(SUBMISSION_LOOKUP_COLUMNS)
      .eq("id", submissionId)
      .maybeSingle();
    const requestedExamPromise = requestedExamId
      ? adminSupabaseClient.from("exams").select(EXAM_GRADING_COLUMNS).eq("id", requestedExamId).maybeSingle()
      : Promise.resolve({ data: null, error: null });

    const [submissionResult, requestedExamResult] = await Promise.all([submissionPromise, requestedExamPromise]);
    submission = submissionResult.data;

    if (submissionResult.error || !submission) {
      return { status: 404, body: { error: "Submission not found." } };
    }

    const isOwner = getSubmissionOwnerMatches(submission, caller.id);
    const roomId = submission.room_id;
    const submissionExamId = submission.exam_id;
    if (requestedExamId && submissionExamId && String(requestedExamId) !== String(submissionExamId)) {
      return { status: 400, body: { error: "Submitted exam does not match the current exam." } };
    }

    const canUseRequestedExam = Boolean(requestedExamId && (!submissionExamId || String(requestedExamId) === String(submissionExamId)));
    const roomPromise = roomId
      ? adminSupabaseClient.from("rooms").select(ROOM_LOOKUP_COLUMNS).eq("id", roomId).maybeSingle()
      : Promise.resolve({ data: null, error: null });
    const callerProfilePromise = isOwner
      ? Promise.resolve({ data: null, error: null })
      : adminSupabaseClient.from("users").select("id,role,is_approved,email").eq("id", caller.id).maybeSingle();
    const initialExamPromise = canUseRequestedExam
      ? Promise.resolve(requestedExamResult)
      : submissionExamId
        ? adminSupabaseClient.from("exams").select(EXAM_GRADING_COLUMNS).eq("id", submissionExamId).maybeSingle()
        : Promise.resolve({ data: null, error: null });

    const [roomResult, callerProfileResult, initialExamResult] = await Promise.all([
      roomPromise,
      callerProfilePromise,
      initialExamPromise
    ]);

    if (roomResult.error) {
      return { status: 500, body: { error: roomResult.error.message || "Could not load exam room." } };
    }
    room = roomResult.data;
    const callerProfile = callerProfileResult.data;

    const callerEmail = String(caller.email || callerProfile?.email || "").toLowerCase();
    const callerRole = String(callerProfile?.role || "");
    const isMainAdmin = callerEmail === "phamtohuy@gmail.com";
    const isStaff = isMainAdmin || STAFF_ROLES.includes(callerRole);
    const canManageAll = isMainAdmin || ADMIN_ROLES.includes(callerRole);
    const canManageRoom = canManageAll || (isStaff && room?.teacher_id === caller.id);

    if (!isOwner && !canManageRoom) {
      return { status: 403, body: { error: "You do not have permission to grade this submission." } };
    }

    const roomExamIds = Array.isArray(room?.exam_ids) ? room.exam_ids : parseJsonValue(room?.exam_ids, []);
    const roomExamIdSet = new Set((Array.isArray(roomExamIds) ? roomExamIds : []).map((value: any) => String(value)));
    const examId = submissionExamId || requestedExamId || room?.exam_id || roomExamIds[0];
    if (!examId) {
      return { status: 400, body: { error: "Submission is not linked to an exam." } };
    }

    if (
      room &&
      room.id &&
      (room.exam_id || roomExamIdSet.size > 0) &&
      String(room.exam_id || "") !== String(examId) &&
      !roomExamIdSet.has(String(examId))
    ) {
      return { status: 400, body: { error: "Submission exam does not match the room exam." } };
    }

    exam = initialExamResult.data;
    let examError = initialExamResult.error;
    if (!exam) {
      const fetchedExam = await adminSupabaseClient
        .from("exams")
        .select(EXAM_GRADING_COLUMNS)
        .eq("id", examId)
        .maybeSingle();
      exam = fetchedExam.data;
      examError = fetchedExam.error;
    }

    if (examError || !exam) {
      return { status: 404, body: { error: "Exam not found for grading." } };
    }
  }

  const answers = sanitizeJson(input.answers || {});
  const gradingExam = buildGradingExam(exam, submission.assigned_code);
  const scoreBreakdown = calculateScore(answers, gradingExam);
  const totalScore = Number((scoreBreakdown?.totalScore || 0).toFixed(3));
  const totalQuestions = Array.isArray(gradingExam.questions) ? gradingExam.questions.length : 0;
  const answeredCount = countAnswered(answers);
  const submittedAt = new Date().toISOString();
  const createdAtMs = submission.created_at ? new Date(submission.created_at).getTime() : Date.now();
  const duration = Number.isFinite(createdAtMs) ? Math.max(0, Math.round((Date.now() - createdAtMs) / 1000)) : 0;

  const updatePayload: any = {
    answers,
    score: totalScore,
    total_score: totalScore,
    score_breakdown: sanitizeJson(scoreBreakdown),
    total_questions: totalQuestions,
    answered_count: answeredCount,
    status: "submitted",
    duration,
    submitted_at: submittedAt,
    last_active: submittedAt
  };

  if (input.essayImages !== undefined) updatePayload.essay_images = sanitizeJson(input.essayImages);
  if (input.tabSwitchCount !== undefined) updatePayload.tab_switch_count = input.tabSwitchCount;
  if (input.tabSwitchWarnings !== undefined) updatePayload.tab_switch_warnings = sanitizeJson(input.tabSwitchWarnings);
  if (input.focusStatus !== undefined) updatePayload.focus_status = input.focusStatus;
  if (input.timeLeft !== undefined) updatePayload.time_left = input.timeLeft;

  let updatedSubmission: any = null;
  const rpcSaveResult = await saveGradedSubmissionViaRpc(adminSupabaseClient, submissionId, updatePayload);
  if (rpcSaveResult?.apiResult) return rpcSaveResult.apiResult;
  if (rpcSaveResult?.submission) {
    usedSaveRpc = true;
    updatedSubmission = rpcSaveResult.submission;
  }

  if (!updatedSubmission) {
    const { data: fallbackUpdatedSubmission, error: updateError } = await adminSupabaseClient
      .from("submissions")
      .update(updatePayload)
      .eq("id", submissionId)
      .select(UPDATED_SUBMISSION_COLUMNS)
      .maybeSingle();

    if (updateError || !fallbackUpdatedSubmission) {
      return { status: 500, body: { error: updateError?.message || "Could not save graded submission." } };
    }

    updatedSubmission = fallbackUpdatedSubmission;

    if (room?.id && submission.status !== "submitted") {
      const currentSubmittedCount = Number(room.submitted_count || 0);
      await adminSupabaseClient
        .from("rooms")
        .update({ submitted_count: currentSubmittedCount + 1 })
        .eq("id", room.id);
    }
  }

  return {
    status: 200,
    body: {
      success: true,
      serverGraded: true,
      submission: mapSubmission(updatedSubmission),
      scoreBreakdown,
      totalScore,
      contextRpc: usedContextRpc,
      saveRpc: usedSaveRpc,
      serverMs: Date.now() - startedAt
    }
  };
};

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      route: "grade-submission",
      method: "POST required"
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const result = await gradeSubmissionServerSide(readRequestBody(req), req.headers.authorization);
    const serverMs = Number(result.body?.serverMs);
    if (Number.isFinite(serverMs)) {
      res.setHeader("Server-Timing", `grade;dur=${serverMs}`);
      res.setHeader("X-Server-Time-Ms", String(serverMs));
    }
    return res.status(result.status).json(result.body);
  } catch (err: any) {
    console.error("[Grade Submission API Error]", err);
    return res.status(500).json({
      error: err?.message || "Server-side grading failed.",
      serverGraded: false
    });
  }
}
