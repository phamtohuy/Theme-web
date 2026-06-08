-- ============================================================================
-- SUPABASE RLS FINAL - AFTER HARDENING PHASE 1 -> 10
-- ============================================================================
-- Huong dan:
-- 1. Copy toan bo file nay vao Supabase SQL Editor.
-- 2. Bam RUN mot lan.
--
-- File nay gom:
-- - Cleanup policy cu khong con phu hop.
-- - RLS policies hien tai cho users, rooms, exams, submissions, classes,
--   lessons, enrollment_requests, attendance, notifications.
-- - RPC doc de thi an toan.
-- - Trigger chan raw_password.
-- - Trigger chan tu nang quyen/sua thong bao sai pham vi.
--
-- Luu y van hanh:
-- - Chua siết public.exams SELECT vi luong hien tai van can client doc dap an
--   trong mot so truong hop cham diem/xem ket qua. Neu siết bang exams, can
--   chuyen cham diem/xem dap an sang server-side truoc.
-- - Phase 14 update: public.exams SELECT da duoc siet; hoc sinh doc de qua
--   get_exam_secure/API server-side sanitize, khong doc full exams truc tiep.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. ENABLE RLS
-- ============================================================================

ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.enrollment_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. CLEANUP POLICY CU
-- ============================================================================
-- Ham nay xoa tat ca policy cu tren cac bang duoc quan ly trong file final.
-- Sau khi chay xong, ham se duoc drop de khong de lai cong cu co quyen rong.

CREATE OR REPLACE FUNCTION public.drop_legacy_rls_policies()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  FOR r IN (
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'users',
        'submissions',
        'exams',
        'rooms',
        'classes',
        'lessons',
        'enrollment_requests',
        'attendance',
        'notifications'
      )
  ) LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END;
$$;

SELECT public.drop_legacy_rls_policies();
DROP FUNCTION IF EXISTS public.drop_legacy_rls_policies();

