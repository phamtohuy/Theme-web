import React, { useState } from 'react';
import SchoolLogo from './Logo';
import { LogIn, Home, BookOpen, Clock, Award, User, ExternalLink, Key } from 'lucide-react';

interface StudentPortalProps {
  studentName: string;
  sbd: string; // Sbd: Số Báo Danh
  studentClass: string;
  lessons: any[];
  submissions: any[];
  onJoinRoom: (roomCode: string) => void;
  onLogout: () => void;
}

export default function StudentPortal({ studentName, sbd, studentClass, lessons, submissions, onJoinRoom, onLogout }: StudentPortalProps) {
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [isOpenJoinModal, setIsOpenJoinModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'lessons' | 'history'>('overview');

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    onJoinRoom(roomCodeInput.trim().toUpperCase());
    setIsOpenJoinModal(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      {/* Top Banner Header Redesign with Green Gradient Theme */}
      <header className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-900 border-b border-emerald-600/30 text-white shadow-xl select-none relative overflow-hidden">
        {/* Subtle decorative circles */}
        <div className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-white/5 blur-xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-56 h-56 rounded-full bg-emerald-50/10 blur-2xl pointer-events-none" />

        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <SchoolLogo dark={true} />

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-emerald-200 uppercase tracking-widest font-black">Học Viên Học Thể</p>
              <h4 className="font-extrabold text-white text-base leading-tight">{studentName}</h4>
              <p className="text-[11px] text-emerald-200">SBD: {sbd} • Lớp: {studentClass}</p>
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

      {/* Hero Welcome banner */}
      <div className="max-w-6xl mx-auto px-6 pt-8 pb-4">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-3xl p-6 md:p-8 text-white shadow-lg shadow-emerald-500/10 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
          <div className="z-10 flex-1">
            <h2 className="text-2xl md:text-3xl font-black mb-2">Chào mừng trở lại, {studentName}!</h2>
            <p className="text-emerald-100 text-sm max-w-lg leading-relaxed">
              Trang thông tin dành cho học sinh. Hãy tham gia phòng thi trực tuyến ngay hoặc xem lại tài liệu giảng dạy mới nhất ở dưới.
            </p>
          </div>
          <div className="shrink-0 z-10">
            <button
              onClick={() => setIsOpenJoinModal(true)}
              className="px-6 py-4 bg-white text-emerald-700 rounded-2xl font-bold tracking-wide shadow-xl shadow-emerald-800/10 hover:bg-emerald-50 transform hover:-translate-y-0.5 transition duration-150 flex items-center gap-2"
            >
              <LogIn className="w-5 h-5 text-emerald-600" /> Vào phòng thi trực tuyến
            </button>
          </div>
        </div>
      </div>

      {/* Tabs navigation list */}
      <main className="max-w-6xl mx-auto px-6 py-6 font-sans">
        <div className="flex border-b border-slate-200 mb-6 font-semibold select-none gap-2">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] flex items-center gap-2 ${
              activeTab === 'overview'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <Home className="w-4 h-4" /> Tổng quan
          </button>
          <button
            onClick={() => setActiveTab('lessons')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] flex items-center gap-2 ${
              activeTab === 'lessons'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <BookOpen className="w-4 h-4" /> Bài giảng tự học
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-3.5 px-4 text-sm tracking-wide transition border-b-2 font-bold -mb-[2px] flex items-center gap-2 ${
              activeTab === 'history'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            <Clock className="w-4 h-4" /> Lịch sử thi & Nộp bài
          </button>
        </div>

        {/* Tab contents */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Overview dashboard block */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* Highlight activities */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                <h3 className="font-bold text-slate-950 mb-4 text-base flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-600" /> Khoá học của tôi
                </h3>
                <div className="p-5 rounded-2xl bg-gradient-to-tr from-emerald-50/50 to-teal-50/50 border border-emerald-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-600 text-white rounded-xl flex items-center justify-center font-bold text-lg shadow-md">
                      M1
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">Lớp {studentClass} Toán bổ trợ nâng cao</h4>
                      <p className="text-xs text-slate-500">Giáo lý viên: ThS. Phạm Tô Huy</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 bg-white border border-emerald-200 text-emerald-700 font-mono text-xs font-bold rounded-lg uppercase">
                    Đang học
                  </span>
                </div>
              </div>

              {/* Submissions Stats summary */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                <h3 className="font-bold text-slate-950 mb-4 text-base flex items-center gap-2">
                  <Award className="w-4 h-4 text-teal-600" /> Bảng vàng tích luỹ
                </h3>
                {submissions.length === 0 ? (
                  <p className="text-slate-400 text-sm py-4 text-center">Chưa ghi nhận kết quả bài thi nào.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-teal-50/40 border border-teal-100 rounded-2xl">
                      <p className="text-xs text-slate-400 uppercase tracking-widest font-black">Trung bình điểm thi</p>
                      <p className="text-2xl font-black text-teal-800 font-mono mt-1">
                        {(submissions.reduce((acc, s) => acc + (s.score || 0), 0) / submissions.length).toFixed(2)}
                      </p>
                    </div>
                    <div className="p-4 bg-emerald-50/40 border border-emerald-100 rounded-2xl">
                      <p className="text-xs text-slate-400 uppercase tracking-widest font-black">Khảo thí hoàn thành</p>
                      <p className="text-2xl font-black text-emerald-800 font-mono mt-1">
                        {submissions.length} đề thi
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Quick access widgets sidebar */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              {/* Profile Card details */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 text-center">
                <div className="w-16 h-16 bg-gradient-to-tr from-emerald-100 to-teal-100 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-200/50 shadow-sm shadow-emerald-100/30">
                  <User className="w-8 h-8 text-emerald-700" />
                </div>
                <h4 className="font-bold text-slate-900 text-lg">{studentName}</h4>
                <p className="text-xs text-slate-400 mb-4">Mã số định danh SBD: {sbd}</p>
                <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs text-slate-500 font-medium">
                  <div className="bg-slate-50 p-2.5 rounded-xl">
                    <p className="text-[10px] text-slate-400 uppercase font-black">Phòng ban</p>
                    <p className="font-semibold text-slate-700 mt-0.5">Vật lý/Toán học</p>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl">
                    <p className="text-[10px] text-slate-400 uppercase font-black">Lớp sinh hoạt</p>
                    <p className="font-semibold text-slate-700 mt-0.5">{studentClass}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab Lessons list */}
        {activeTab === 'lessons' && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-bold text-slate-900 mb-4 text-lg flex items-center gap-2 border-b border-slate-100 pb-3">
              <BookOpen className="w-5 h-5 text-emerald-600" /> Tài nguyên bài giảng chính thức
            </h3>
            {lessons.filter(l => l.isVisible !== false).length === 0 ? (
              <p className="text-slate-400 text-center py-12 text-sm">Hiện tại chưa có bài giảng trực tuyến nào được đăng tải.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lessons.filter(l => l.isVisible !== false).map(lesson => (
                  <div key={lesson.id} className="p-5 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                          Bài học
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">{lesson.date}</span>
                      </div>
                      <h4 className="font-bold text-slate-900 mb-2 leading-snug">{lesson.title}</h4>
                      <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                        Bài giảng lý thuyết kết hợp hệ thống bài tập thực hành nâng cao môn khoa học tự nhiên cấp THPT.
                      </p>
                    </div>

                    <a
                      href={lesson.driveFileId ? `https://drive.google.com/file/d/${lesson.driveFileId}/view` : '#'}
                      target="_blank"
                      referrerPolicy="no-referrer"
                      className="py-2 px-4 bg-white border border-slate-200 text-center text-xs font-bold text-slate-700 rounded-xl hover:bg-slate-50 tracking-wide transition flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-slate-500" /> Xem tài liệu trên Google Drive
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab History logs list */}
        {activeTab === 'history' && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="font-bold text-slate-900 mb-4 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-600" /> Lịch sử bài khảo thí và nộp bài
            </h3>
            {submissions.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                Bạn chưa thực hiện bất kỳ bài thi nào gần đây.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-400 text-xs tracking-wider uppercase border-b border-slate-100 select-none">
                    <tr>
                      <th className="py-3 px-4 font-bold">Tên bài khảo sát</th>
                      <th className="py-3 px-4 font-bold text-center">Thời lượng</th>
                      <th className="py-3 px-4 font-bold text-center">Chuyển Tab</th>
                      <th className="py-3 px-4 font-bold text-center">Nộp Trực Tuyến</th>
                      <th className="py-3 px-4 font-bold text-center">Điểm số</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {submissions.map((sub, idx) => (
                      <tr key={sub.id} className="hover:bg-slate-50/50 font-medium">
                        <td className="py-4 px-4 font-bold text-slate-900">
                          {sub.roomCode ? `Phòng ${sub.roomCode}` : 'Kiểm tra tổng hợp'}
                        </td>
                        <td className="py-4 px-4 text-center text-slate-500 text-xs font-mono">
                          {sub.duration ? `${Math.floor(sub.duration / 60)} phút ${sub.duration % 60} giây` : '—'}
                        </td>
                        <td className={`py-4 px-4 text-center text-xs font-bold ${sub.tabSwitchCount > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
                          {sub.tabSwitchCount || 0} lần
                        </td>
                        <td className="py-4 px-4 text-center text-slate-500 text-xs font-mono">
                          {sub.submittedAt ? new Date(sub.submittedAt).toLocaleDateString() : 'Vừa xong'}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className={`px-2.5 py-1 text-xs font-extrabold rounded-lg font-mono ${
                            sub.score >= 8.0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : sub.score >= 5.0 ? 'bg-teal-50 text-teal-700 border border-teal-100' : 'bg-rose-50 text-rose-700 border border-rose-100'
                          }`}>
                            {sub.score?.toFixed(2)}
                          </span>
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

      {/* Code Enter Room popups Modal */}
      {isOpenJoinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="max-w-md w-full bg-white rounded-3xl p-6 border border-slate-100 shadow-2xl animate-fade-in relative">
            <button
              onClick={() => setIsOpenJoinModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 text-2xl font-bold"
            >
              ×
            </button>
            <div className="text-center mb-6">
              <Key className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
              <h3 className="text-xl font-bold text-slate-900 leading-tight">Vào phòng trực tuyến</h3>
              <p className="text-slate-400 text-xs mt-1">Vui lòng cung cấp mã code phòng thi được giáo viên gán quyền.</p>
            </div>

            <form onSubmit={handleJoin} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-400 uppercase tracking-widest mb-1">Mã phòng thi</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: MATH12, LYTHUONG"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none uppercase tracking-widest text-center font-bold font-mono transition"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/15 hover:opacity-90 transform active:scale-95 transition"
              >
                Xác thực & Gia nhập thi
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
