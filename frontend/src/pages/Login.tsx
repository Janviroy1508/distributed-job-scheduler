import React, { useState } from 'react';
import api from '../utils/api';
import { logger } from '../utils/logger';
import { Activity, Shield, Building, Mail, Lock, User } from 'lucide-react';

interface LoginProps {
  onLoginSuccess: (token: string, user: any) => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [orgId, setOrgId] = useState('');
  const [joinType, setJoinType] = useState<'create' | 'join'>('create');
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Submit forms to register accounts or sign in sessions
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      if (isRegister) {
        logger.debug('[Login] Submitting registration details...');
        const payload: any = {
          email,
          password,
          firstName,
          lastName,
        };

        if (joinType === 'create') {
          payload.organizationName = orgName;
        } else {
          payload.organizationId = orgId;
        }

        const res = await api.post('/api/auth/register', payload);
        const { token, user } = res.data;
        
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        
        onLoginSuccess(token, user);
      } else {
        logger.debug('[Login] Submitting sign-in request...');
        const res = await api.post('/api/auth/login', { email, password });
        const { token, user } = res.data;
        
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        
        onLoginSuccess(token, user);
      }
    } catch (err: any) {
      logger.error('[Login] Form submission failed:', err);
      setError(
        err.response?.data?.message || 
        err.response?.data?.details?.[0]?.message || 
        'An error occurred. Please check your credentials.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 relative overflow-hidden">
      {/* Decorative gradient glow elements to give a premium aesthetic */}
      <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-violet-500/10 blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-8 shadow-2xl relative z-10">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-center mb-3">
            <Activity className="w-6 h-6 text-indigo-400 animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            {isRegister ? 'Create an Account' : 'Welcome Back'}
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            {isRegister ? 'Set up your tenant space and join' : 'Sign in to monitor background tasks'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1.5">First Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="John"
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500/80 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1.5">Last Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Doe"
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500/80 transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500/80 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1.5">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500/80 transition-colors"
              />
            </div>
          </div>

          {isRegister && (
            <div className="space-y-3 pt-2">
              <div className="flex border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => setJoinType('create')}
                  className={`flex-1 pb-2 text-center text-xs font-semibold uppercase tracking-wider ${joinType === 'create' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-500'}`}
                >
                  Create Organization
                </button>
                <button
                  type="button"
                  onClick={() => setJoinType('join')}
                  className={`flex-1 pb-2 text-center text-xs font-semibold uppercase tracking-wider ${joinType === 'join' ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-500'}`}
                >
                  Join via Key
                </button>
              </div>

              {joinType === 'create' ? (
                <div>
                  <label className="block text-slate-400 text-xs font-semibold uppercase mb-1.5">Organization Name</label>
                  <div className="relative">
                    <Building className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="Acme Job Runners"
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500/80 transition-colors"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-slate-400 text-xs font-semibold uppercase mb-1.5">Organization UUID Key</label>
                  <div className="relative">
                    <Shield className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={orgId}
                      onChange={(e) => setOrgId(e.target.value)}
                      placeholder="f8e7d6c5-b4a3-..."
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500/80 transition-colors"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl py-3 px-4 shadow-lg shadow-indigo-650/20 active:scale-[0.98] transition-transform duration-100 disabled:opacity-50 disabled:cursor-not-allowed mt-4 flex items-center justify-center space-x-2"
          >
            {isLoading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
            ) : (
              <span>{isRegister ? 'Register & Sign In' : 'Sign In'}</span>
            )}
          </button>
        </form>

        <div className="mt-8 text-center text-sm border-t border-slate-800/60 pt-6">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="text-indigo-400 hover:text-indigo-300 font-semibold"
          >
            {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register"}
          </button>
        </div>
      </div>
    </div>
  );
};
