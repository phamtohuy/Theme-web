import React, { useState, useEffect } from 'react';

export default function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="fixed top-0 left-0 right-0 bg-rose-600 text-white text-xs font-semibold py-2.5 text-center z-50 flex items-center justify-center gap-2 shadow-lg animate-bounce">
      <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
      <span>Không có kết nối mạng. Ứng dụng sẽ tự động tải lại khi có kết nối mạng trở lại.</span>
    </div>
  );
}
