"use client";

import { useState } from 'react';
import { Lock } from 'lucide-react';

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      if (res.ok) {
        const data = await res.json();
        window.location.href = data.role === 'LEADS' ? '/admin/leads' : '/admin';
      } else {
        const data = await res.json();
        setError(data.message || 'Invalid credentials');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-d2c-navy flex flex-col justify-center items-center p-4">
      <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-d2c-royal/10 rounded-xl flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-d2c-royal" />
          </div>
          <h1 className="text-2xl font-sora font-bold text-d2c-navy">Admin Access</h1>
          <p className="text-sm text-d2c-muted mt-1">Direct2Campus Control Panel</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="admin-username" className="block text-sm font-semibold text-d2c-navy mb-2">Email or username</label>
            <input 
              type="text"
              id="admin-username"
              autoComplete="username"
              required
              value={username}
              onChange={e => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none text-d2c-navy"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="block text-sm font-semibold text-d2c-navy mb-2">Password</label>
            <input 
              type="password"
              id="admin-password"
              autoComplete="current-password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-d2c-royal focus:ring-2 focus:ring-d2c-royal/20 outline-none text-d2c-navy"
            />
          </div>

          {error && <p className="text-red-500 text-sm font-medium">{error}</p>}

          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-d2c-royal hover:bg-d2c-navy text-white font-bold py-3 rounded-xl transition-colors disabled:opacity-50 shadow-md"
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
