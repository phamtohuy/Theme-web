import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { showToast } from './Toast';
import { FileText, Clock, AlertTriangle, HelpCircle, Compass, LogOut, CheckCircle, ChevronDown, Award } from 'lucide-react';

interface Question {
  id: string;
  number: number;
  text: string;
  type: 'multiple_choice' | 'true_false' | 'short_answer';
  options?: string[]; // For multiple choice
  correctAnswer?: any;
  explanation?: string;
}

interface ExamRoomProps {
  roomCode: string;
  studentName: string;
  sbd: string; // SBD: Số Báo Danh
  exam: {
    id: string;
    title: string;
    description: string;
    timeLimit: number; // in minutes
    questions: Question[];
  };
  onBackToPortal: () => void;
  onSubmitResults: (results: {
    score: number;
    totalQuestions: number;
    answeredCount: number;
    answers: Record<number, any>;
    tabSwitchCount: number;
    duration: number;
  }) => void;
}

export default function ExamRoom({ roomCode, studentName, sbd, exam, onBackToPortal, onSubmitResults }: ExamRoomProps) {
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [timeLeft, setTimeLeft] = useState(exam.timeLimit * 60); // seconds
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [scoreBreakdown, setScoreBreakdown] = useState<any>(null);
  const [showWarningModal, setShowWarningModal] = useState(false);

  const durationRef = useRef(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const autoSubmitRef = useRef<() => void>(() => {});

  // Update latest auto submit reference
  useEffect(() => {
    autoSubmitRef.current = handleAutoSubmit;
  });

  // Time tracker
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          autoSubmitRef.current();
          return 0;
        }
        return prev - 1;
      });
      durationRef.current += 1;
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Anti-Cheat (Tab Focus Tracking)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !examSubmitted) {
        setTabSwitchCount(prev => {
          const next = prev + 1;
          setShowWarningModal(true);
          showToast(`Cảnh báo: Bạn đã rời khỏi phòng thi ${next} lần!`, 'error');
          return next;
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [examSubmitted]);

  const handleSelectMultipleChoice = (qNum: number, optionLetter: string) => {
    setAnswers(prev => ({
      ...prev,
      [qNum]: optionLetter
    }));
  };

  const handleSelectTrueFalse = (qNum: number, optionLetter: string, value: boolean) => {
    setAnswers(prev => {
      const current = prev[qNum] || { a: null, b: null, c: null, d: null };
      return {
        ...prev,
        [qNum]: {
          ...current,
          [optionLetter.toLowerCase()]: value
        }
      };
    });
  };

  const handleShortAnswerChange = (qNum: number, text: string) => {
    setAnswers(prev => ({
      ...prev,
      [qNum]: text
    }));
  };

  // Basic client side grading algorithm
  const gradeExam = () => {
    let score = 0;
    let correctCount = 0;
    const questions = exam.questions;
    const details: Record<number, { isCorrect: boolean; points: number }> = {};

    questions.forEach(q => {
      const uAns = answers[q.number];
      const cAns = q.correctAnswer;

      if (q.type === 'multiple_choice') {
        const isCorrect = String(uAns || '').trim().toUpperCase() === String(cAns || '').trim().toUpperCase();
        if (isCorrect) {
          score += 10 / questions.length;
          correctCount++;
        }
        details[q.number] = { isCorrect, points: isCorrect ? 10 / questions.length : 0 };
      } else if (q.type === 'true_false') {
        const uParsed = uAns || { a: null, b: null, c: null, d: null };
        const cParsed = cAns || { a: true, b: false, c: true, d: false };
        
        let correctParts = 0;
        ['a', 'b', 'c', 'd'].forEach(letter => {
          if (uParsed[letter] !== null && uParsed[letter] === cParsed[letter]) {
            correctParts++;
          }
        });

        let partPoints = 0;
        if (correctParts === 4) partPoints = 10 / questions.length;
        else if (correctParts === 3) partPoints = (10 / questions.length) * 0.5;
        else if (correctParts === 2) partPoints = (10 / questions.length) * 0.25;

        score += partPoints;
        if (correctParts === 4) correctCount++;
        
        details[q.number] = { isCorrect: correctParts === 4, points: partPoints };
      } else if (q.type === 'short_answer') {
        const isCorrect = String(uAns || '').trim().toLowerCase() === String(cAns || '').trim().toLowerCase();
        if (isCorrect) {
          score += 10 / questions.length;
          correctCount++;
        }
        details[q.number] = { isCorrect, points: isCorrect ? 10 / questions.length : 0 };
      }
    });

    const finalResultScore = Math.min(10, Math.max(0, Number(score.toFixed(2))));
    return { score: finalResultScore, correctCount, details };
  };

  const handleAutoSubmit = () => {
    if (examSubmitted) return;
    performSubmission();
    showToast('Hết giờ làm bài! Bài giải đã được tự động nộp thành công.', 'info');
  };

  const handleManualSubmit = () => {
    if (window.confirm('Bạn có chắc chắn muốn nộp đề thi? Hãy kiểm tra lại toàn bộ câu trả lời.')) {
      performSubmission();
    }
  };

  const performSubmission = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const result = gradeExam();
    
    setFinalScore(result.score);
    setScoreBreakdown(result);
    setExamSubmitted(true);

    // Confetti celebration if they got positive result
    if (result.score >= 5.0) {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });
    }

    // Call back to update server & profile states
    onSubmitResults({
      score: result.score,
      totalQuestions: exam.questions.length,
      answeredCount: Object.keys(answers).length,
      answers,
      tabSwitchCount,
      duration: durationRef.current
    });
  };

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercent = (Object.keys(answers).length / exam.questions.length) * 100;

  if (examSubmitted) {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 font-sans text-slate-800">
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform animate-fade-in transition">
          {/* Top Banner Gradient */}
          <div className="p-8 bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-900 text-white text-center select-none">
            <span className="inline-block px-4 py-1 bg-white/10 rounded-full text-xs font-semibold uppercase tracking-wider mb-3">
              Kết Quả Trực Tuyến
            </span>
            <h1 className="text-3xl font-extrabold mb-1">{exam.title}</h1>
            <p className="text-emerald-100 text-sm">Thí sinh: {studentName} • SBD: {sbd}</p>
          </div>

          <div className="p-8">
            {/* Score Ring Section */}
            <div className="flex flex-col items-center mb-8">
              <div className="relative flex items-center justify-center w-36 h-36 bg-gradient-to-tr from-emerald-50 to-teal-100 rounded-full border border-emerald-200/50 shadow-inner mb-4">
                <div className="text-center">
                  <span className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-700 font-mono">
                    {finalScore}
                  </span>
                  <span className="block text-slate-400 text-xs uppercase tracking-widest font-bold mt-1">/ 10 điểm</span>
                </div>
              </div>
              <h3 className={`text-xl font-bold ${finalScore >= 8.0 ? 'text-emerald-600' : finalScore >= 5.0 ? 'text-teal-600' : 'text-rose-500'}`}>
                {finalScore >= 8.0 ? 'Xuất sắc! 🎉' : finalScore >= 5.0 ? 'Hoàn thành tốt! 👍' : 'Cần cố gắng thêm! 💪'}
              </h3>
            </div>

            {/* Metrics cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center gap-3">
                <FileText className="w-6 h-6 text-emerald-600" />
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wider font-bold">Số câu trả lời</p>
                  <p className="font-semibold text-slate-800">{scoreBreakdown?.correctCount} / {exam.questions.length} câu đúng</p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center gap-3">
                <Clock className="w-6 h-6 text-teal-600" />
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wider font-bold">Thời gian làm bài</p>
                  <p className="font-semibold text-slate-800">{Math.floor(durationRef.current / 60)} phút {durationRef.current % 60} giây</p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center gap-3">
                <AlertTriangle className="w-6 h-6 text-rose-500" />
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wider font-bold">Lượt chuyển tab</p>
                  <p className={`font-semibold ${tabSwitchCount > 1 ? 'text-rose-600' : 'text-slate-800'}`}>
                    {tabSwitchCount} lần vi phạm
                  </p>
                </div>
              </div>
            </div>

            {/* Solution and review list */}
            <h4 className="font-bold text-lg text-slate-800 mb-4 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-650" /> Chi tiết bài làm và đáp án
            </h4>

            <div className="space-y-4 max-h-96 overflow-y-auto pr-2 mb-8">
              {exam.questions.map((q) => {
                const wasCorrect = scoreBreakdown?.details[q.number]?.isCorrect;
                const points = scoreBreakdown?.details[q.number]?.points;
                const uAns = answers[q.number];

                return (
                  <div key={q.id} className={`p-5 rounded-2xl border ${wasCorrect ? 'bg-emerald-50/20 border-emerald-100' : 'bg-slate-50/50 border-slate-100'} transition`}>
                    <div className="flex items-center justify-between gap-4 mb-3">
                      <span className="font-extrabold text-sm text-slate-700">Câu {q.number} ({q.type === 'multiple_choice' ? 'Trắc nghiệm' : q.type === 'true_false' ? 'Đúng/Sai' : 'Điền khuyết'})</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${wasCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                        +{points?.toFixed(2)} điểm
                      </span>
                    </div>

                    <p className="text-slate-800 font-medium mb-3">{q.text}</p>

                    {/* Answer selection visualizer */}
                    <div className="space-y-1 text-sm bg-white p-3 rounded-xl border border-slate-100 shadow-sm font-sans">
                      {q.type === 'multiple_choice' && (
                        <div>
                          <p className="text-slate-600"><span className="font-semibold text-slate-400">Đã chọn:</span> {uAns || 'Chưa chọn'}</p>
                          <p className="text-emerald-700 font-semibold"><span className="font-semibold text-slate-400">Đáp án đúng:</span> {q.correctAnswer}</p>
                        </div>
                      )}

                      {q.type === 'true_false' && (
                        <div>
                          <p className="font-semibold text-slate-500 mb-1">So sánh các ý:</p>
                          {['A', 'B', 'C', 'D'].map(col => {
                            const l = col.toLowerCase();
                            const uVal = uAns?.[l];
                            const cVal = q.correctAnswer?.[l];
                            const correctMatch = uVal === cVal;
                            return (
                              <div key={col} className="flex items-center justify-between py-1 border-b border-dashed border-slate-100 last:border-0 text-xs">
                                <span>Ý {col}:</span>
                                <span className={correctMatch ? 'text-emerald-600 font-bold' : 'text-slate-500'}>
                                  Bạn chọn: {uVal === true ? 'Đúng' : uVal === false ? 'Sai' : 'Chưa chọn'} • Đáp án đúng: {cVal === true ? 'Đúng' : 'Sai'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {q.type === 'short_answer' && (
                        <div>
                          <p className="text-slate-600"><span className="font-bold text-slate-400">Bạn đã nhập:</span> "{uAns || 'Chưa điền'}"</p>
                          <p className="text-emerald-700 font-semibold"><span className="font-bold text-slate-400">Đáp án đúng hoặc tương đương:</span> "{q.correctAnswer}"</p>
                        </div>
                      )}
                    </div>

                    {q.explanation && (
                      <div className="mt-3 text-xs text-slate-500 bg-slate-100 p-2.5 rounded-lg flex items-start gap-2">
                        <HelpCircle className="w-3.5 h-3.5 text-emerald-650 shrink-0 mt-0.5" />
                        <span>{q.explanation}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Back button */}
            <button
              onClick={onBackToPortal}
              className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl font-bold shadow-xl shadow-emerald-200 hover:opacity-90 transform active:scale-95 transition"
            >
              Quay lại Bảng điểu khiển sinh viên
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 font-sans text-slate-800">
      {/* Warning switch modal indicator */}
      {showWarningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-red-100 text-center shadow-2xl relative">
            <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-red-600 mb-2">Cảnh Báo Vi Phạm Quy Chế</h3>
            <p className="text-slate-600 text-sm mb-6 leading-relaxed">
              Hệ thống phát hiện bạn đã thực hiện chuyển tab hoặc rời khỏi cửa sổ phòng thi. Hành vi này đã bị ghi lại và báo cáo trực tiếp cho Giáo viên giám sát phòng thi để phục vụ chấm liêm chính tự động. Vui lòng quay trở lại làm bài.
            </p>
            <button
              onClick={() => setShowWarningModal(false)}
              className="w-full py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition"
            >
              Tôi đã hiểu & Đồng ý tiếp tục
            </button>
          </div>
        </div>
      )}

      {/* Grid Layout of active exam room */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main interactive Exam Section */}
        <div className="lg:col-span-9 flex flex-col gap-6">
          {/* Header Card */}
          <div className="bg-white rounded-2xl p-6 shadow-md border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex-1">
              <span className="px-3 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold uppercase tracking-wider mb-2 inline-block">
                Mã phòng: {roomCode}
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 leading-tight mb-1">{exam.title}</h1>
              <p className="text-sm text-slate-400">Thí sinh: <span className="font-semibold text-slate-600">{studentName}</span> (SBD: {sbd})</p>
            </div>

            {/* Time progress donut/gauge */}
            <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-50 to-teal-50 px-5 py-3 rounded-2xl border border-emerald-100">
              <Clock className="w-5 h-5 text-emerald-700" />
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-extrabold">Thời gian làm bài còn lại</p>
                <p className={`text-xl font-mono font-black ${timeLeft < 120 ? 'text-rose-600 animate-pulse' : 'text-emerald-700'}`}>
                  {formatTime(timeLeft)}
                </p>
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-2">
              <span>TIẾN ĐỘ HOÀN THÀNH: {Object.keys(answers).length} / {exam.questions.length} CÂU HỎI ĐÃ ĐIỀN</span>
              <span>{Math.round(progressPercent)}%</span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-600 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* All Questions continuous list */}
          <div className="space-y-6">
            {exam.questions.map((q, idx) => {
              const hasVal = answers[q.number] !== undefined;
              return (
                <div
                  key={q.id}
                  id={`question-block-${idx}`}
                  className="bg-white rounded-3xl p-6 md:p-8 shadow-md border border-slate-100 flex flex-col justify-between scroll-mt-6 transition hover:shadow-lg hover:border-slate-200/60"
                >
                  <div>
                    {/* Question metadata */}
                    <div className="flex items-center gap-3 mb-4">
                      <span className="px-3.5 py-1 bg-gradient-to-tr from-emerald-600 to-teal-600 text-white rounded-xl text-xs font-black">
                        Câu hỏi {q.number}
                      </span>
                      <span className="text-xs uppercase text-slate-400 tracking-wider font-extrabold">
                        {q.type === 'multiple_choice' ? 'Trắc nghiệm một lựa chọn' : q.type === 'true_false' ? 'Trắc nghiệm Đúng/Sai đa ý' : 'Điền câu trả lời ngắn'}
                      </span>
                    </div>

                    {/* Question Text */}
                    <p className="text-lg font-semibold text-slate-800 leading-relaxed mb-6">
                      {q.text}
                    </p>

                    {/* Interaction forms depending on type */}
                    <div className="space-y-3">
                      {/* 1. Multiple choice elements */}
                      {q.type === 'multiple_choice' && q.options?.map((optionText, oIdx) => {
                        const letter = String.fromCharCode(65 + oIdx); // A, B, C, D...
                        const isSelected = answers[q.number] === letter;
                        return (
                          <button
                            key={oIdx}
                            onClick={() => handleSelectMultipleChoice(q.number, letter)}
                            className={`w-full p-4 rounded-xl border text-left flex items-start gap-4 transition duration-150 ${
                              isSelected
                                ? 'bg-emerald-50 border-emerald-500/50 shadow-sm ring-1 ring-emerald-500/20 text-emerald-900 font-medium'
                                : 'bg-slate-50 border-slate-150 hover:bg-slate-100/70 text-slate-700'
                            }`}
                          >
                            <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold border ${
                              isSelected ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-slate-200 text-slate-500 font-mono'
                            }`}>
                              {letter}
                            </span>
                            <span className="flex-1 mt-0.5">{optionText}</span>
                          </button>
                        );
                      })}

                      {/* 2. True/False Elements */}
                      {q.type === 'true_false' && (
                        <div className="border border-slate-100 rounded-2xl overflow-hidden shadow-inner bg-slate-50/50">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="bg-slate-150 text-slate-500 text-xs tracking-wider uppercase border-b border-slate-100 font-bold select-none">
                                <th className="py-3 px-4 text-left font-bold">Các ý so sánh nhận định</th>
                                <th className="py-3 px-4 text-center font-bold w-20">Đúng</th>
                                <th className="py-3 px-4 text-center font-bold w-20">Sai</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {['A', 'B', 'C', 'D'].map((subOpt, sIdx) => {
                                const lSub = subOpt.toLowerCase();
                                const currentVal = answers[q.number]?.[lSub];
                                return (
                                  <tr key={sIdx} className="hover:bg-slate-50/50">
                                    <td className="py-3.5 px-4 font-medium text-slate-700">{subOpt}. Ý nhận định thứ {sIdx + 1}</td>
                                    <td className="py-3.5 px-4 text-center">
                                      <button
                                        onClick={() => handleSelectTrueFalse(q.number, subOpt, true)}
                                        className={`w-12 py-1.5 rounded-lg inline-flex items-center justify-center border text-xs font-bold transition ${
                                          currentVal === true
                                            ? 'bg-emerald-600 border-emerald-600 text-white'
                                            : 'border-slate-200 hover:bg-slate-100 text-slate-400 bg-white'
                                        }`}
                                      >
                                        Đúng
                                      </button>
                                    </td>
                                    <td className="py-3.5 px-4 text-center">
                                      <button
                                        onClick={() => handleSelectTrueFalse(q.number, subOpt, false)}
                                        className={`w-12 py-1.5 rounded-lg inline-flex items-center justify-center border text-xs font-bold transition ${
                                          currentVal === false
                                            ? 'bg-rose-600 border-rose-600 text-white'
                                            : 'border-slate-200 hover:bg-slate-100 text-slate-400 bg-white'
                                        }`}
                                      >
                                        Sai
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* 3. Short answer input */}
                      {q.type === 'short_answer' && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            placeholder="Nhập câu trả lời ngắn của bạn ở đây..."
                            value={answers[q.number] || ''}
                            onChange={(e) => handleShortAnswerChange(q.number, e.target.value)}
                            className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-slate-800 font-medium transition"
                          />
                          <p className="text-[11px] text-slate-400 font-mono">Lưu ý: Đối với điền khuyết số học, vui lòng nhập chính xác giá trị số.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Large bottom submission flag banner */}
          <div className="bg-slate-100 rounded-3xl p-8 border border-slate-200 text-center space-y-4">
            <h4 className="text-base font-bold text-slate-700">Đã hoàn thành toàn bộ bài khảo sát chất lượng?</h4>
            <p className="text-xs text-slate-400 max-w-md mx-auto">Vui lòng rà soát lại các câu trả lời trắc nghiệm, các ý nhận định Đúng/Sai trước khi nộp bài để đạt kết quả thi tối ưu.</p>
            <button
              onClick={handleManualSubmit}
              className="px-8 py-4 bg-gradient-to-r from-emerald-600 over via-emerald-700 to-teal-700 text-white rounded-2xl font-bold hover:opacity-95 shadow-xl shadow-emerald-500/20 transform hover:-translate-y-0.5 transition duration-150"
            >
              Nộp Bài Khảo Sát Chính Thức
            </button>
          </div>
        </div>

        {/* Right Navigator Grid Sidebar */}
        <div className="lg:col-span-3 sticky top-6 flex flex-col gap-6">
          <div className="bg-white rounded-2xl p-6 shadow-md border border-slate-100">
            <h3 className="font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4 flex items-center gap-2">
              <Compass className="w-5 h-5 text-emerald-600" /> Bản đồ câu hỏi
            </h3>

            {/* Questions map index grids */}
            <div className="grid grid-cols-4 gap-2.5 mb-6">
              {exam.questions.map((q, idx) => {
                const isAnswered = answers[q.number] !== undefined;
                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      document.getElementById(`question-block-${idx}`)?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`h-11 rounded-xl font-bold flex items-center justify-center text-sm border transition transform active:scale-95 duration-100 ${
                      isAnswered
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-extrabold'
                        : 'bg-slate-50 border-slate-150 text-slate-500 hover:bg-slate-100/50'
                    }`}
                  >
                    {q.number}
                  </button>
                );
              })}
            </div>

            {/* Quick action buttons */}
            <button
              onClick={handleManualSubmit}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/15 hover:opacity-90 active:scale-95 transform transition mb-3"
            >
              Nộp Bài Thi
            </button>

            <button
              onClick={() => {
                if (window.confirm('Cảnh báo: Rời khỏi có thể làm mất toàn bộ các kết quả chưa nộp. Bạn vẫn tiếp tục thoát?')) {
                  onBackToPortal();
                }
              }}
              className="w-full py-2.5 bg-white text-slate-500 rounded-xl text-xs hover:text-slate-700 text-center hover:bg-slate-50 border border-slate-150 transition font-semibold flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Rời khỏi phòng thi
            </button>
          </div>

          {/* Quick instructions panel */}
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 text-xs text-slate-500 leading-relaxed space-y-2">
            <h4 className="font-bold text-slate-700 uppercase tracking-wider mb-2">Chế tài khảo thí:</h4>
            <p>1. Nghiêm cấm mọi hành vi đổi tab hoặc thu nhỏ màn hình trình duyệt.</p>
            <p>2. Đáp án của bạn được lưu tự động từng giây từng câu hỏi.</p>
            <p>3. Khi hết thời lượng đếm ngược, bài thi sẽ tự động khóa và nộp lập tức.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
