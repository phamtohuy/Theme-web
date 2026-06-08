import React, { useState } from 'react';
import SchoolLogo from './Logo';
import { showToast } from './Toast';
import { Home, Users, BookOpen, FileText, BarChart2, Plus, RefreshCw, Eye, EyeOff, Trash2, Settings, ShieldAlert } from 'lucide-react';

interface TeacherDashboardProps {
  teacherName: string;
  classes: any[];
  students: any[];
  lessons: any[];
  exams: any[];
  submissions: any[];
  onCreateStudent: (student: { name: string; username: string; classId: string }) => void;
  onResetPassword: (studentId: string) => void;
  onCreateLesson: (title: string, driveFileId: string) => void;
  onToggleLessonVisibility: (lessonId: string) => void;
  onDeleteLesson: (lessonId: string) => void;
  onCreateRoom: (room: { name: string; code: string; examId: string; classId: string; timeLimit: number }) => void;
  onLogout: () => void;
}

export default function TeacherDashboard({
  teacherName,
  classes,
  students,
  lessons,
  exams,
  submissions,
  onCreateStudent,
  onResetPassword,
  onCreateLesson,
  onToggleLessonVisibility,
  onDeleteLesson,
  onCreateRoom,
  onLogout
}: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'classes' | 'lessons' | 'exams' | 'results'>('overview');

  // Roster / Creation States
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentUsername, setNewStudentUsername] = useState('');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [isOpenAddStudent, setIsOpenAddStudent] = useState(false);

  // Lesson states
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonDriveId, setNewLessonDriveId] = useState('');
  const [isOpenAddLesson, setIsOpenAddLesson] = useState(false);

  // Room states
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCode, setNewRoomCode] = useState('');
  const [newRoomExamId, setNewRoomExamId] = useState(exams[0]?.id || '');
  const [newRoomClassId, setNewRoomClassId] = useState(classes[0]?.id || '');
  const [newRoomTime, setNewRoomTime] = useState(45); // draft minutes
  const [isOpenAddRoom, setIsOpenAddRoom] = useState(false);

  // Details popups
  const [viewedSubmission, setViewedSubmission] = useState<any | null>(null);

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newStudentUsername.trim() || !selectedClassId) return;
    
    // Check duplication
    const duplicate = students.some(s => s.username === newStudentUsername.trim().toLowerCase());
    if (duplicate) {
      showToast('Tên tài khoản học sinh đã tồn tại!', 'error');
      return;
    }

    onCreateStudent({
      name: newStudentName.trim(),
      username: newStudentUsername.trim().toLowerCase(),
      classId: selectedClassId
    });

    setNewStudentName('');
    setNewStudentUsername('');
    setIsOpenAddStudent(false);
  };

  const handleCreateLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLessonTitle.trim() || !newLessonDriveId.trim()) return;
    onCreateLesson(newLessonTitle.trim(), newLessonDriveId.trim());
    setNewLessonTitle('');
    setNewLessonDriveId('');
    setIsOpenAddLesson(false);
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || !newRoomCode.trim() || !newRoomExamId || !newRoomClassId) return;
    
    onCreateRoom({
      name: newRoomName.trim(),
      code: newRoomCode.trim().toUpperCase(),
      examId: newRoomExamId,
      classId: newRoomClassId,
      timeLimit: Number(newRoomTime)
    });

    setNewRoomName('');
    setNewRoomCode('');
    setIsOpenAddRoom(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      {/* Top Banner Header Redesign with Green Gradient Theme */}
      <header className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-900 border-b border-emerald-600/30 text-white shadow-xl select-none relative overflow-hidden">
        <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-white/5 blur-xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-56 h-56 rounded-full bg-emerald-50/10 blur-2xl pointer-events-none" />

        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <SchoolLogo dark={true} />

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-emerald-200 uppercase tracking-widest font-black">Giáo Viên Quản Lý</p>
              <h4 className="font-extrabold text-white text-base leading-tight">{teacherName}</h4>
              <p className="text-[11px] text-emerald-100">Khoa: Khoa Học Tự Nhiên</p>
            </div>
            
            <button
              onClick={onLogout}
              className="py-2.5 px-4 bg-white/10 hover:bg-white/20 border border-white/10 text-white rounded-xl text-xs font-bold tracking-wider transition uppercase"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      {/* Tabs navigation list */}
      <nav className="max-w-6xl mx-auto px-6 pt-6">
        <div className="flex border-b border-slate-200 font-semibold select-none gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'overview'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <Home className="w-4 h-4" /> Tổng quan
          </button>
          <button
            onClick={() => setActiveTab('classes')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'classes'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <Users className="w-4 h-4" /> Quản lý học sinh ({students.length})
          </button>
          <button
            onClick={() => setActiveTab('lessons')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'lessons'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <BookOpen className="w-4 h-4" /> Soạn bài giảng
          </button>
          <button
            onClick={() => setActiveTab('exams')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'exams'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <FileText className="w-4 h-4" /> Đề thi & Phòng thi
          </button>
          <button
            onClick={() => setActiveTab('results')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'results'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <BarChart2 className="w-4 h-4" /> Báo cáo kết quả ({submissions.length})
          </button>
        </div>
      </nav>

      {/* Main Container contents */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        
        {/* TAB 1: HIGHLIGHT STATS DASHBOARD OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-widest font-extrabold">Học sinh đăng ký</p>
                  <h3 className="text-3xl font-black text-slate-900 font-mono mt-1">{students.length}</h3>
                </div>
                <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-sm">
                  <Users className="w-5 h-5" />
                </span>
              </div>

              <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-widest font-extrabold">Lớp học quản lý</p>
                  <h3 className="text-3xl font-black text-slate-900 font-mono mt-1">{classes.length}</h3>
                </div>
                <span className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shadow-sm">
                  <Home className="w-5 h-5" />
                </span>
              </div>

              <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-widest font-extrabold">Bài giảng đã đăng</p>
                  <h3 className="text-3xl font-black text-slate-900 font-mono mt-1">{lessons.length}</h3>
                </div>
                <span className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shadow-sm">
                  <BookOpen className="w-5 h-5" />
                </span>
              </div>

              <div className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-widest font-extrabold">Bài thi đã nộp</p>
                  <h3 className="text-3xl font-black text-slate-900 font-mono mt-1">{submissions.length}</h3>
                </div>
                <span className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-sm">
                  <BarChart2 className="w-5 h-5" />
                </span>
              </div>
            </div>

            {/* Quick overview of latest activity status */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
                <h3 className="font-bold text-slate-900 mb-4 text-base flex items-center gap-2">
                  <BarChart2 className="w-5 h-5 text-emerald-600" /> Nộp đề thi gần đây
                </h3>
                {submissions.length === 0 ? (
                  <p className="text-slate-400 py-12 text-center text-sm">Chưa ghi nhận bài nộp trực tuyến nào từ phía học sinh.</p>
                ) : (
                  <div className="space-y-3.5">
                    {submissions.slice(0, 5).map(sub => (
                      <div key={sub.id} className="p-4 bg-slate-50 border border-slate-150/40 rounded-2xl flex items-center justify-between gap-4 hover:shadow-xs transition duration-150">
                        <div>
                          <p className="font-black text-slate-800 text-sm">{sub.studentName || 'Học sinh ẩn danh'}</p>
                          <p className="text-xs text-slate-400">Mã phòng: <span className="font-semibold text-slate-500">{sub.roomCode}</span> • Lớp: {sub.studentClass}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-400 font-mono">Chuyển tab: {sub.tabSwitchCount || 0} lần</span>
                          <span className="px-3 py-1 bg-white border border-slate-200 rounded-lg font-mono text-xs font-bold text-emerald-700">
                            {sub.score?.toFixed(2)} điểm
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* School badge summary banner */}
              <div className="lg:col-span-4 bg-gradient-to-br from-teal-950 via-emerald-900 to-slate-950 text-white rounded-3xl p-6 shadow-md flex flex-col justify-between relative overflow-hidden">
                <div className="absolute -bottom-40 -right-40 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
                <div>
                  <span className="inline-block px-3 py-0.5 bg-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest text-emerald-200 mb-3">
                    Bảo mật khoa học
                  </span>
                  <h4 className="text-lg font-black mb-2 leading-snug">Hành vi phản trực tuyến được giám sát</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Hệ thống sẽ thực hiện theo dõi thời gian và cảnh báo người làm bài nếu vi phạm thay đổi ngữ cảnh tab hoặc cửa sổ, bảo vệ tính liêm khiết cho học viện.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/5 mt-6 text-[10px] font-mono text-slate-400">
                  © Exam System Technology Control
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CLASSES & PUPILS ROSTER */}
        {activeTab === 'classes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Adding student sidebar */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
                <h3 className="font-bold text-slate-950 text-base mb-1 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-600" /> Tạo tài khoản Học sinh
                </h3>
                <p className="text-xs text-slate-400 mb-5 text-balance">Công cụ cấp tài khoản nội bộ cho học sinh phục vụ khảo thí bài học trực tuyến.</p>

                <form onSubmit={handleAddStudent} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Họ tên Học sinh</label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: Nguyễn Văn A"
                      value={newStudentName}
                      onChange={(e) => setNewStudentName(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none text-slate-800 text-sm font-medium transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Tài khoản đăng nhập</label>
                    <input
                      type="text"
                      required
                      placeholder="Gợi ý: nguyen_van_a"
                      value={newStudentUsername}
                      onChange={(e) => setNewStudentUsername(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none lowercase text-slate-800 text-sm font-medium transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Gán vào Lớp học</label>
                    <select
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none text-slate-800 text-sm font-medium transition"
                    >
                      {classes.map(cls => (
                        <option key={cls.id} value={cls.id}>{cls.name}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold rounded-xl shadow-md hover:opacity-90 active:scale-95 transform transition duration-150"
                  >
                    Tạo tài khoản học sinh
                  </button>
                </form>
              </div>
            </div>

            {/* Students roster grids */}
            <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
              <h3 className="font-bold text-slate-900 text-lg border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-600" /> Danh sách tài khoản học sinh quản lý
              </h3>
              {students.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">Chưa có học sinh nào. Hãy cấp tài khoản ở bảng bên trái.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-400 text-xs tracking-wider uppercase border-b border-slate-100 font-bold">
                      <tr>
                        <th className="py-3 px-4">Tên học sinh</th>
                        <th className="py-3 px-4">Tên đăng nhập</th>
                        <th className="py-3 px-4">Lớp gán</th>
                        <th className="py-3 px-4 text-center">Mật khẩu mới</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {students.map(std => {
                        const className = classes.find(c => c.id === std.classId)?.name || 'Chưa gán';
                        return (
                          <tr key={std.id} className="hover:bg-slate-50/50">
                            <td className="py-3 px-4 font-bold text-slate-900">{std.name}</td>
                            <td className="py-3 px-4 font-mono text-xs text-emerald-600">{std.username}</td>
                            <td className="py-3 px-4 text-xs font-semibold text-slate-500">{className}</td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => onResetPassword(std.id)}
                                className="px-2.5 py-1 text-[10px] uppercase tracking-wide bg-amber-50 hover:bg-amber-100 text-amber-700 font-black rounded-lg border border-amber-200 transition"
                              >
                                🔑 Reset PW
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CURRICULUM LESSON PLANNER */}
        {activeTab === 'lessons' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-6">
              {/* Add lesson panel */}
              <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base mb-1 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-600" /> Đăng tài nguyên Bài giảng
                </h3>
                <p className="text-xs text-slate-400 mb-5">Đăng tải file slides lý thuyết, đề cương ôn tập tự học từ Google Drive.</p>

                <form onSubmit={handleCreateLesson} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Tiêu đề bài học</label>
                    <input
                      type="text"
                      required
                      placeholder="Bài 1: Khái niệm vi phân..."
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none text-slate-800 text-sm font-medium transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Mã file Google Drive (File ID)</label>
                    <input
                      type="text"
                      required
                      placeholder="Nhập mã id (ví dụ: 1hZIsyOndX...)"
                      value={newLessonDriveId}
                      onChange={(e) => setNewLessonDriveId(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none font-mono text-xs text-slate-800 transition"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold rounded-xl shadow-md hover:opacity-90 active:scale-95 transform transition duration-150"
                  >
                    Đăng tải bài giảng
                  </button>
                </form>
              </div>
            </div>

            {/* List lessons */}
            <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
              <h3 className="font-bold text-slate-900 text-lg border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-600" /> Kho tài liệu bài học trực tuyến
              </h3>
              {lessons.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">Chưa đăng tài nguyên bài học nào. Hãy đăng ký ở bảng bên trái.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {lessons.map(lesson => (
                    <div key={lesson.id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-2 justify-between">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${lesson.isVisible ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}`}>
                            {lesson.isVisible ? 'Hiển thị' : 'Mắt ẩn'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">{lesson.date}</span>
                        </div>
                        <h4 className="font-bold text-slate-900 tracking-tight text-sm mb-3 leading-snug">{lesson.title}</h4>
                      </div>

                      <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                        <button
                          onClick={() => onToggleLessonVisibility(lesson.id)}
                          className="flex-1 py-1 px-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-[10px] font-extrabold text-slate-700 rounded-lg transition"
                        >
                          👁️ {lesson.isVisible ? 'Ẩn đi' : 'Hiện học'}
                        </button>
                        <button
                          onClick={() => onDeleteLesson(lesson.id)}
                          className="py-1 px-2.5 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-[10px] font-black text-rose-700 rounded-lg transition"
                        >
                          🗑️ Xóa
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: ACTIVE ROOM CODE GENERATORS */}
        {activeTab === 'exams' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-6">
              {/* Build active room invitations code */}
              <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
                <h3 className="font-bold text-slate-900 text-base mb-1 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-emerald-600" /> Thiết lập Phòng thi Trực tuyến
                </h3>
                <p className="text-xs text-slate-400 mb-5">Gán đề thi cho lớp học, tạo Room Code bảo mật cho sinh viên tham gia làm bài.</p>

                <form onSubmit={handleCreateRoom} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Tên phòng thi/Mô tả</label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: Đề kiểm tra giữa kỳ 1"
                      value={newRoomName}
                      onChange={(e) => setNewRoomName(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none text-slate-800 text-sm font-medium transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Mã tham gia (Room Code)</label>
                    <input
                      type="text"
                      required
                      placeholder="Phải viết liền (ví dụ: MATH12)"
                      value={newRoomCode}
                      onChange={(e) => setNewRoomCode(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none font-mono text-sm text-slate-800 uppercase font-black transition"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Chọn đề thi</label>
                      <select
                        value={newRoomExamId}
                        onChange={(e) => setNewRoomExamId(e.target.value)}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none text-slate-800 text-xs font-medium transition"
                      >
                        {exams.map(ex => (
                          <option key={ex.id} value={ex.id}>{ex.title}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Giờ thi (phút)</label>
                      <input
                        type="number"
                        required
                        min={5}
                        max={180}
                        value={newRoomTime}
                        onChange={(e) => setNewRoomTime(Number(e.target.value))}
                        className="w-full p-2.2 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none text-slate-800 text-sm font-medium transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Lớp được phép làm</label>
                    <select
                      value={newRoomClassId}
                      onChange={(e) => setNewRoomClassId(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none text-slate-800 text-sm font-medium transition"
                    >
                      {classes.map(cls => (
                        <option key={cls.id} value={cls.id}>{cls.name}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold rounded-xl shadow-md hover:opacity-90 active:scale-95 transform transition duration-150"
                  >
                    Kích hoạt phòng thi
                  </button>
                </form>
              </div>
            </div>

            {/* List active rooms */}
            <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
              <h3 className="font-bold text-slate-900 text-lg border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-emerald-600" /> Phòng khảo thí đang kích hoạt
              </h3>
              {exams.length === 0 ? (
                <p className="text-slate-400 text-center py-12 text-sm">Chưa có đề thi hay phòng thi nào được kích hoạt.</p>
              ) : (
                <div className="space-y-4">
                  {classes.map(cls => {
                    return (
                      <div key={cls.id} className="p-4 border border-slate-100 rounded-2xl bg-slate-50/50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-extrabold text-sm text-slate-950">{cls.name}</span>
                          <span className="text-xs text-emerald-600 font-bold">Môn học chính</span>
                        </div>
                        <p className="text-xs text-slate-500 mb-3">Phòng thi được phân phối: Lớp sinh hoạt Toán vi tích phân chính thức.</p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 text-xs font-black uppercase rounded-lg">Code mở máy: MATH12</span>
                          <span className="px-2.5 py-1 bg-white border border-slate-200 text-slate-600 text-[11px] font-mono rounded-lg">Thời hạn: 45 phút</span>
                          <span className="px-2.5 py-1 bg-white border border-slate-200 text-slate-600 text-[11px] font-mono rounded-lg font-bold">Trạng thái: Đang mở cửa</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SURVEY RESULTS AUDIT LOG */}
        {activeTab === 'results' && (
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
            <h3 className="font-bold text-slate-900 text-lg border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-emerald-600" /> Lịch sử nộp bài & Kết quả chấm của Học sinh
            </h3>
            {submissions.length === 0 ? (
              <p className="text-slate-400 text-center py-12 text-sm">Chưa ghi nhận học sinh tham gia phòng thi hay nộp bài nào.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-400 text-xs tracking-wider uppercase border-b border-slate-100 font-bold select-none">
                    <tr>
                      <th className="py-3 px-4">Tên học sinh</th>
                      <th className="py-3 px-4 text-center">SBD</th>
                      <th className="py-3 px-4 text-center">Mã phòng</th>
                      <th className="py-3 px-4 text-center">Chuyển Tab</th>
                      <th className="py-3 px-4 text-center">Lượt nộp</th>
                      <th className="py-3 px-4 text-center">Điểm thi</th>
                      <th className="py-3 px-4 text-center">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {submissions.map(sub => (
                      <tr key={sub.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-bold text-slate-900">{sub.studentName}</td>
                        <td className="py-3 px-4 text-center font-mono text-xs text-slate-500">{sub.sbd}</td>
                        <td className="py-3 px-4 text-center font-mono text-xs text-emerald-600 font-bold">{sub.roomCode}</td>
                        <td className={`py-3 px-4 text-center text-xs font-bold ${sub.tabSwitchCount > 0 ? 'text-rose-600 animate-pulse font-extrabold' : 'text-slate-400'}`}>
                          {sub.tabSwitchCount > 0 ? 'ẢNH HƯỞNG: ' : ''}{sub.tabSwitchCount || 0} lần
                        </td>
                        <td className="py-3 px-4 text-center text-xs text-slate-400">{sub.submittedAt ? new Date(sub.submittedAt).toLocaleDateString() : 'Bán tự động'}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 text-xs font-black rounded font-mono ${sub.score >= 5.0 ? 'text-emerald-700 bg-emerald-50' : 'text-rose-700 bg-rose-50'}`}>
                            {sub.score?.toFixed(2)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => setViewedSubmission(sub)}
                            className="px-2 py-1 text-[10px] bg-slate-100 hover:bg-emerald-50 border border-slate-200 text-slate-600 hover:text-emerald-700 rounded transition font-bold"
                          >
                            Xem bài
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Review Student Submission Popups Detail Overlay */}
      {viewedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="max-w-xl w-full bg-white rounded-3xl p-6 border border-slate-100 shadow-2xl relative max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setViewedSubmission(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 text-2xl font-bold"
            >
              ×
            </button>
            <div className="mb-6 font-sans">
              <FileText className="w-8 h-8 text-emerald-600 mb-2" />
              <h3 className="text-lg font-black text-slate-900">Chi tiết bài làm: {viewedSubmission.studentName}</h3>
              <p className="text-slate-400 text-xs">Phòng khảo thí: {viewedSubmission.roomCode} • SBD: {viewedSubmission.sbd}</p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-400 uppercase font-bold text-[9px] tracking-wider">Tổng điểm thi đạt</p>
                  <p className="text-xl font-mono font-black text-emerald-700 mt-0.5">{viewedSubmission.score?.toFixed(2)} / 10</p>
                </div>
                <div>
                  <p className="text-slate-400 uppercase font-bold text-[9px] tracking-wider">Thời lượng hoàn thành</p>
                  <p className="text-sm font-semibold text-slate-700 mt-1">
                    {Math.floor(viewedSubmission.duration / 60)} phút {viewedSubmission.duration % 60} giây
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Nội dung câu trả lời:</p>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {Object.entries(viewedSubmission.answers || {}).map(([qNum, val]: any) => {
                    return (
                      <div key={qNum} className="p-3 border border-slate-100 rounded-xl bg-slate-50/50 text-xs flex justify-between gap-1">
                        <span className="font-bold text-slate-700">Câu {qNum}:</span>
                        <span className="text-slate-600 font-mono">
                          {typeof val === 'string'
                            ? `Nhập: "${val}"`
                            : `Đ/S: A-${val.a ? 'Đ' : 'S'}, B-${val.b ? 'Đ' : 'S'}, C-${val.c ? 'Đ' : 'S'}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
