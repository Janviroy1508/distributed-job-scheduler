import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { Building, Pencil, Check, X } from 'lucide-react';

interface OrganizationsProps {
  user: any;
}

export const Organizations: React.FC<OrganizationsProps> = ({ user }) => {
  const [org, setOrg] = useState<any>(null);
  const [allOrgs, setAllOrgs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  // Query organization configurations based on user permissions
  useEffect(() => {
    fetchOrgDetails();
  }, []);

  const fetchOrgDetails = async () => {
    try {
      logger.debug('[Organizations] Fetching user organization profile...');
      const res = await api.get(`/api/organizations/${user.organizationId}`);
      setOrg(res.data.organization);
      setEditName(res.data.organization.name);

      // If user is ADMIN, they are allowed to fetch all organizations in the system
      if (isAdmin) {
        logger.debug('[Organizations] Admin detected. Querying all system organizations...');
        const allRes = await api.get('/api/organizations');
        setAllOrgs(allRes.data.organizations);
      }
    } catch (err) {
      logger.error('[Organizations] Failed to load organization:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!editName.trim()) return;
    setIsUpdating(true);
    setError('');

    try {
      logger.info(`[Organizations] Renaming organization to: ${editName}`);
      const res = await api.put(`/api/organizations/${user.organizationId}`, { name: editName });
      setOrg(res.data.organization);
      setIsEditing(false);
      
      // Sync list
      if (isAdmin) {
        const allRes = await api.get('/api/organizations');
        setAllOrgs(allRes.data.organizations);
      }
    } catch (err: any) {
      logger.error('[Organizations] Rename failed:', err);
      setError('Failed to update organization name');
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return <TableSkeleton rows={4} />;
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* Current Tenant Block */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
        <h3 className="text-white font-bold text-sm tracking-tight mb-6">Current Organization</h3>
        
        <div className="flex items-center justify-between p-6 bg-slate-950/60 border border-slate-850 rounded-xl">
          <div className="flex items-center space-x-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
              <Building className="w-5 h-5" />
            </div>
            {isEditing ? (
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={handleUpdate}
                  disabled={isUpdating}
                  className="p-2 hover:bg-slate-800 rounded-lg text-emerald-400"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setEditName(org?.name || '');
                  }}
                  className="p-2 hover:bg-slate-800 rounded-lg text-rose-450"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="min-w-0">
                <h4 className="text-white font-bold text-base truncate">{org?.name}</h4>
                <p className="text-xs text-slate-500 truncate mt-0.5">UUID ID: {org?.id}</p>
              </div>
            )}
          </div>
          {isAdmin && !isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-850 border border-slate-850 text-slate-350 hover:text-white px-3 py-2 rounded-xl text-xs transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Rename Profile</span>
            </button>
          )}
        </div>
      </div>

      {/* System Admin Organizations Registry List */}
      {isAdmin && (
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
          <h3 className="text-white font-bold text-sm tracking-tight mb-6">Global Organization Directory</h3>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 uppercase font-semibold">
                  <th className="pb-3 pl-2">Name</th>
                  <th className="pb-3">Organization UUID</th>
                  <th className="pb-3">Registered At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {allOrgs.map((o) => (
                  <tr key={o.id} className="text-slate-300 hover:bg-slate-850/20 transition-colors">
                    <td className="py-4 pl-2 font-semibold text-white">{o.name}</td>
                    <td className="py-4 font-mono text-slate-500">{o.id}</td>
                    <td className="py-4 text-slate-400">{new Date(o.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
