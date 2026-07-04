import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { Trash, RefreshCw, Eye, Skull } from 'lucide-react';

export const DeadLetterQueue: React.FC = () => {
  const [dlqItems, setDlqItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  
  const [isActioning, setIsActioning] = useState(false);
  const [error, setError] = useState('');

  // Sync DLQ items list on mounting
  useEffect(() => {
    fetchDlqItems();
  }, []);

  const fetchDlqItems = async () => {
    try {
      logger.debug('[DLQ] Querying dead letter queue records...');
      const res = await api.get('/api/dlq');
      setDlqItems(res.data.dlqItems);
    } catch (err) {
      logger.error('[DLQ] Failed to fetch items:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReplay = async (id: string) => {
    setIsActioning(true);
    setError('');
    try {
      logger.info(`[DLQ] Triggering replay for DLQ item: ${id}`);
      await api.post(`/api/dlq/${id}/replay`);
      setDlqItems(dlqItems.filter((item) => item.id !== id));
      setSelectedItem(null);
    } catch (err: any) {
      logger.error('[DLQ] Replay action failed:', err);
      setError('Failed to replay DLQ job');
    } finally {
      setIsActioning(false);
    }
  };

  const handleDiscard = async (id: string) => {
    if (!confirm('Are you sure you want to discard this DLQ item permanently?')) return;
    setIsActioning(true);
    setError('');
    try {
      logger.info(`[DLQ] Discarding DLQ item: ${id}`);
      await api.delete(`/api/dlq/${id}`);
      setDlqItems(dlqItems.filter((item) => item.id !== id));
      setSelectedItem(null);
    } catch (err: any) {
      logger.error('[DLQ] Discard action failed:', err);
      setError('Failed to discard DLQ job');
    } finally {
      setIsActioning(false);
    }
  };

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

      {/* DLQ List Table */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6 lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-850 pb-4">
          <div className="flex items-center space-x-2 text-rose-400">
            <Skull className="w-5 h-5" />
            <h3 className="text-white font-bold text-sm tracking-tight">Dead Letter Queue</h3>
          </div>
          <span className="text-xs text-slate-500 font-semibold">{dlqItems.length} failing jobs</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-850 text-slate-500 uppercase font-semibold">
                <th className="pb-3 pl-2">Job Type</th>
                <th className="pb-3">Queue</th>
                <th className="pb-3">Error Snippet</th>
                <th className="pb-3">Failed At</th>
                <th className="pb-3 text-right pr-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-850">
              {dlqItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">No dead lettered tasks found.</td>
                </tr>
              ) : (
                dlqItems.map((item) => (
                  <tr key={item.id} className="text-slate-300 hover:bg-slate-850/10 transition-colors">
                    <td className="py-4 pl-2 font-bold text-white">{(item.payload as any)?.taskName || 'Custom'}</td>
                    <td className="py-4 text-slate-400">{item.queue.name}</td>
                    <td className="py-4 text-rose-400/85 truncate max-w-[180px]">{item.errorMessage}</td>
                    <td className="py-4 text-slate-500 text-[10px]">{new Date(item.createdAt).toLocaleString()}</td>
                    <td className="py-4 text-right pr-2">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="p-1.5 hover:bg-slate-850 rounded-lg text-slate-400 hover:text-white"
                          title="Inspect Error"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleReplay(item.id)}
                          disabled={isActioning}
                          className="p-1.5 hover:bg-slate-850 rounded-lg text-emerald-450 hover:text-emerald-400"
                          title="Replay/Retry"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDiscard(item.id)}
                          disabled={isActioning}
                          className="p-1.5 hover:bg-slate-850 rounded-lg text-slate-550 hover:text-rose-450"
                          title="Discard Permanently"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DLQ Details Inspector */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
        <h3 className="text-white font-bold text-sm tracking-tight border-b border-slate-800/60 pb-4">Error Diagnostics</h3>
        {selectedItem ? (
          <div className="space-y-6 pt-2 text-xs">
            <div className="space-y-3 bg-slate-950/40 border border-slate-850 rounded-xl p-4">
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">DLQ ID:</span>
                <span className="font-mono text-slate-350">{selectedItem.id.substring(0, 18)}...</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Attempts run:</span>
                <span className="text-white font-bold">{selectedItem.attemptsCount} failures</span>
              </div>
            </div>

            <div>
              <h4 className="text-slate-450 font-bold uppercase text-[10px] tracking-wider mb-2">Error Message Details</h4>
              <div className="p-4 bg-rose-500/5 border border-rose-500/10 text-rose-400 font-mono text-[10px] leading-relaxed rounded-xl">
                {selectedItem.errorMessage}
              </div>
            </div>

            <div>
              <h4 className="text-slate-450 font-bold uppercase text-[10px] tracking-wider mb-2">Original JSON Payload</h4>
              <pre className="w-full bg-slate-950 border border-slate-850 rounded-xl p-4 text-[10px] font-mono text-slate-350 overflow-x-auto max-h-40 leading-relaxed">
                {JSON.stringify(selectedItem.payload, null, 2)}
              </pre>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => handleReplay(selectedItem.id)}
                disabled={isActioning}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2 rounded-xl text-center active:scale-[0.98] transition-transform flex items-center justify-center space-x-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Replay Job</span>
              </button>
              <button
                onClick={() => handleDiscard(selectedItem.id)}
                disabled={isActioning}
                className="flex-1 bg-slate-950 border border-slate-850 hover:bg-slate-850 text-slate-400 hover:text-white font-semibold py-2 rounded-xl text-center active:scale-[0.98] transition-transform flex items-center justify-center space-x-1.5"
              >
                <Trash className="w-3.5 h-3.5" />
                <span>Discard</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-slate-500 text-xs py-12 text-center">Select an item from the DLQ list to inspect error traces.</div>
        )}
      </div>
    </div>
  );
};
