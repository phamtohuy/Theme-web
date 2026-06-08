import React, { useState, useEffect } from 'react';
import SchoolLogo from './components/Logo';
import TeacherDashboard from './components/TeacherDashboard';
import StudentPortal from './components/StudentPortal';
import ExamRoom from './components/ExamRoom';
import ToastContainer, { showToast } from './components/Toast';
import OfflineIndicator from './components/OfflineIndicator';

// Seed Initial Mock Databases (Persistent globally via localStorage)
const BOOTSTRAP_CLASSES = [
  { id: '12a1', name: '12A1 — Chuyên Toán Lý' },
  { id: '11b2', name: '11B2 — Chuyên Vật Lý' },
  { id: '10c3', name: '10C3 — Chuyên Hoá Học' }
];

const BOOTSTRAP_STUDENTS = [
  { id: 'std-1', name: 'Nguyễn Minh Anh', username: 'student', classId: '12a1', sbd: 'SBD20261188' },
  { id: 'std-2', name: 'Lê Hoàng Dương', username: 'duong_le', classId: '12a1', sbd: 'SBD20261201' },
  { id: 'std-3', name: 'Trần Thanh Vân', username: 'van_tran', classId: '11b2', sbd: 'SBD20261309' }
];

const BOOTSTRAP_LESSONS = [
  { id: 'les-1', title: 'Khái niệm về Nguyên hàm và Vi phân đặc trưng', url: '#', date: '04/06/2026', driveFileId: '1hZIsyOndX-p4BClzOfsH647y6u', isVisible: true },
  { id: 'les-2', title: 'Ôn tập Giải tích 12: Đạo hàm hàm số mũ và lôgarit', url: '#', date: '02/06/2026', driveFileId: '1fY0B1-y6yY5_R0iZmd3', isVisible: true }
];

const BOOTSTRAP_EXAMS = [
  {
    id: 'exam-1',
    title: 'Khảo sát chất lượng Toán học THPT Quốc gia',
    description: 'Hệ thống khảo sát gồm trắc nghiệm một lựa chọn, trắc nghiệm Đúng/Sai đa mục tiêu và điền khuyết số học.',
    timeLimit: 15, // minutes
    questions: [
      {
        id: 'q-1',
        number: 1,
        text: 'Tìm tập xác định D của hàm số y = log3(x - 4).',
        type: 'multiple_choice',
        options: ['D = [4; +∞)', 'D = (4; +∞)', 'D = R \\ {4}', 'D = R'],
        correctAnswer: 'B',
        explanation: 'Điều kiện xác định của hàm lôgarit log_a(f(x)) là f(x) > 0. Suy ra x - 4 > 0 <=> x > 4. Do đó tập xác định là D = (4; +∞).'
      },
      {
        id: 'q-2',
        number: 2,
        text: 'Cho tích phân từ 0 đến 2 của f(x) dx = 4, tính tích phân từ 0 đến 2 của [3f(x) - 1] dx.',
        type: 'multiple_choice',
        options: ['11', '10', '12', '14'],
        correctAnswer: 'B',
        explanation: 'Ta có tích phân của [3f(x) - 1] dx từ 0 đến 2 = 3 * (tích phân từ 0 đến 2 của f(x) dx) - (tích phân từ 0 đến 2 của 1 dx) = 3 * 4 - (2 - 0) = 12 - 2 = 10.'
      },
      {
        id: 'q-3',
        number: 3,
        text: 'Xét hàm số f(x) = x³ - 3x² + 2. Hãy xác định tính đúng (Đ) hoặc sai (S) của các nhận định dưới đây:',
        type: 'true_false',
        correctAnswer: { a: true, b: true, c: true, d: false },
        explanation: 'Hàm số f(x) có đạo hàm f\'(x) = 3x² - 6x. Ta có f\'(x) = 0 <=> x = 0 hoặc x = 2. Hàm số đạt cực đại tại x = 0 với giá trị cực đại y_cđ = 2; đạt cực tiểu tại x = 2 với y_ct = -2. Hàm số nghịch biến trên khoảng (0; 2).'
      },
      {
        id: 'q-4',
        number: 4,
        text: 'Tìm nghiệm thực lớn nhất của phương trình bậc hai x² - 6x + 8 = 0.',
        type: 'short_answer',
        correctAnswer: '4',
        explanation: 'Phương trình x² - 6x + 8 = 0 <=> (x-2)(x-4) = 0. Phương trình có hai nghiệm x = 2 và x = 4. Nghiệm thực lớn nhất là 4.'
      }
    ]
  }
];

