import React from 'react';

// Render card pulse frames to reduce perceived latency during initial page queries
export const CardSkeleton: React.FC = () => {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-6 animate-pulse">
      <div className="h-4 bg-slate-800 rounded w-1/3 mb-4"></div>
      <div className="h-8 bg-slate-800 rounded w-1/2 mb-2"></div>
      <div className="h-3 bg-slate-800 rounded w-2/3"></div>
    </div>
  );
};

// Render rows pulse layouts to retain visual consistency on slow dashboard requests
export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div className="w-full space-y-4 animate-pulse">
      <div className="h-10 bg-slate-900 border border-slate-800 rounded-lg"></div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 bg-slate-900/40 border border-slate-850 rounded-lg flex items-center px-4 space-x-4">
          <div className="h-4 bg-slate-800 rounded w-1/4"></div>
          <div className="h-4 bg-slate-800 rounded w-1/4"></div>
          <div className="h-4 bg-slate-800 rounded w-1/6"></div>
          <div className="h-4 bg-slate-800 rounded w-1/6"></div>
          <div className="h-4 bg-slate-800 rounded w-1/12 ml-auto"></div>
        </div>
      ))}
    </div>
  );
};

// Render generic pulse logs list skeleton blocks
export const ListSkeleton: React.FC = () => {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-slate-900/30 p-4 border border-slate-850 rounded-lg">
          <div className="h-4 bg-slate-800 rounded w-1/4 mb-2"></div>
          <div className="h-3 bg-slate-800 rounded w-3/4"></div>
        </div>
      ))}
    </div>
  );
};
