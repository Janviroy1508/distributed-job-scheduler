import React from 'react';

interface BadgeProps {
  status: string;
}

export const Badge: React.FC<BadgeProps> = ({ status }) => {
  // Map job and worker statuses to contrasting visual colors for quick dashboard scans
  const getBadgeClasses = (s: string) => {
    switch (s.toUpperCase()) {
      case 'COMPLETED':
      case 'SUCCESS':
      case 'ACTIVE':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'RUNNING':
      case 'BUSY':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'QUEUED':
        return 'bg-blue-500/15 text-blue-400 border-blue-500/30';
      case 'SCHEDULED':
        return 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';
      case 'FAILED':
      case 'DEAD_LETTER':
      case 'FAILURE':
      case 'OFFLINE':
      case 'INACTIVE':
        return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
      case 'CANCELLED':
        return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
      default:
        return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${getBadgeClasses(status)}`}>
      {status.toUpperCase()}
    </span>
  );
};
