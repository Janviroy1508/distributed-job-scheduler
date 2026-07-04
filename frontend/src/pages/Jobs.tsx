import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { Badge } from '../components/Badge';
import { 
  Search, 
  Plus, 
  XCircle, 
  ChevronLeft, 
  ChevronRight,
  Eye,
  Calendar
} from 'lucide-react';

interface JobsProps {
  projectId: string;
}

export const Jobs: React.FC<JobsProps> = ({ projectId }) => {
  const [jobs, setJobs] = useState<any[]>([]);
  const [queues, setQueues] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<any>(null);

  // Search & Filter controls
  const [statusFilter, setStatusFilter] = useState('');
  const [queueFilter, setQueueFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  // Create Job States
  const [isCreatingOpen, setIsCreatingOpen] = useState(false);
  const [targetQueueId, setTargetQueueId] = useState('');
  const [taskName, setTaskName] = useState('Email Delivery');
  const [priority, setPriority] = useState(1);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [jobStyle, setJobStyle] = useState<'immediate' | 'delayed' | 'scheduled'>('immediate');
  const [delayMs, setDelayMs] = useState(5000);
  const [scheduledAt, setScheduledAt] = useState('');
  const [payloadJson, setPayloadJson] = useState('{\n  "recipient": "hello@test.com",\n  "subject": "System Warning"\n}');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Refresh lists when toggling filters or page numbers
  useEffect(() => {
    fetchJobsAndQueues();
  }, [projectId, queueFilter, statusFilter, page]);

  const fetchJobsAndQueues = async () => {
    try {
      logger.debug('[Jobs] Loading queues and active job lists...');
      const qRes = await api.get(`/api/queues?projectId=${projectId}`);
      setQueues(qRes.data.queues);

      // Select default queue for creation form
      if (qRes.data.queues.length > 0 && !targetQueueId) {
        setTargetQueueId(qRes.data.queues[0].id);
      }

      // Build search URL
      const skip = (page - 1) * limit;
      let url = `/api/jobs?projectId=${projectId}&skip=${skip}&limit=${limit}`;
      if (queueFilter) url += `&queueId=${queueFilter}`;
      if (statusFilter) url += `&status=${statusFilter}`;
      if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;

      const jobsRes = await api.get(url);
      setJobs(jobsRes.data.jobs);
    } catch (err) {
      logger.error('[Jobs] Failed to load data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchJobsAndQueues();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      logger.info(`[Jobs] Enqueuing new task under queue: ${targetQueueId}`);
      let parsedPayload: any = {};
      try {
        parsedPayload = JSON.parse(payloadJson);
      } catch {
        throw new Error('Payload contains invalid JSON formatting');
      }

      parsedPayload.taskName = taskName;

      const payload: any = {
        queueId: targetQueueId,
        payload: parsedPayload,
        priority,
        maxAttempts,
      };

      if (jobStyle === 'delayed') {
        payload.delayMs = delayMs;
      } else if (jobStyle === 'scheduled') {
        if (!scheduledAt) throw new Error('Scheduled date must be set');
        payload.runAt = new Date(scheduledAt).toISOString();
      }

      await api.post('/api/jobs', payload);
      setIsCreatingOpen(false);
      setPage(1);
      fetchJobsAndQueues();
    } catch (err: any) {
      logger.error('[Jobs] Queue failed:', err);
      setError(err.message || err.response?.data?.message || 'Failed to enqueue task');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this pending job?')) return;
    try {
      logger.info(`[Jobs] Cancelling job ID: ${id}`);
      await api.post(`/api/jobs/${id}/cancel`);
      fetchJobsAndQueues();
      setSelectedJob(null);
    } catch (err) {
      logger.error('[Jobs] Cancel failed:', err);
    }
  };

  // Pre-fill creation payloads based on typical simulation structures
  const handleTaskTypeChange = (type: string) => {
    setTaskName(type);
    if (type === 'Email Delivery') {
      setPayloadJson('{\n  "recipient": "hello@test.com",\n  "subject": "System Notification",\n  "details": "Mail simulation"\n}');
    } else if (type === 'API Request') {
      setPayloadJson('{\n  "webhookUrl": "https://api.example.com/callback",\n  "method": "POST",\n  "details": "Webhooks simulator"\n}');
    } else if (type === 'Image Processing') {
      setPayloadJson('{\n  "sourceUrl": "https://images.example.com/12.jpg",\n  "actions": ["compress", "resize"],\n  "details": "Compressor simulation"\n}');
    } else if (type === 'Report Generation') {
      setPayloadJson('{\n  "reportType": "audit-annual",\n  "exportFormat": "PDF",\n  "details": "Document compiler"\n}');
    }
  };

  if (isLoading) {
    return <TableSkeleton rows={6} />;
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* Filter and Actions Bar */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex w-full md:w-auto flex-1 max-w-md relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search payload keywords..."
            className="w-full bg-slate-950 border border-slate-850 rounded-xl py-2 pl-9 pr-4 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
        </form>

        <div className="flex flex-wrap gap-3 items-center w-full md:w-auto">
          {/* Queue Filter */}
          <select
            value={queueFilter}
            onChange={(e) => {
              setQueueFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-350 focus:outline-none"
          >
            <option value="">All Queues</option>
            {queues.map((q) => (
              <option key={q.id} value={q.id}>{q.name}</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-350 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="QUEUED">Queued</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="CLAIMED">Claimed</option>
            <option value="RUNNING">Running</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <button
            onClick={() => setIsCreatingOpen(true)}
            className="ml-auto bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 active:scale-[0.98] transition-transform"
          >
            <Plus className="w-4 h-4" />
            <span>Enqueue Job</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Jobs list & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Jobs list */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6 lg:col-span-2 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-850 text-slate-500 uppercase font-semibold">
                  <th className="pb-3 pl-2">Job Type</th>
                  <th className="pb-3">Queue</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Attempts</th>
                  <th className="pb-3">Run At</th>
                  <th className="pb-3 text-right pr-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">No jobs matching criteria found.</td>
                  </tr>
                ) : (
                  jobs.map((job) => (
                    <tr key={job.id} className="text-slate-300 hover:bg-slate-850/10 transition-colors">
                      <td className="py-3.5 pl-2 font-bold text-white">{(job.payload as any)?.taskName || 'Custom'}</td>
                      <td className="py-3.5 text-slate-400">{job.queue.name}</td>
                      <td className="py-3.5"><Badge status={job.status} /></td>
                      <td className="py-3.5 text-slate-450">{job.attemptsCount} / {job.maxAttempts}</td>
                      <td className="py-3.5 text-slate-450 text-[10px]">{new Date(job.runAt).toLocaleString()}</td>
                      <td className="py-3.5 text-right pr-2">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => setSelectedJob(job)}
                            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
                            title="Inspect Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {(job.status === 'QUEUED' || job.status === 'SCHEDULED') && (
                            <button
                              onClick={() => handleCancel(job.id)}
                              className="p-1.5 hover:bg-slate-850 rounded-lg text-slate-550 hover:text-rose-450"
                              title="Cancel Job"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination controls */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-800/60">
            <span className="text-[11px] text-slate-500 font-semibold">Page {page}</span>
            <div className="flex items-center space-x-2">
              <button
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 bg-slate-950 border border-slate-850 hover:border-slate-700 text-slate-400 rounded-lg disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={jobs.length < limit}
                onClick={() => setPage(page + 1)}
                className="p-1.5 bg-slate-950 border border-slate-850 hover:border-slate-700 text-slate-400 rounded-lg disabled:opacity-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Selected Job Drawer */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
          <h3 className="text-white font-bold text-sm tracking-tight border-b border-slate-800/60 pb-4">Job Details</h3>
          {selectedJob ? (
            <div className="space-y-6 pt-2 text-xs">
              <div className="space-y-3 bg-slate-950/40 border border-slate-850 rounded-xl p-4">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Job ID:</span>
                  <span className="font-mono text-slate-300">{selectedJob.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Status:</span>
                  <Badge status={selectedJob.status} />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Attempts:</span>
                  <span className="text-white font-bold">{selectedJob.attemptsCount} / {selectedJob.maxAttempts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-semibold">Priority:</span>
                  <span className="text-white font-bold">{selectedJob.priority}</span>
                </div>
                {selectedJob.claimedByWorkerId && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-semibold">Worker Node:</span>
                    <span className="text-indigo-400 font-semibold truncate max-w-[140px]">{selectedJob.claimedByWorkerId}</span>
                  </div>
                )}
              </div>

              {/* JSON Payload viewer */}
              <div>
                <h4 className="text-slate-450 font-bold uppercase text-[10px] tracking-wider mb-2">JSON Payload Parameters</h4>
                <pre className="w-full bg-slate-950 border border-slate-850 rounded-xl p-4 text-[10px] font-mono text-slate-350 overflow-x-auto max-h-40 leading-relaxed">
                  {JSON.stringify(selectedJob.payload, null, 2)}
                </pre>
              </div>

              {/* Log Executions */}
              <div>
                <h4 className="text-slate-450 font-bold uppercase text-[10px] tracking-wider mb-3">Execution Attempt Logs</h4>
                {selectedJob.executions && selectedJob.executions.length === 0 ? (
                  <div className="text-slate-550 py-4 text-center">No runs recorded yet.</div>
                ) : (
                  <div className="space-y-3 relative before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                    {selectedJob.executions?.map((exec: any) => (
                      <div key={exec.id} className="pl-6 relative">
                        <div className="absolute left-[3px] top-1.5 w-2 h-2 rounded-full bg-indigo-500"></div>
                        <div className="bg-slate-950/40 border border-slate-850 rounded-xl p-3">
                          <div className="flex justify-between items-center text-[10px] font-semibold">
                            <span className="text-slate-200">Attempt #{exec.attemptNumber}</span>
                            <Badge status={exec.status} />
                          </div>
                          {exec.errorMessage && (
                            <p className="text-rose-400 mt-2 leading-relaxed text-[10px] bg-rose-500/5 p-2 rounded-lg border border-rose-500/10">{exec.errorMessage}</p>
                          )}
                          <div className="flex justify-between text-[9px] text-slate-500 mt-2.5">
                            <span>Duration: {exec.durationMs ? `${(exec.durationMs / 1000).toFixed(2)}s` : 'N/A'}</span>
                            <span>{new Date(exec.startedAt).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-slate-500 text-xs py-12 text-center">Select a job from list to inspect runtime variables.</div>
          )}
        </div>
      </div>

      {/* Creation Modal */}
      {isCreatingOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 z-40">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800/60 pb-3">
              <h3 className="text-white font-bold text-sm tracking-tight">Enqueue Job Request</h3>
              <button
                onClick={() => setIsCreatingOpen(false)}
                className="text-slate-500 hover:text-white"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Target Queue</label>
                  <select
                    value={targetQueueId}
                    onChange={(e) => setTargetQueueId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-white focus:outline-none"
                  >
                    {queues.map((q) => (
                      <option key={q.id} value={q.id}>{q.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Task Type</label>
                  <select
                    value={taskName}
                    onChange={(e) => handleTaskTypeChange(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-white focus:outline-none"
                  >
                    <option value="Email Delivery">Email Delivery</option>
                    <option value="API Request">API Request</option>
                    <option value="Image Processing">Image Processing</option>
                    <option value="Report Generation">Report Generation</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Priority (1-100)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={priority}
                    onChange={(e) => setPriority(parseInt(e.target.value) || 1)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Max Attempts (1-10)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(parseInt(e.target.value) || 3)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Schedule options */}
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-2">Scheduling Policy</label>
                <div className="flex gap-4 p-3 bg-slate-950 border border-slate-850 rounded-xl">
                  <label className="flex items-center space-x-2 cursor-pointer text-slate-350">
                    <input
                      type="radio"
                      checked={jobStyle === 'immediate'}
                      onChange={() => setJobStyle('immediate')}
                      className="accent-indigo-650"
                    />
                    <span>Immediate</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer text-slate-350">
                    <input
                      type="radio"
                      checked={jobStyle === 'delayed'}
                      onChange={() => setJobStyle('delayed')}
                      className="accent-indigo-650"
                    />
                    <span>Delayed</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer text-slate-350">
                    <input
                      type="radio"
                      checked={jobStyle === 'scheduled'}
                      onChange={() => setJobStyle('scheduled')}
                      className="accent-indigo-650"
                    />
                    <span>Scheduled</span>
                  </label>
                </div>
              </div>

              {jobStyle === 'delayed' && (
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Delay Duration (ms)</label>
                  <input
                    type="number"
                    min={0}
                    value={delayMs}
                    onChange={(e) => setDelayMs(parseInt(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-white focus:outline-none"
                  />
                </div>
              )}

              {jobStyle === 'scheduled' && (
                <div>
                  <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Execute At (Date/Time)</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                    <input
                      type="datetime-local"
                      required
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl py-2 pl-9 pr-4 text-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* JSON editor */}
              <div>
                <label className="block text-slate-500 text-[10px] uppercase font-semibold mb-1.5">Payload Arguments (JSON)</label>
                <textarea
                  rows={4}
                  value={payloadJson}
                  onChange={(e) => setPayloadJson(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl p-3 font-mono text-[11px] text-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800/60">
                <button
                  type="button"
                  onClick={() => setIsCreatingOpen(false)}
                  className="px-4 py-2 border border-slate-800 rounded-xl hover:bg-slate-850 hover:text-white text-slate-400 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl font-semibold disabled:opacity-50"
                >
                  {isSubmitting ? 'Enqueueing...' : 'Enqueue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
