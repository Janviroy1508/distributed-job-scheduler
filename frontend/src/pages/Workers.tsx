import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { Badge } from '../components/Badge';
import { Cpu, MemoryStick, Activity, Clock } from 'lucide-react';

export const Workers: React.FC = () => {
  const [workers, setWorkers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Poll active worker registers every 4 seconds to observe real-time health transitions
  useEffect(() => {
    fetchWorkers();
    const interval = setInterval(() => fetchWorkers(), 4000);
    return () => clearInterval(interval);
  }, []);

  const fetchWorkers = async () => {
    try {
      logger.debug('[Workers] Querying worker nodes status...');
      const res = await api.get('/api/workers');
      setWorkers(res.data.workers);
    } catch (err) {
      logger.error('[Workers] Failed to fetch workers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getMemoryUsageString = (bytesStr?: string) => {
    if (!bytesStr) return '0 MB';
    const bytes = parseFloat(bytesStr);
    const mb = bytes / (1024 * 1024);
    if (mb > 1024) {
      return `${(mb / 1024).toFixed(1)} GB`;
    }
    return `${mb.toFixed(0)} MB`;
  };

  if (isLoading) {
    return <TableSkeleton rows={4} />;
  }

  return (
    <div className="space-y-8">
      {/* Workers Grid */}
      {workers.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-500 text-xs">
          No worker nodes registered. Run a worker CLI command (`npm run worker` in backend) to bootstrap nodes.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {workers.map((w) => {
            const lastHb = w.heartbeats?.[0];
            const isOffline = w.status === 'INACTIVE';
            
            return (
              <div
                key={w.id}
                className={`bg-slate-900 border rounded-2xl p-6 space-y-6 transition-colors ${isOffline ? 'border-slate-850 opacity-60' : 'border-slate-800 hover:border-slate-700'}`}
              >
                {/* Header status */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${isOffline ? 'bg-slate-950 border-slate-900 text-slate-600' : 'bg-indigo-500/10 border-indigo-500/25 text-indigo-400'}`}>
                      <Activity className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <h4 className="text-white font-bold text-sm">{w.name}</h4>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">{w.id.substring(0, 18)}...</p>
                    </div>
                  </div>
                  <Badge status={w.status} />
                </div>

                {/* Resource Metrics Gauges */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-950/40 border border-slate-850 rounded-xl p-4 flex items-center space-x-3">
                    <Cpu className="w-4 h-4 text-sky-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500 uppercase font-semibold">CPU Usage</p>
                      <h5 className="text-sm font-bold text-white mt-0.5">
                        {isOffline || !lastHb?.cpuUsagePercent ? '0%' : `${parseFloat(lastHb.cpuUsagePercent).toFixed(1)}%`}
                      </h5>
                    </div>
                  </div>
                  <div className="bg-slate-950/40 border border-slate-850 rounded-xl p-4 flex items-center space-x-3">
                    <MemoryStick className="w-4 h-4 text-violet-400" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500 uppercase font-semibold">Memory Load</p>
                      <h5 className="text-sm font-bold text-white mt-0.5">
                        {isOffline || !lastHb?.memoryUsageBytes ? '0 MB' : getMemoryUsageString(lastHb.memoryUsageBytes)}
                      </h5>
                    </div>
                  </div>
                </div>

                {/* Footer timings */}
                <div className="border-t border-slate-850/60 pt-4 flex items-center justify-between text-[10px] text-slate-500 font-semibold">
                  <div className="flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Last heartbeat: {new Date(w.lastSeenAt).toLocaleTimeString()}</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <span>Concurrency limit:</span>
                    <span className="text-slate-350">{w.concurrencyLimit} slots</span>
                  </div>
                </div>

                {/* Active Jobs Counter indicators */}
                {!isOffline && lastHb && (
                  <div className="bg-indigo-500/5 border border-indigo-500/10 rounded-xl px-4 py-3 flex justify-between items-center text-xs">
                    <span className="text-slate-400">Currently executing tasks:</span>
                    <span className="text-indigo-400 font-bold">{lastHb.activeJobsCount} / {w.concurrencyLimit}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
