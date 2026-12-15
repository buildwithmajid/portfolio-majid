import React, { useEffect, useState } from 'react';

function formatSemarangTime(showSeconds) {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      ...(showSeconds ? { second: '2-digit' } : {}),
      hour12: false,
    }).format(new Date());
  } catch {
    return 'WIB';
  }
}

export default function LiveStudioClock({ showSeconds = true, className = '' }) {
  const [timeStr, setTimeStr] = useState(() => formatSemarangTime(showSeconds));

  useEffect(() => {
    const intervalMs = showSeconds ? 1000 : 15000;
    const id = window.setInterval(() => {
      setTimeStr(formatSemarangTime(showSeconds));
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [showSeconds]);

  return (
    <span className={`font-mono-tech tabular-nums ${className}`}>
      {timeStr} WIB
    </span>
  );
}
