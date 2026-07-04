import React from 'react';
import { User, Moon, Settings as SettingsIcon } from 'lucide-react';

interface SettingsProps {
  user: any;
}

export const Settings: React.FC<SettingsProps> = ({ user }) => {
  return (
    <div className="max-w-3xl space-y-6">
      {/* Profile Section */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
        <div className="flex items-center space-x-3 mb-6 border-b border-slate-800 pb-4">
          <User className="w-5 h-5 text-indigo-400" />
          <h3 className="text-white font-bold text-sm tracking-tight">User Account Profile</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Full Name</label>
            <div className="bg-slate-950/60 border border-slate-850 rounded-xl px-4 py-3 text-slate-200">
              {user?.firstName} {user?.lastName}
            </div>
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Email Address</label>
            <div className="bg-slate-950/60 border border-slate-850 rounded-xl px-4 py-3 text-slate-200">
              {user?.email}
            </div>
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Role Permissions</label>
            <div className="bg-slate-950/60 border border-slate-850 rounded-xl px-4 py-3 text-indigo-400 font-semibold">
              {user?.role}
            </div>
          </div>
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Organization Key (Tenant UUID)</label>
            <div className="bg-slate-950/60 border border-slate-850 rounded-xl px-4 py-3 font-mono text-slate-400">
              {user?.organizationId}
            </div>
          </div>
        </div>
      </div>

      {/* System Configurations */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
        <div className="flex items-center space-x-3 mb-6 border-b border-slate-800 pb-4">
          <SettingsIcon className="w-5 h-5 text-indigo-400" />
          <h3 className="text-white font-bold text-sm tracking-tight">Scheduler Configurations</h3>
        </div>

        <div className="space-y-4 text-xs">
          <div className="flex justify-between items-center p-4 bg-slate-950/40 border border-slate-850 rounded-xl">
            <div>
              <p className="text-white font-bold">Worker Polling Frequency</p>
              <p className="text-slate-500 text-[10px] mt-0.5">Frequency at which active daemons check PostgreSQL for ready rows.</p>
            </div>
            <span className="font-mono text-indigo-400 font-bold">1000 ms</span>
          </div>

          <div className="flex justify-between items-center p-4 bg-slate-950/40 border border-slate-850 rounded-xl">
            <div>
              <p className="text-white font-bold">Worker Heartbeat Timeout</p>
              <p className="text-slate-500 text-[10px] mt-0.5">Threshold before the Reaper flags worker offline and claims orphaned tasks.</p>
            </div>
            <span className="font-mono text-indigo-400 font-bold">15 seconds</span>
          </div>

          <div className="flex justify-between items-center p-4 bg-slate-950/40 border border-slate-850 rounded-xl">
            <div>
              <p className="text-white font-bold">Cron Scanning Loop</p>
              <p className="text-slate-500 text-[10px] mt-0.5">Interval at which recurring patterns are mapped and spawned.</p>
            </div>
            <span className="font-mono text-indigo-400 font-bold">5 seconds</span>
          </div>
        </div>
      </div>

      {/* Theme Settings */}
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6">
        <div className="flex items-center space-x-3 mb-6 border-b border-slate-800 pb-4">
          <Moon className="w-5 h-5 text-indigo-400" />
          <h3 className="text-white font-bold text-sm tracking-tight">Theme Preferences</h3>
        </div>

        <div className="flex justify-between items-center text-xs p-4 bg-slate-950/40 border border-slate-850 rounded-xl">
          <div>
            <p className="text-white font-bold">Active Theme</p>
            <p className="text-slate-500 text-[10px] mt-0.5">Display UI elements in sleek dark mode coordinates.</p>
          </div>
          <span className="bg-indigo-600 text-white font-bold px-3 py-1.5 rounded-lg">Dark Mode Only</span>
        </div>
      </div>
    </div>
  );
};
