import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { ListSkeleton } from '../components/LoadingSkeleton';
import { Badge } from '../components/Badge';
import { Terminal, Clock, Cpu, Calendar, AlertCircle } from 'lucide-react';

interface LogsProps {
  projectId: string;
}

export const Logs: React.FC<LogsProps> = ({ projectId }) => {
  const [logs, setLogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Sync execution logs when project switches
  useEffect(() => {
    if (!projectId) return;
    fetchExecutionLogs();
  }, [projectId]);

  const fetchExecutionLogs = async () => {
    try {
      logger.debug('[Logs] Querying historical executions list...');
      const res = await api.get(`/api/jobs?projectId=${projectId}&limit=30`);
      const jobs = res.data.jobs;

      // Extract and flatten execution log segments from nested job models
      const flattenedLogs: any[] = [];
      jobs.forEach((job: any) => {
        if (job.executions && job.executions.length > 0) {
          job.executions.forEach((exec: any) => {
            flattenedLogs.push({
              ...exec,
              jobType: (job.payload as any)?.taskName || 'Custom Task',
              jobId: job.id,
            });
          });
        }
      });

      // Order chronologically (most recent first)
      flattenedLogs.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
      setLogs(flattenedLogs);
    } catch (err) {
      logger.error('[Logs] Failed to fetch logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!projectId) {
    return <div className="text-slate-500 text-xs py-8 text-center">Please select a workspace project first.</div>;
  }

  if (isLoading) {
    return <ListSkeleton />;
  }

  return (
    <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-850 pb-4">
        <div className="flex items-center space-x-2 text-indigo-400">
          <Terminal className="w-5 h-5" />
          <h3 className="text-white font-bold text-sm tracking-tight">Execution Timeline logs</h3>
        </div>
        <span className="text-xs text-slate-500 font-semibold">{logs.length} runs captured</span>
      </div>

      {logs.length === 0 ? (
        <div className="text-slate-500 text-xs py-12 text-center">No execution attempts recorded in this workspace. Run workers to process jobs.</div>
      ) : (
        <div className="relative before:absolute before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-850 space-y-6">
          {logs.map((log) => {
            const hasError = log.status === 'FAILURE';
            
            return (
              <div key={log.id} className="pl-10 relative">
                {/* Timeline knot */}
                <div className={`absolute left-[11px] top-2 w-2.5 h-2.5 rounded-full border border-slate-900 ${hasError ? 'bg-rose-500' : 'bg-emerald-500'}`}></div>
                
                <div className="bg-slate-950/40 border border-slate-850 hover:border-slate-800 rounded-xl p-5 space-y-3 transition-colors">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-white uppercase tracking-wider">{log.jobType}</span>
                      <p className="text-[10px] text-slate-550 font-mono mt-0.5">Job ID: {log.jobId}</p>
                    </div>
                    <div className="flex items-center space-x-2 self-start md:self-center">
                      <Badge status={log.status === 'SUCCESS' ? 'COMPLETED' : 'FAILED'} />
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Attempt #{log.attemptNumber}</span>
                    </div>
                  </div>

                  {log.errorMessage && (
                    <div className="flex items-start space-x-2 p-3 bg-rose-500/5 border border-rose-500/10 text-rose-400 text-[10px] font-mono leading-relaxed rounded-xl">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{log.errorMessage}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[10px] text-slate-500 font-semibold pt-2 border-t border-slate-900/60">
                    <div className="flex items-center space-x-1.5">
                      <Cpu className="w-3.5 h-3.5" />
                      <span>Worker node: {log.workerId.substring(0, 18)}...</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Duration: {log.durationMs ? `${(log.durationMs / 1000).toFixed(2)}s` : '0.00s'}</span>
                    </div>
                    <div className="flex items-center space-x-1.5 ml-auto">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{new Date(log.startedAt).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
