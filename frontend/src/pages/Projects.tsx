import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { TableSkeleton } from '../components/LoadingSkeleton';
import { Briefcase, Plus, Trash, CheckCircle } from 'lucide-react';

interface ProjectsProps {
  onProjectChange: (id: string) => void;
  selectedProjectId: string;
}

export const Projects: React.FC<ProjectsProps> = ({ onProjectChange, selectedProjectId }) => {
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newProjectName, setNewProjectName] = useState('');
  
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  // Fetch workspaces list on startup
  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      logger.debug('[Projects] Querying workspace projects...');
      const res = await api.get('/api/projects');
      setProjects(res.data.projects);
    } catch (err) {
      logger.error('[Projects] Failed to load projects list:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    setIsCreating(true);
    setError('');

    try {
      logger.info(`[Projects] Creating project workspace: ${newProjectName}`);
      const res = await api.post('/api/projects', { name: newProjectName });
      setProjects([...projects, res.data.project]);
      setNewProjectName('');
      
      // Auto select the new project if none selected
      if (!selectedProjectId) {
        onProjectChange(res.data.project.id);
      }
    } catch (err: any) {
      logger.error('[Projects] Failed to register project:', err);
      setError('Failed to create new project workspace');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this project? All associated queues and jobs will be purged.')) return;

    try {
      logger.info(`[Projects] Deleting project: ${id}`);
      await api.delete(`/api/projects/${id}`);
      setProjects(projects.filter((p) => p.id !== id));
      
      // Clear selection if deleted project was selected
      if (selectedProjectId === id) {
        onProjectChange('');
      }
    } catch (err) {
      logger.error('[Projects] Project deletion failed:', err);
      setError('Failed to delete project');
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

      {/* Creation form banner */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
        <h3 className="text-white font-bold text-sm tracking-tight mb-4">Create Project Workspace</h3>
        <form onSubmit={handleCreate} className="flex gap-4">
          <input
            type="text"
            required
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            placeholder="e.g. Production Jobs Manager"
            className="flex-1 bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={isCreating}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2 rounded-xl text-xs active:scale-[0.98] transition-transform disabled:opacity-50 flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{isCreating ? 'Creating...' : 'Create Project'}</span>
          </button>
        </form>
      </div>

      {/* Workspaces list grid */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
        <h3 className="text-white font-bold text-sm tracking-tight mb-6">Workspace Listing</h3>

        {projects.length === 0 ? (
          <div className="text-slate-500 text-xs py-8 text-center">No projects found. Create one above to get started.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {projects.map((p) => {
              const isSelected = selectedProjectId === p.id;
              return (
                <div
                  key={p.id}
                  className={`border rounded-2xl p-6 flex flex-col justify-between transition-colors ${isSelected ? 'bg-indigo-500/5 border-indigo-500/30' : 'bg-slate-950/40 border-slate-850 hover:border-slate-800'}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${isSelected ? 'bg-indigo-500/10 border-indigo-500/25 text-indigo-400' : 'bg-slate-900 border-slate-800 text-slate-400'}`}>
                        <Briefcase className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-white font-bold text-sm truncate">{p.name}</h4>
                        <p className="text-[10px] text-slate-500 truncate mt-0.5">UUID ID: {p.id}</p>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="flex items-center space-x-1 text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20">
                        <CheckCircle className="w-3 h-3" />
                        <span>Active</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-800/60 mt-6 pt-4">
                    <button
                      onClick={() => onProjectChange(p.id)}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-xl transition-colors ${isSelected ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 cursor-default' : 'bg-slate-900 hover:bg-slate-850 text-slate-350 hover:text-white border border-slate-800'}`}
                    >
                      {isSelected ? 'Active Workspace' : 'Select Workspace'}
                    </button>
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 hover:bg-slate-850 rounded-lg text-slate-500 hover:text-rose-400 transition-colors"
                      title="Delete Project"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