const BOOTSTRAP_SUBMISSIONS = [
  {
    id: 'sub-sample-1',
    studentId: 'std-2',
    studentName: 'Lê Hoàng Dương',
    sbd: 'SBD20261201',
    studentClass: '12A1 — Chuyên Toán Lý',
    roomCode: 'MATH12',
    examId: 'exam-1',
    score: 7.5,
    duration: 540,
    tabSwitchCount: 0,
    answers: { '1': 'B', '2': 'B', '3': { a: true, b: true, c: true, d: true }, '4': '4' },
    submittedAt: '2026-06-06T15:20:00Z'
  }
];

export default function App() {
  // Authentication & View Driver States
  const [userRole, setUserRole] = useState<'guest' | 'student' | 'teacher'>('guest');
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [activeView, setActiveView] = useState<'portal' | 'exam_room'>('portal');

  // Active exam session state
  const [activeRoomCode, setActiveRoomCode] = useState('');
  const [activeExam, setActiveExam] = useState<any | null>(null);

  // Core databases sync state
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [lessons, setLessons] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);

  // Form logins states
  const [roleSelect, setRoleSelect] = useState<'student' | 'teacher'>('student');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Initial Seed
  useEffect(() => {
    const localClasses = localStorage.getItem('curie_classes');
    const localStudents = localStorage.getItem('curie_students');
    const localLessons = localStorage.getItem('curie_lessons');
    const localExams = localStorage.getItem('curie_exams');
    const localSubmissions = localStorage.getItem('curie_submissions');

    if (localClasses) setClasses(JSON.parse(localClasses));
    else {
      localStorage.setItem('curie_classes', JSON.stringify(BOOTSTRAP_CLASSES));
      setClasses(BOOTSTRAP_CLASSES);
    }

    if (localStudents) setStudents(JSON.parse(localStudents));
    else {
      localStorage.setItem('curie_students', JSON.stringify(BOOTSTRAP_STUDENTS));
      setStudents(BOOTSTRAP_STUDENTS);
    }

    if (localLessons) setLessons(JSON.parse(localLessons));
    else {
      localStorage.setItem('curie_lessons', JSON.stringify(BOOTSTRAP_LESSONS));
      setLessons(BOOTSTRAP_LESSONS);
    }

    if (localExams) setExams(JSON.parse(localExams));
    else {
      localStorage.setItem('curie_exams', JSON.stringify(BOOTSTRAP_EXAMS));
      setExams(BOOTSTRAP_EXAMS);
    }

    if (localSubmissions) setSubmissions(JSON.parse(localSubmissions));
    else {
      localStorage.setItem('curie_submissions', JSON.stringify(BOOTSTRAP_SUBMISSIONS));
      setSubmissions(BOOTSTRAP_SUBMISSIONS);
    }
  }, []);

  // Save states helper
  const updateLocalStorage = (key: string, data: any) => {
    localStorage.setItem(key, JSON.stringify(data));
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = loginUsername.trim().toLowerCase();

    if (roleSelect === 'teacher') {
      if (cleanUser === 'teacher' && loginPassword === '123') {
        setUserRole('teacher');
        setCurrentUser({ id: 'teacher-main', name: 'ThS. Nguyễn Anh Khang', role: 'teacher' });
        showToast('Chào mừng thầy cô Nguyễn Anh Khang đăng nhập thành công!', 'success');
      } else {
        showToast('Tên đăng nhập hoặc mật khẩu giáo viên không đúng.', 'error');
      }
    } else {
      const matchStd = students.find(s => s.username === cleanUser);
      if (matchStd && loginPassword === '123') {
        setUserRole('student');
        setCurrentUser(matchStd);
        showToast(`Chào mừng học sinh ${matchStd.name} vào hệ thống khảo thí!`, 'success');
      } else {
        showToast('Tài khoản học sinh không đúng hoặc mật khẩu sai. Thử: student / sbd học sinh', 'error');
      }
    }

    setLoginUsername('');
    setLoginPassword('');
  };

  const handleLogout = () => {
    setUserRole('guest');
    setCurrentUser(null);
    setActiveView('portal');
    setActiveExam(null);
    setActiveRoomCode('');
    showToast('Đã đăng xuất tài khoản.', 'info');
  };

  // TEACHER MUTATIONS
  const handleTeacherCreateStudent = (studentData: { name: string; username: string; classId: string }) => {
    const sbdToken = 'SBD' + Math.floor(20260000 + Math.random() * 10000);
    const newStudent = {
      id: 'student_' + Date.now(),
      name: studentData.name,
      username: studentData.username,
      classId: studentData.classId,
      sbd: sbdToken
    };
    
    const updated = [...students, newStudent];
    setStudents(updated);
    updateLocalStorage('curie_students', updated);
    showToast(`Đã tạo thành công học sinh ${studentData.name} với SBD: ${sbdToken}`, 'success');
  };

  const handleTeacherResetPassword = (studentId: string) => {
    const student = students.find(s => s.id === studentId);
    if (student) {
      showToast(`Đã khôi phục mật khẩu học sinh ${student.name} về mặc định (123)`, 'success');
    }
  };

  const handleCreateLesson = (title: string, driveFileId: string) => {
    const newLesson = {
      id: 'les_' + Date.now(),
      title,
      driveFileId,
      date: new Date().toLocaleDateString('vi-VN'),
      isVisible: true
    };
    const updated = [newLesson, ...lessons];
    setLessons(updated);
    updateLocalStorage('curie_lessons', updated);
    showToast('Đã đăng bài giảng lý thuyết thành công lên Google Drive', 'success');
  };

  const handleToggleLessonVisibility = (lessonId: string) => {
    const updated = lessons.map(l => {
      if (l.id === lessonId) return { ...l, isVisible: !l.isVisible };
      return l;
    });
    setLessons(updated);
    updateLocalStorage('curie_lessons', updated);
    showToast('Đã cập nhật trạng thái hiển thị của bài giảng', 'success');
  };

  const handleDeleteLesson = (lessonId: string) => {
    const updated = lessons.filter(l => l.id !== lessonId);
    setLessons(updated);
    updateLocalStorage('curie_lessons', updated);
    showToast('Đã xoá tài liệu khỏi khóa đào tạo', 'info');
  };

  const handleCreateRoom = (roomData: { name: string; code: string; examId: string; classId: string; timeLimit: number }) => {
    // Modify active exams to spawn codes dynamically
    const updatedExams = exams.map(ex => {
      if (ex.id === roomData.examId) {
        return { ...ex, timeLimit: roomData.timeLimit };
      }
      return ex;
    });
    setExams(updatedExams);
    updateLocalStorage('curie_exams', updatedExams);
    showToast(`Đã kích hoạt phòng thi ${roomData.name} với Code: ${roomData.code}`, 'success');
  };

  // STUDENT RUNS ROOM
  const handleStudentJoinRoom = (roomCode: string) => {
    // If room is math12 or custom code, load exam-1 by default
    const matchedExam = exams[0]; // defaults to Math quality check
    if (roomCode.trim()) {
      setActiveRoomCode(roomCode);
      setActiveExam(matchedExam);
      setActiveView('exam_room');
      showToast('Xác thực phòng thi thành công! Bắt đầu tính giờ làm bài.', 'success');
    }
  };

  const handleResultSubmission = (results: {
    score: number;
    totalQuestions: number;
    answeredCount: number;
    answers: Record<number, any>;
    tabSwitchCount: number;
    duration: number;
  }) => {
    // Construct single entry submission
    const studentClassLabel = BOOTSTRAP_CLASSES.find(c => c.id === currentUser?.classId)?.name || 'Khối THPT';
    const newSub = {
      id: 'sub_' + Date.now(),
      studentId: currentUser?.id,
      studentName: currentUser?.name,
      sbd: currentUser?.sbd || 'SBD20261188',
      studentClass: studentClassLabel,
      roomCode: activeRoomCode,
      examId: activeExam?.id,
      score: results.score,
      duration: results.duration,
      tabSwitchCount: results.tabSwitchCount,
      answers: results.answers,
      submittedAt: new Date().toISOString()
    };

    const updated = [newSub, ...submissions];
    setSubmissions(updated);
    updateLocalStorage('curie_submissions', updated);
  };

  // Render Login area if no user role yet
  if (userRole === 'guest') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-950 via-emerald-900 to-slate-950 flex flex-col justify-center py-12 px-6 items-center font-sans select-none relative overflow-hidden text-slate-800">
        {/* Glow vector ornaments */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-md w-full bg-white/95 rounded-3xl p-8 shadow-2xl border border-white/20 transform transition backdrop-blur-md relative z-10">
          <div className="flex flex-col items-center mb-8">
            <SchoolLogo />
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight leading-none text-center mt-4">Hệ thống Khảo thí Trực tuyến</h2>
            <p className="text-slate-400 text-xs mt-1.5 font-medium">Bảo vệ tính toàn vẹn và liêm khiết học thuật</p>
          </div>

          {/* Form select interface roles */}
          <div className="flex bg-slate-100 rounded-xl p-1 mb-6 border border-slate-200 font-bold text-xs">
            <button
              onClick={() => setRoleSelect('student')}
              className={`flex-1 py-2.5 text-center rounded-lg transition ${
                roleSelect === 'student'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Học Sinh
            </button>
            <button
              onClick={() => setRoleSelect('teacher')}
              className={`flex-1 py-2.5 text-center rounded-lg transition ${
                roleSelect === 'teacher'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Giáo Viên
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-1">
                Tên đăng nhập
              </label>
              <input
                type="text"
                required
                placeholder={roleSelect === 'student' ? 'Học sinh nhập tài khoản (ví dụ: student)' : 'Giáo viên (ví dụ: teacher)'}
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none transition text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-1">
                Mật khẩu tài khoản
              </label>
              <input
                type="password"
                required
                placeholder="Nhập mã khẩu mặc định..."
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none transition text-sm text-slate-800"
              />
              <p className="text-[10px] text-slate-400 font-mono mt-1 leading-relaxed">
                * Thử nghiệm đăng nhập: Tài khoản <span className="font-bold font-sans text-emerald-600">{roleSelect === 'student' ? 'student' : 'teacher'}</span> / Mật khẩu <span className="font-bold font-sans text-emerald-600">123</span>
              </p>
            </div>

            <button
              type="submit"
              className="w-full py-4.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-teal-700 text-white rounded-xl text-xs font-bold tracking-widest uppercase transition duration-200 hover:opacity-90 shadow-lg shadow-emerald-600/20 active:scale-95 transform mt-6"
            >
              Xác thực danh tính →
            </button>
          </form>
        </div>

        {/* Footers credit */}
        <p className="text-[10px] text-emerald-200/50 uppercase tracking-widest mt-8 font-mono">
          Powered by Science, Curiosity & Excellence
        </p>
        
        <ToastContainer />
      </div>
    );
  }

  // Active exam page bypass
  if (userRole === 'student' && activeView === 'exam_room' && activeExam) {
    return (
      <div className="bg-slate-50 min-h-screen">
        <OfflineIndicator />
        <ExamRoom
          roomCode={activeRoomCode}
          studentName={currentUser.name}
          sbd={currentUser.sbd}
          exam={activeExam}
          onBackToPortal={() => {
            setActiveView('portal');
            setActiveExam(null);
            setActiveRoomCode('');
          }}
          onSubmitResults={handleResultSubmission}
        />
        <ToastContainer />
      </div>
    );
  }

  return (
    <div className="bg-slate-50 min-h-screen">
      <OfflineIndicator />

      {/* Primary Role Routers Dashboard drivers */}
      {userRole === 'teacher' ? (
        <TeacherDashboard
          teacherName={currentUser.name}
          classes={classes}
          students={students}
          lessons={lessons}
          exams={exams}
          submissions={submissions}
          onCreateStudent={handleTeacherCreateStudent}
          onResetPassword={handleTeacherResetPassword}
          onCreateLesson={handleCreateLesson}
          onToggleLessonVisibility={handleToggleLessonVisibility}
          onDeleteLesson={handleDeleteLesson}
          onCreateRoom={handleCreateRoom}
          onLogout={handleLogout}
        />
      ) : (
        <StudentPortal
          studentName={currentUser.name}
          sbd={currentUser.sbd}
          studentClass={classes.find(c => c.id === currentUser.classId)?.name || 'Khối THPT'}
          lessons={lessons}
          submissions={submissions.filter(s => s.studentId === currentUser.id)}
          onJoinRoom={handleStudentJoinRoom}
          onLogout={handleLogout}
        />
      )}

      <ToastContainer />
    </div>
  );
}
