import React, { useState, useEffect } from 'react';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

let toastListeners: Array<(msg: ToastMessage) => void> = [];

export const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
  const id = Math.random().toString(36).substring(2, 9);
  toastListeners.forEach(listener => listener({ id, text, type }));
};

export default function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const listener = (msg: ToastMessage) => {
      setToasts(prev => [...prev, msg]);
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== msg.id));
      }, 4000);
    };
    
    toastListeners.push(listener);
    return () => {
      toastListeners = toastListeners.filter(l => l !== listener);
    };
  }, []);

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`p-4 rounded-xl shadow-xl border text-sm font-semibold flex items-center justify-between gap-3 pointer-events-auto transition-all duration-300 transform translate-y-0 scale-100 text-white ${
            toast.type === 'success'
              ? 'bg-slate-900/95 border-emerald-500/30'
              : toast.type === 'error'
              ? 'bg-slate-900/95 border-rose-500/30'
              : 'bg-slate-900/95 border-teal-500/30'
          }`}
        >
          <div className="flex items-center gap-3">
            {toast.type === 'success' && (
              <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold border border-emerald-500/20">
                ✓
              </span>
            )}
            {toast.type === 'error' && (
              <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center text-xs font-bold border border-rose-500/20">
                ✗
              </span>
            )}
            {toast.type === 'info' && (
              <span className="w-5 h-5 rounded-full bg-teal-500/20 text-teal-400 flex items-center justify-center text-xs font-bold border border-teal-500/20">
                i
              </span>
            )}
            <span className="text-slate-100">{toast.text}</span>
          </div>
          <button
            onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
            className="text-slate-400 hover:text-slate-100 font-bold ml-2 text-base transition"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
