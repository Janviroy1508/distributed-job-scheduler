import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { Badge } from '../components/Badge';
import { GitBranch, Plus, Pause, Play, Trash, BarChart3 } from 'lucide-react';

interface QueuesProps {
  projectId: string;
}

export const Queues: React.FC<QueuesProps> = ({ projectId }) => {
  const [queues, setQueues] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedQueue, setSelectedQueue] = useState<any>(null);
  const [queueStats, setQueueStats] = useState<any>(null);
  
  const [newQueueName, setNewQueueName] = useState('');
  const [priority, setPriority] = useState(1);
  const [concurrency, setConcurrency] = useState(5);
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState('');

  // Sync queues list when switching project workspaces
  useEffect(() => {
    if (!projectId) return;
    fetchQueues();
  }, [projectId]);

  const fetchQueues = async () => {
    try {
      logger.debug(`[Queues] Fetching queues list for project ID: ${projectId}`);
      const res = await api.get(`/api/queues?projectId=${projectId}`);
      setQueues(res.data.queues);
      
      // Auto select the first queue in the list to populate stats on screen
      if (res.data.queues.length > 0) {
        handleSelectQueue(res.data.queues[0]);
      } else {
        setSelectedQueue(null);
        setQueueStats(null);
      }
    } catch (err) {
      logger.error('[Queues] Failed to load queues:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectQueue = async (queue: any) => {
    setSelectedQueue(queue);
    setQueueStats(null);
    try {
      logger.debug(`[Queues] Fetching stats for queue ID: ${queue.id}`);
      const res = await api.get(`/api/queues/${queue.id}/stats`);
      setQueueStats(res.data.statistics);
    } catch (err) {
      logger.error('[Queues] Failed to fetch stats:', err);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQueueName.trim()) return;
    setIsCreating(true);
    setError('');

    try {
      logger.info(`[Queues] Creating queue: ${newQueueName} under project: ${projectId}`);
      const res = await api.post('/api/queues', {
        name: newQueueName,
        projectId,
        priority,
        concurrencyLimit: concurrency,
      });

      const updatedList = [...queues, res.data.queue];
      setQueues(updatedList);
      setNewQueueName('');
      setPriority(1);
      setConcurrency(5);
      
      handleSelectQueue(res.data.queue);
    } catch (err: any) {
      logger.error('[Queues] Creation failed:', err);
      setError(err.response?.data?.message || 'Failed to create queue');
    } finally {
      setIsCreating(false);
    }
  };

  const handleTogglePause = async (queue: any) => {
    setIsUpdating(true);
    try {
      const nextPauseState = !queue.isPaused;
      logger.info(`[Queues] Toggling pause state to: ${nextPauseState} for queue: ${queue.id}`);
      const res = await api.put(`/api/queues/${queue.id}`, { isPaused: nextPauseState });
      
      setQueues(queues.map((q) => (q.id === queue.id ? res.data.queue : q)));
      if (selectedQueue?.id === queue.id) {
        setSelectedQueue(res.data.queue);
      }
    } catch (err) {
      logger.error('[Queues] Toggle pause failed:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this queue? All jobs inside this queue will be deleted.')) return;

    try {
      logger.info(`[Queues] Purging queue: ${id}`);
      await api.delete(`/api/queues/${id}`);
      const updatedList = queues.filter((q) => q.id !== id);
      setQueues(updatedList);
      
      if (selectedQueue?.id === id) {
        if (updatedList.length > 0) {
          handleSelectQueue(updatedList[0]);
        } else {
          setSelectedQueue(null);
          setQueueStats(null);
        }
      }
    } catch (err) {
      logger.error('[Queues] Deletion failed:', err);
    }
  };

  if (!projectId) {
    return <div className="text-slate-500 text-xs py-8 text-center">Please select a workspace project in the sidebar first.</div>;
  }

  if (isLoading) {
    return <TableSkeleton rows={4} />;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {error && (
        <div className="lg:col-span-3 p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* Queues list panel */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6 lg:col-span-2 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800/60 pb-4">
          <h3 className="text-white font-bold text-sm tracking-tight">Active Queues</h3>
          <span className="text-xs text-slate-500 font-semibold">{queues.length} registered</span>
        </div>

        {queues.length === 0 ? (
          <div className="text-slate-500 text-xs py-8 text-center">No queues found in this workspace. Create one below.</div>
        ) : (
          <div className="space-y-3">
            {queues.map((q) => {
              const isSelected = selectedQueue?.id === q.id;
              return (
                <div
                  key={q.id}
                  onClick={() => handleSelectQueue(q)}
                  className={`cursor-pointer p-4 border rounded-xl flex items-center justify-between transition-colors ${isSelected ? 'bg-indigo-500/5 border-indigo-500/30' : 'bg-slate-950/40 border-slate-850 hover:border-slate-800'}`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <GitBranch className={`w-4 h-4 shrink-0 ${isSelected ? 'text-indigo-400' : 'text-slate-500'}`} />
                    <div className="min-w-0">
                      <span className="text-white text-xs font-bold truncate block">{q.name}</span>
                      <div className="flex items-center space-x-2 text-[10px] text-slate-500 mt-0.5 uppercase font-semibold">
                        <span>Prio: {q.priority}</span>
                        <span>•</span>
                        <span>Limit: {q.concurrencyLimit}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePause(q);
                      }}
                      disabled={isUpdating}
                      className={`p-1.5 rounded-lg border transition-colors ${q.isPaused ? 'bg-rose-500/10 border-rose-500/20 text-rose-450 hover:bg-rose-500/20' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'}`}
                      title={q.isPaused ? 'Resume polling' : 'Pause polling'}
                    >
                      {q.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(q.id);
                      }}
                      className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-550 hover:text-rose-400 transition-colors"
                    >
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create queue form container */}
        <div className="border-t border-slate-800/60 pt-6">
          <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-4">Provision Queue</h4>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Queue Name</label>
                <input
                  type="text"
                  required
                  value={newQueueName}
                  onChange={(e) => setNewQueueName(e.target.value)}
                  placeholder="heavy-computes-channel"
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Priority (1-100)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={priority}
                  onChange={(e) => setPriority(parseInt(e.target.value) || 1)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center space-x-2">
                <label className="text-slate-400 text-xs font-semibold">Concurrency Limit:</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={1000}
                  value={concurrency}
                  onChange={(e) => setConcurrency(parseInt(e.target.value) || 1)}
                  className="w-16 bg-slate-950 border border-slate-850 rounded-lg px-2 py-1 text-center text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2 rounded-xl text-xs active:scale-[0.98] transition-transform disabled:opacity-50 flex items-center space-x-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{isCreating ? 'Provisioning...' : 'Provision Queue'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Details & stats panel */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6 space-y-6">
        <h3 className="text-white font-bold text-sm tracking-tight border-b border-slate-800/60 pb-4">Queue Config & Stats</h3>

        {selectedQueue ? (
          <div className="space-y-6">
            <div>
              <h4 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">Configuration Details</h4>
              <div className="bg-slate-950/40 border border-slate-850 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Queue ID:</span>
                  <span className="font-mono text-slate-400">{selectedQueue.id.substring(0, 18)}...</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Priority Class:</span>
                  <span className="text-white font-bold">{selectedQueue.priority}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Parallel limit:</span>
                  <span className="text-white font-bold">{selectedQueue.concurrencyLimit} workers</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Backoff Policy:</span>
                  <span className="text-indigo-400 font-bold">{selectedQueue.retryPolicy?.name || 'Default Backoff'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Status:</span>
                  <Badge status={selectedQueue.isPaused ? 'PAUSED' : 'ACTIVE'} />
                </div>
              </div>
            </div>

            {/* Statistics */}
            <div>
              <div className="flex items-center space-x-2 text-slate-400 text-xs font-semibold uppercase tracking-wider mb-2">
                <BarChart3 className="w-4 h-4" />
                <span>Running Job Metrics</span>
              </div>

              {!queueStats ? (
                <div className="text-slate-500 text-xs py-8 text-center">Loading statistics...</div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-950/40 border border-slate-850 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-slate-500 uppercase font-semibold">Success Ratio</p>
                      <h4 className="text-lg font-bold text-emerald-400 mt-1">{(queueStats.successRate * 100).toFixed(0)}%</h4>
                    </div>
                    <div className="bg-slate-950/40 border border-slate-850 rounded-xl p-3 text-center">
                      <p className="text-[10px] text-slate-500 uppercase font-semibold">Total Jobs</p>
                      <h4 className="text-lg font-bold text-white mt-1">{queueStats.totalJobs}</h4>
                    </div>
                  </div>

                  {/* Status lists progress */}
                  <div className="bg-slate-950/40 border border-slate-850 rounded-xl p-4 space-y-3 text-xs">
                    {Object.entries(queueStats.jobStatusCounts).map(([status, count]: any) => (
                      <div key={status} className="flex justify-between items-center">
                        <span className="text-slate-500 font-semibold uppercase text-[10px] tracking-wider">{status}</span>
                        <span className="text-slate-200 font-bold">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-slate-500 text-xs py-12 text-center">Select a queue in the list to inspect configurations.</div>
        )}
      </div>
    </div>
  );
};