-- ============================================================================
-- 3. HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_is_staff(user_uid text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  IF user_uid IS NULL OR user_uid = '' THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = user_uid
      AND role IN ('admin', 'leader', 'deputy', 'teacher')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_is_staff(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_is_staff(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_view_full_exam(
  p_exam_id text,
  p_created_by text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  uid text := auth.uid()::text;
  caller_role text;
  caller_email text := lower(COALESCE(auth.jwt() ->> 'email', ''));
BEGIN
  IF uid IS NULL OR p_exam_id IS NULL OR p_exam_id = '' THEN
    RETURN false;
  END IF;

  SELECT role
  INTO caller_role
  FROM public.users
  WHERE id = uid;

  IF caller_email = 'phamtohuy@gmail.com' OR caller_role IN ('admin', 'leader', 'deputy') THEN
    RETURN true;
  END IF;

  IF p_created_by = uid THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.rooms r
    WHERE r.teacher_id = uid
      AND (
        r.exam_id = p_exam_id
        OR p_exam_id = ANY(COALESCE(r.exam_ids, ARRAY[]::text[]))
      )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.can_view_full_exam(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_view_full_exam(text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_view_user_row(
  p_target_id text,
  p_target_role text,
  p_target_created_by text,
  p_target_class_ids text[]
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  uid text := auth.uid()::text;
  viewer_role text;
  viewer_email text := lower(COALESCE(auth.jwt() ->> 'email', ''));
BEGIN
  IF uid IS NULL THEN
    RETURN false;
  END IF;

  IF p_target_id = uid THEN
    RETURN true;
  END IF;

  SELECT u.role
  INTO viewer_role
  FROM public.users u
  WHERE u.id = uid;

  IF viewer_email = 'phamtohuy@gmail.com' OR viewer_role IN ('admin', 'leader', 'deputy') THEN
    RETURN true;
  END IF;

  -- Giu luong thong bao/duyet tai khoan moi: user thuong co the tim thay staff.
  IF p_target_role IN ('admin', 'leader', 'deputy') THEN
    RETURN true;
  END IF;

  IF p_target_created_by = uid THEN
    RETURN true;
  END IF;

  IF viewer_role = 'teacher' AND p_target_role = 'student' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.classes c
      WHERE c.teacher_id = uid
        AND (
          COALESCE(p_target_class_ids, ARRAY[]::text[]) && ARRAY[c.id]::text[]
          OR COALESCE(c.students, ARRAY[]::text[]) @> ARRAY[p_target_id]::text[]
        )
    );
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.can_view_user_row(text, text, text, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_view_user_row(text, text, text, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_insert_notification_row(p_target_user_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  uid text := auth.uid()::text;
  caller_role text;
  target_role text;
  caller_email text := lower(COALESCE(auth.jwt() ->> 'email', ''));
BEGIN
  IF uid IS NULL OR p_target_user_id IS NULL OR p_target_user_id = '' THEN
    RETURN false;
  END IF;

  IF p_target_user_id = uid THEN
    RETURN true;
  END IF;

  SELECT role INTO caller_role
  FROM public.users
  WHERE id = uid;

  IF caller_email = 'phamtohuy@gmail.com' OR caller_role IN ('admin', 'leader', 'deputy', 'teacher') THEN
    RETURN true;
  END IF;

  SELECT role INTO target_role
  FROM public.users
  WHERE id = p_target_user_id;

  -- Hoc sinh/giao vien moi van duoc gui thong bao den staff.
  IF target_role IN ('admin', 'leader', 'deputy', 'teacher') THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.can_insert_notification_row(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_insert_notification_row(text) TO authenticated;

-- ============================================================================
-- 4. SAFE EXAM RPCS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.strip_question_sensitive_fields(question_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  sanitized_options jsonb := NULL;
BEGIN
  IF question_data IS NULL THEN
    RETURN NULL;
  END IF;

  IF jsonb_typeof(question_data->'options') = 'array' THEN
    SELECT COALESCE(
      jsonb_agg(o - 'isCorrect' - 'correct' - 'correctAnswer' - 'answer'),
      '[]'::jsonb
    )
    INTO sanitized_options
    FROM jsonb_array_elements(question_data->'options') AS o;
  END IF;

  RETURN
    (
      question_data
      - 'correctAnswer'
      - 'answer'
      - 'answers'
      - 'solution'
      - 'explanation'
    )
    ||
    CASE
      WHEN sanitized_options IS NOT NULL THEN jsonb_build_object('options', sanitized_options)
      ELSE '{}'::jsonb
    END;
END;
$$;

CREATE OR REPLACE FUNCTION public.strip_exam_sensitive_fields(exam_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  sanitized_questions jsonb := '[]'::jsonb;
  sanitized_variants jsonb := '[]'::jsonb;
BEGIN
  IF exam_data IS NULL THEN
    RETURN NULL;
  END IF;

  IF jsonb_typeof(exam_data->'questions') = 'array' THEN
    SELECT COALESCE(
      jsonb_agg(public.strip_question_sensitive_fields(q)),
      '[]'::jsonb
    )
    INTO sanitized_questions
    FROM jsonb_array_elements(exam_data->'questions') AS q;
  ELSE
    sanitized_questions := COALESCE(exam_data->'questions', '[]'::jsonb);
  END IF;

  IF jsonb_typeof(exam_data->'pdf_variants') = 'array' THEN
    SELECT COALESCE(
      jsonb_agg(
        (
          v
          - 'answers'
          - 'correctAnswer'
          - 'answer'
          - 'solution'
          - 'solutionDriveFileId'
          - 'solutionDriveUrl'
          - 'solutionPdfUrl'
        )
        ||
        CASE
          WHEN jsonb_typeof(v->'questions') = 'array' THEN
            jsonb_build_object(
              'questions',
              (
                SELECT COALESCE(
                  jsonb_agg(public.strip_question_sensitive_fields(q)),
                  '[]'::jsonb
                )
                FROM jsonb_array_elements(v->'questions') AS q
              )
            )
          ELSE '{}'::jsonb
        END
      ),
      '[]'::jsonb
    )
    INTO sanitized_variants
    FROM jsonb_array_elements(exam_data->'pdf_variants') AS v;
  ELSE
    sanitized_variants := COALESCE(exam_data->'pdf_variants', '[]'::jsonb);
  END IF;

  RETURN
    (
      exam_data
      - 'answers'
      - 'solution_drive_file_id'
      - 'solution_drive_url'
    )
    || jsonb_build_object(
      'answers', '{}'::jsonb,
      'questions', sanitized_questions,
      'pdf_variants', sanitized_variants,
      'solution_drive_file_id', NULL,
      'solution_drive_url', NULL
    );
END;
$$;

REVOKE ALL ON FUNCTION public.strip_question_sensitive_fields(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.strip_question_sensitive_fields(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_exam_secure(
  p_exam_id text,
  p_room_id text DEFAULT NULL,
  p_submission_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid text := auth.uid()::text;
  exam_json jsonb;
  can_view_sensitive boolean := false;
  can_view_sanitized boolean := false;
BEGIN
  SELECT to_jsonb(e)
  INTO exam_json
  FROM public.exams e
  WHERE e.id = p_exam_id;

  IF exam_json IS NULL OR uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT public.can_view_full_exam(p_exam_id, exam_json ->> 'created_by')
  INTO can_view_sensitive;

  IF NOT can_view_sensitive AND p_submission_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.submissions s
      LEFT JOIN public.rooms r ON r.id = s.room_id
      WHERE s.id = p_submission_id
        AND (
          s.student_id = uid
          OR s.student_info ->> 'id' = uid
          OR s.student_info ->> 'studentId' = uid
        )
        AND s.status = 'submitted'
        AND (
          s.exam_id = p_exam_id
          OR r.exam_id = p_exam_id
          OR p_exam_id = ANY(COALESCE(r.exam_ids, ARRAY[]::text[]))
        )
        AND (
          r.show_result_after_submit IS TRUE
          OR lower(COALESCE(r.settings ->> 'showCorrectAnswers', 'false')) IN ('true', '1', 'yes')
        )
    )
    INTO can_view_sensitive;
  END IF;

  IF can_view_sensitive THEN
    RETURN exam_json;
  END IF;

  IF p_room_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.rooms r
      WHERE r.id = p_room_id
        AND (
          r.exam_id = p_exam_id
          OR p_exam_id = ANY(COALESCE(r.exam_ids, ARRAY[]::text[]))
        )
    )
    INTO can_view_sanitized;
  END IF;

  IF NOT can_view_sanitized AND p_submission_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.submissions s
      LEFT JOIN public.rooms r ON r.id = s.room_id
      WHERE s.id = p_submission_id
        AND (
          s.student_id = uid
          OR s.student_info ->> 'id' = uid
          OR s.student_info ->> 'studentId' = uid
        )
        AND (
          s.exam_id = p_exam_id
          OR r.exam_id = p_exam_id
          OR p_exam_id = ANY(COALESCE(r.exam_ids, ARRAY[]::text[]))
        )
    )
    INTO can_view_sanitized;
  END IF;

  IF NOT can_view_sanitized THEN
    RETURN NULL;
  END IF;

  RETURN public.strip_exam_sensitive_fields(exam_json);
END;
$$;

REVOKE ALL ON FUNCTION public.strip_exam_sensitive_fields(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_exam_secure(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.strip_exam_sensitive_fields(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_exam_secure(text, text, text) TO authenticated;

-- ============================================================================
-- 4B. SERVER-SIDE GRADING FAST PATH RPCS
-- ============================================================================
-- These functions are intentionally granted only to service_role. The browser
-- must never call them directly because they can return full exam answers to the
-- trusted Vercel API for grading.

CREATE OR REPLACE FUNCTION public.get_submission_grading_context(
  p_submission_id text,
  p_caller_id text,
  p_caller_email text DEFAULT NULL,
  p_requested_exam_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  submission_row public.submissions%ROWTYPE;
  room_row public.rooms%ROWTYPE;
  exam_row public.exams%ROWTYPE;
  caller_role text := '';
  profile_email text := '';
  caller_email text := lower(COALESCE(p_caller_email, ''));
  normalized_requested_exam_id text := NULLIF(trim(COALESCE(p_requested_exam_id, '')), '');
  room_exam_ids text[] := ARRAY[]::text[];
  target_exam_id text;
  is_owner boolean := false;
  is_main_admin boolean := false;
  is_staff boolean := false;
  can_manage_all boolean := false;
  can_manage_room boolean := false;
BEGIN
  SELECT *
  INTO submission_row
  FROM public.submissions
  WHERE id = p_submission_id;

  IF submission_row.id IS NULL THEN
    RETURN jsonb_build_object('status', 404, 'error', 'Submission not found.');
  END IF;

  is_owner :=
    submission_row.student_id = p_caller_id
    OR submission_row.student_info ->> 'id' = p_caller_id
    OR submission_row.student_info ->> 'studentId' = p_caller_id;

  IF normalized_requested_exam_id IS NOT NULL
     AND submission_row.exam_id IS NOT NULL
     AND normalized_requested_exam_id <> submission_row.exam_id THEN
    RETURN jsonb_build_object('status', 400, 'error', 'Submitted exam does not match the current exam.');
  END IF;

  IF submission_row.room_id IS NOT NULL THEN
    SELECT *
    INTO room_row
    FROM public.rooms
    WHERE id = submission_row.room_id;
  END IF;

  IF NOT is_owner THEN
    SELECT COALESCE(role, ''), COALESCE(email, '')
    INTO caller_role, profile_email
    FROM public.users
    WHERE id = p_caller_id;

    caller_email := lower(COALESCE(NULLIF(caller_email, ''), profile_email, ''));
    is_main_admin := caller_email = 'phamtohuy@gmail.com';
    is_staff := is_main_admin OR caller_role IN ('admin', 'leader', 'deputy', 'teacher');
    can_manage_all := is_main_admin OR caller_role IN ('admin', 'leader', 'deputy');
    can_manage_room := can_manage_all OR (is_staff AND room_row.teacher_id = p_caller_id);

    IF NOT can_manage_room THEN
      RETURN jsonb_build_object('status', 403, 'error', 'You do not have permission to grade this submission.');
    END IF;
  END IF;

  room_exam_ids := COALESCE(room_row.exam_ids, ARRAY[]::text[]);
  target_exam_id := COALESCE(submission_row.exam_id, normalized_requested_exam_id, room_row.exam_id, room_exam_ids[1]);

  IF target_exam_id IS NULL THEN
    RETURN jsonb_build_object('status', 400, 'error', 'Submission is not linked to an exam.');
  END IF;

  IF room_row.id IS NOT NULL
     AND (room_row.exam_id IS NOT NULL OR cardinality(room_exam_ids) > 0)
     AND COALESCE(room_row.exam_id, '') <> target_exam_id
     AND NOT target_exam_id = ANY(room_exam_ids) THEN
    RETURN jsonb_build_object('status', 400, 'error', 'Submission exam does not match the room exam.');
  END IF;

  SELECT *
  INTO exam_row
  FROM public.exams
  WHERE id = target_exam_id;

  IF exam_row.id IS NULL THEN
    RETURN jsonb_build_object('status', 404, 'error', 'Exam not found for grading.');
  END IF;

  RETURN jsonb_build_object(
    'status', 200,
    'submission', to_jsonb(submission_row),
    'room', CASE WHEN room_row.id IS NULL THEN NULL ELSE to_jsonb(room_row) END,
    'exam', to_jsonb(exam_row)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_graded_submission(
  p_submission_id text,
  p_update_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  old_status text;
  updated_submission public.submissions%ROWTYPE;
BEGIN
  SELECT status
  INTO old_status
  FROM public.submissions
  WHERE id = p_submission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 404, 'error', 'Submission not found.');
  END IF;

  UPDATE public.submissions
  SET
    answers = CASE WHEN p_update_payload ? 'answers' THEN p_update_payload -> 'answers' ELSE answers END,
    score = CASE WHEN p_update_payload ? 'score' THEN NULLIF(p_update_payload ->> 'score', '')::numeric ELSE score END,
    total_score = CASE WHEN p_update_payload ? 'total_score' THEN NULLIF(p_update_payload ->> 'total_score', '')::numeric ELSE total_score END,
    score_breakdown = CASE WHEN p_update_payload ? 'score_breakdown' THEN p_update_payload -> 'score_breakdown' ELSE score_breakdown END,
    total_questions = CASE WHEN p_update_payload ? 'total_questions' THEN NULLIF(p_update_payload ->> 'total_questions', '')::integer ELSE total_questions END,
    answered_count = CASE WHEN p_update_payload ? 'answered_count' THEN NULLIF(p_update_payload ->> 'answered_count', '')::integer ELSE answered_count END,
    status = CASE WHEN p_update_payload ? 'status' THEN p_update_payload ->> 'status' ELSE status END,
    duration = CASE WHEN p_update_payload ? 'duration' THEN NULLIF(p_update_payload ->> 'duration', '')::integer ELSE duration END,
    submitted_at = CASE WHEN p_update_payload ? 'submitted_at' THEN NULLIF(p_update_payload ->> 'submitted_at', '')::timestamptz ELSE submitted_at END,
    last_active = CASE WHEN p_update_payload ? 'last_active' THEN NULLIF(p_update_payload ->> 'last_active', '')::timestamptz ELSE last_active END,
    essay_images = CASE
      WHEN p_update_payload ? 'essay_images' AND jsonb_typeof(p_update_payload -> 'essay_images') = 'array'
        THEN ARRAY(SELECT jsonb_array_elements_text(p_update_payload -> 'essay_images'))
      WHEN p_update_payload ? 'essay_images'
        THEN NULL
      ELSE essay_images
    END,
    tab_switch_count = CASE WHEN p_update_payload ? 'tab_switch_count' THEN NULLIF(p_update_payload ->> 'tab_switch_count', '')::integer ELSE tab_switch_count END,
    tab_switch_warnings = CASE WHEN p_update_payload ? 'tab_switch_warnings' THEN p_update_payload -> 'tab_switch_warnings' ELSE tab_switch_warnings END,
    focus_status = CASE WHEN p_update_payload ? 'focus_status' THEN p_update_payload ->> 'focus_status' ELSE focus_status END,
    time_left = CASE WHEN p_update_payload ? 'time_left' THEN NULLIF(p_update_payload ->> 'time_left', '')::integer ELSE time_left END
  WHERE id = p_submission_id
  RETURNING *
  INTO updated_submission;

  IF COALESCE(old_status, '') <> 'submitted'
     AND updated_submission.status = 'submitted'
     AND updated_submission.room_id IS NOT NULL THEN
    UPDATE public.rooms
    SET submitted_count = COALESCE(submitted_count, 0) + 1
    WHERE id = updated_submission.room_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 200,
    'submission', to_jsonb(updated_submission)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_submission_grading_context(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_graded_submission(text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_submission_grading_context(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_graded_submission(text, jsonb) TO service_role;

-- ============================================================================
-- 5. USER / PASSWORD / NOTIFICATION GUARD TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.clear_user_raw_password()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.raw_password := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_clear_user_raw_password_insert ON public.users;
CREATE TRIGGER tr_clear_user_raw_password_insert
BEFORE INSERT ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.clear_user_raw_password();

DROP TRIGGER IF EXISTS tr_clear_user_raw_password_update ON public.users;
CREATE TRIGGER tr_clear_user_raw_password_update
BEFORE UPDATE OF raw_password ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.clear_user_raw_password();

CREATE OR REPLACE FUNCTION public.check_user_insert_privileges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_staff_creator boolean := false;
BEGIN
  IF (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com') THEN
    NEW.is_approved := true;
    NEW.is_rejected := false;
    RETURN NEW;
  END IF;

  IF (NEW.role IS NULL OR NEW.role NOT IN ('student', 'teacher')) THEN
    NEW.role := 'student';
  END IF;

  IF (auth.uid() IS NOT NULL) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.users
      WHERE id = auth.uid()::text
        AND role IN ('admin', 'teacher', 'leader', 'deputy')
    )
    INTO is_staff_creator;
  END IF;

  IF (is_staff_creator = false AND NEW.created_by IS NOT NULL) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.users
      WHERE id = NEW.created_by
        AND role IN ('admin', 'teacher', 'leader', 'deputy')
    )
    INTO is_staff_creator;
  END IF;

  NEW.is_approved := false;
  NEW.is_rejected := false;

  IF (auth.uid() IS NOT NULL AND auth.uid()::text <> NEW.id) THEN
    IF NOT is_staff_creator THEN
      RAISE EXCEPTION 'Ban chi co the tao tai khoan cho chinh ban than minh.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_check_user_insert_privileges ON public.users;
CREATE TRIGGER tr_check_user_insert_privileges
BEFORE INSERT ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.check_user_insert_privileges();

CREATE OR REPLACE FUNCTION public.check_user_update_privileges()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com') THEN
    RETURN NEW;
  END IF;

  IF (NEW.role IS DISTINCT FROM OLD.role) THEN
    RAISE EXCEPTION 'Ban khong co quyen thay doi role.';
  END IF;

  IF (NEW.is_approved IS DISTINCT FROM OLD.is_approved AND NEW.is_approved = true) THEN
    IF NOT public.check_is_staff(auth.uid()::text) THEN
      RAISE EXCEPTION 'Ban khong co quyen phe duyet tai khoan.';
    END IF;
  END IF;

  IF (NEW.is_rejected IS DISTINCT FROM OLD.is_rejected AND NEW.is_rejected = false AND OLD.is_rejected = true) THEN
    IF NOT public.check_is_staff(auth.uid()::text) THEN
      RAISE EXCEPTION 'Ban khong co quyen xoa trang thai tu choi.';
    END IF;
  END IF;

  IF (auth.uid() IS NOT NULL AND auth.uid()::text <> OLD.id) THEN
    IF NOT public.check_is_staff(auth.uid()::text) THEN
      RAISE EXCEPTION 'Ban khong duoc sua thong tin cua nguoi khac.';
    END IF;

    IF (
      NEW.name IS DISTINCT FROM OLD.name OR
      NEW.email IS DISTINCT FROM OLD.email OR
      NEW.avatar IS DISTINCT FROM OLD.avatar OR
      NEW.username IS DISTINCT FROM OLD.username OR
      NEW.raw_password IS DISTINCT FROM OLD.raw_password OR
      NEW.created_by IS DISTINCT FROM OLD.created_by OR
      NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
      RAISE EXCEPTION 'Ban chi duoc dieu chinh class_ids/duyet tai khoan trong pham vi cho phep.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_check_user_update_privileges ON public.users;
CREATE TRIGGER tr_check_user_update_privileges
BEFORE UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.check_user_update_privileges();

CREATE OR REPLACE FUNCTION public.guard_notification_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid text := auth.uid()::text;
  caller_email text := lower(COALESCE(auth.jwt() ->> 'email', ''));
BEGIN
  IF caller_email = 'phamtohuy@gmail.com' OR public.check_is_staff(uid) THEN
    RETURN NEW;
  END IF;

  IF uid IS NULL OR OLD.user_id IS DISTINCT FROM uid THEN
    RAISE EXCEPTION 'Ban khong co quyen sua thong bao nay.';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
    OR NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.message IS DISTINCT FROM OLD.message
    OR NEW.type IS DISTINCT FROM OLD.type
    OR NEW.link IS DISTINCT FROM OLD.link
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Ban chi duoc danh dau da doc/chua doc thong bao cua minh.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_guard_notification_update ON public.notifications;
CREATE TRIGGER tr_guard_notification_update
BEFORE UPDATE ON public.notifications
FOR EACH ROW
EXECUTE FUNCTION public.guard_notification_update();

UPDATE public.users
SET raw_password = NULL
WHERE raw_password IS NOT NULL;

-- ============================================================================
-- 6. ADMIN MAIN POLICIES
-- ============================================================================

CREATE POLICY "Admin ALL users" ON public.users
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL submissions" ON public.submissions
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL exams" ON public.exams
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL rooms" ON public.rooms
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL classes" ON public.classes
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL lessons" ON public.lessons
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL enrollment_requests" ON public.enrollment_requests
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL attendance" ON public.attendance
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

CREATE POLICY "Admin ALL notifications" ON public.notifications
FOR ALL
USING (auth.jwt() ->> 'email' = 'phamtohuy@gmail.com');

-- ============================================================================
-- 7. RLS POLICIES
-- ============================================================================

-- USERS
CREATE POLICY "Users can view scoped profiles"
ON public.users FOR SELECT
TO authenticated
USING (
  public.can_view_user_row(id, role, created_by, class_ids)
);

CREATE POLICY "Users can update own profile"
ON public.users FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can insert own profile"
ON public.users FOR INSERT
TO authenticated, anon
WITH CHECK (true);

CREATE POLICY "Staff can delete users profile"
ON public.users FOR DELETE
TO authenticated
USING (
  public.check_is_staff(auth.uid()::text)
);

-- ROOMS
CREATE POLICY "Anyone can view rooms"
ON public.rooms FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Teachers can manage their own rooms"
ON public.rooms FOR ALL
TO authenticated
USING (teacher_id = auth.uid()::text)
WITH CHECK (teacher_id = auth.uid()::text);

-- EXAMS
CREATE POLICY "Staff can view full exams"
ON public.exams FOR SELECT
TO authenticated
USING (
  public.can_view_full_exam(id, created_by)
);

CREATE POLICY "Teachers can manage their own exams"
ON public.exams FOR ALL
TO authenticated
USING (created_by = auth.uid()::text)
WITH CHECK (created_by = auth.uid()::text);

-- SUBMISSIONS
CREATE POLICY "Students can view their own submissions"
ON public.submissions FOR SELECT
TO authenticated, anon
USING (
  student_id = auth.uid()::text
  OR student_info ->> 'id' = auth.uid()::text
  OR student_info ->> 'studentId' = auth.uid()::text
);

CREATE POLICY "Students can insert their own submissions"
ON public.submissions FOR INSERT
TO authenticated, anon
WITH CHECK (
  student_id = auth.uid()::text
  OR student_info ->> 'id' = auth.uid()::text
  OR student_info ->> 'studentId' = auth.uid()::text
);

CREATE POLICY "Students can update their own submissions"
ON public.submissions FOR UPDATE
TO authenticated, anon
USING (
  student_id = auth.uid()::text
  OR student_info ->> 'id' = auth.uid()::text
  OR student_info ->> 'studentId' = auth.uid()::text
)
WITH CHECK (
  student_id = auth.uid()::text
  OR student_info ->> 'id' = auth.uid()::text
  OR student_info ->> 'studentId' = auth.uid()::text
);

CREATE POLICY "Teachers can view submissions of their rooms"
ON public.submissions FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.rooms
    WHERE rooms.id = submissions.room_id
      AND rooms.teacher_id = auth.uid()::text
  )
);

CREATE POLICY "Teachers can manage submissions of their rooms"
ON public.submissions FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.rooms
    WHERE rooms.id = submissions.room_id
      AND rooms.teacher_id = auth.uid()::text
  )
);

-- CLASSES
CREATE POLICY "Anyone can view classes"
ON public.classes FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Teachers can manage their own classes"
ON public.classes FOR ALL
TO authenticated
USING (teacher_id = auth.uid()::text)
WITH CHECK (teacher_id = auth.uid()::text);

-- LESSONS
CREATE POLICY "Anyone can view lessons"
ON public.lessons FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Teachers can manage their own lessons"
ON public.lessons FOR ALL
TO authenticated
USING (teacher_id = auth.uid()::text)
WITH CHECK (teacher_id = auth.uid()::text);

-- ENROLLMENT REQUESTS
CREATE POLICY "Authenticated users can view enrollment_requests"
ON public.enrollment_requests FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Students can insert enrollment_requests"
ON public.enrollment_requests FOR INSERT
TO authenticated
WITH CHECK (auth.uid()::text = student_id);

CREATE POLICY "Teachers can update enrollment_requests"
ON public.enrollment_requests FOR UPDATE
TO authenticated
USING (auth.uid()::text = teacher_id)
WITH CHECK (auth.uid()::text = teacher_id);

CREATE POLICY "Teachers can delete enrollment_requests"
ON public.enrollment_requests FOR DELETE
TO authenticated
USING (auth.uid()::text = teacher_id);

-- ATTENDANCE
CREATE POLICY "Authenticated users can view attendance"
ON public.attendance FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Teachers can manage attendance"
ON public.attendance FOR ALL
TO authenticated
USING (auth.uid()::text = teacher_id)
WITH CHECK (auth.uid()::text = teacher_id);

-- NOTIFICATIONS
CREATE POLICY "Users can view own notifications"
ON public.notifications FOR SELECT
TO authenticated
USING (auth.uid()::text = user_id);

CREATE POLICY "Authenticated can insert scoped notifications"
ON public.notifications FOR INSERT
TO authenticated
WITH CHECK (
  public.can_insert_notification_row(user_id)
);

CREATE POLICY "Users can update own notifications"
ON public.notifications FOR UPDATE
TO authenticated
USING (auth.uid()::text = user_id)
WITH CHECK (auth.uid()::text = user_id);

CREATE POLICY "Users can delete own notifications"
ON public.notifications FOR DELETE
TO authenticated
USING (auth.uid()::text = user_id);

-- ============================================================================
-- 8. UTILITY RPC: DELETE STUDENT ACCOUNT
-- ============================================================================

CREATE OR REPLACE FUNCTION public.delete_student_account(student_uid text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.check_is_staff(auth.uid()::text)
    AND (auth.jwt() ->> 'email' != 'phamtohuy@gmail.com') THEN
    RAISE EXCEPTION 'Ban khong co quyen xoa tai khoan nay.';
  END IF;

  DELETE FROM public.submissions WHERE student_id = student_uid;
  DELETE FROM public.attendance WHERE student_id = student_uid;
  DELETE FROM public.enrollment_requests WHERE student_id = student_uid;
  DELETE FROM public.notifications WHERE user_id = student_uid;

  UPDATE public.classes
  SET students = array_remove(students, student_uid)
  WHERE student_uid = ANY(students);

  DELETE FROM public.users WHERE id = student_uid;

  DELETE FROM auth.refresh_tokens
  WHERE session_id IN (
    SELECT id
    FROM auth.sessions
    WHERE user_id = student_uid::uuid
  );
  DELETE FROM auth.sessions WHERE user_id = student_uid::uuid;
  DELETE FROM auth.mfa_factors WHERE user_id = student_uid::uuid;
  DELETE FROM auth.identities WHERE user_id = student_uid::uuid;
  DELETE FROM auth.users WHERE id = student_uid::uuid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_student_account(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_student_account(text) TO authenticated;

COMMIT;
