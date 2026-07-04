import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import {
  Activity,
  LayoutDashboard,
  Briefcase,
  GitBranch,
  Terminal,
  Cpu,
  Skull,
  Settings,
  LogOut,
  Building,
  User as UserIcon,
  ChevronDown
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activeView: string;
  onViewChange: (view: string) => void;
  user: any;
  onLogout: () => void;
  selectedProjectId: string;
  onProjectChange: (id: string) => void;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  activeView,
  onViewChange,
  user,
  onLogout,
  selectedProjectId,
  onProjectChange,
}) => {
  const [projects, setProjects] = useState<any[]>([]);
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);

  // Sync active workspaces list at bootstrap to allow prompt switcher selections
  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      logger.debug('[Layout] Fetching tenant projects list...');
      const res = await api.get('/api/projects');
      setProjects(res.data.projects);
      
      // Auto-select first project workspace if none is currently selected
      if (res.data.projects.length > 0 && !selectedProjectId) {
        onProjectChange(res.data.projects[0].id);
      }
    } catch (err) {
      logger.error('[Layout] Failed to query projects:', err);
    }
  };

  const navItems = [
    { id: 'dashboard', name: 'Overview', icon: LayoutDashboard },
    { id: 'organizations', name: 'Organizations', icon: Building },
    { id: 'projects', name: 'Projects', icon: Briefcase },
    { id: 'queues', name: 'Queues', icon: GitBranch },
    { id: 'jobs', name: 'Jobs', icon: Terminal },
    { id: 'workers', name: 'Workers', icon: Cpu },
    { id: 'dlq', name: 'Dead Letter Queue', icon: Skull },
    { id: 'logs', name: 'Execution Logs', icon: Terminal },
    { id: 'settings', name: 'Settings', icon: Settings },
  ];

  const currentProjectName = projects.find((p) => p.id === selectedProjectId)?.name || 'Select Workspace';

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Sidebar Navigation Panel */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col z-20 shrink-0">
        <div className="p-6 border-b border-slate-800 flex items-center space-x-3">
          <div className="w-8 h-8 bg-indigo-500/10 border border-indigo-500/20 rounded-lg flex items-center justify-center">
            <Activity className="w-4 h-4 text-indigo-400" />
          </div>
          <span className="font-bold text-white tracking-wide text-sm">Scheduler Engine</span>
        </div>

        {/* Project Selector switcher */}
        <div className="px-4 py-4 border-b border-slate-800 relative">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 px-2">Active Workspace</label>
          <button
            onClick={() => setIsProjectDropdownOpen(!isProjectDropdownOpen)}
            className="w-full flex items-center justify-between bg-slate-950/60 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-white px-3 py-2 rounded-xl text-sm transition-colors"
          >
            <span className="truncate pr-2">{currentProjectName}</span>
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          </button>

          {isProjectDropdownOpen && (
            <div className="absolute left-4 right-4 mt-2 bg-slate-900 border border-slate-800 rounded-xl shadow-xl z-30 max-h-48 overflow-y-auto p-1.5">
              {projects.length === 0 ? (
                <div className="text-xs text-slate-500 px-3 py-2">No projects found. Create one to start.</div>
              ) : (
                projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      onProjectChange(p.id);
                      setIsProjectDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate hover:bg-slate-850 hover:text-white transition-colors ${selectedProjectId === p.id ? 'text-indigo-400 bg-indigo-500/5' : 'text-slate-400'}`}
                  >
                    {p.name}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Sidebar Nav Items List */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id || (item.id === 'dlq' && activeView === 'dlq');
            return (
              <button
                key={item.id}
                onClick={() => onViewChange(item.id)}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${isActive ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/10' : 'text-slate-400 hover:bg-slate-850 hover:text-white'}`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        {/* User context footer */}
        <div className="p-4 border-t border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-8 h-8 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user?.firstName} {user?.lastName}</p>
              <p className="text-[10px] text-slate-500 uppercase font-semibold">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-450 hover:text-rose-400 transition-colors"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Glow backgrounds */}
        <div className="absolute top-[5%] right-[10%] w-[40%] h-[40%] rounded-full bg-indigo-500/5 blur-[100px] pointer-events-none"></div>

        <header className="h-16 border-b border-slate-850 flex items-center px-8 justify-between shrink-0 bg-slate-950/80 backdrop-blur-md sticky top-0 z-10">
          <h2 className="font-bold text-white text-lg tracking-tight">
            {navItems.find((n) => n.id === activeView)?.name || 'Dashboard'}
          </h2>
          <div className="flex items-center space-x-3 text-xs text-slate-500 font-semibold bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-full">
            <Building className="w-3.5 h-3.5" />
            <span>Organization Key: {user?.organizationId}</span>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8 relative z-10">
          {children}
        </div>
      </main>
    </div>
  );
};
