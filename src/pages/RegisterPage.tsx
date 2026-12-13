import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { auth } from '../lib/firebase';
import { hasAdminAccess } from '../shared/adminAuth';
import {
  buildLoginRedirectUrl,
  consumePostAuthDestination,
  extractRedirectQueryParam,
  extractStateFromPath,
  sanitizeInternalRedirectPath,
} from '../shared/authRedirect';
import { BrandLogo } from '../components/BrandLogo';
import { CampusImage } from '../components/CampusImage';
import { PublicLayout } from '../components/PublicLayout';

export function RegisterPage() {
  const { register } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const stateFrom = extractStateFromPath(location.state);
  const queryFrom = extractRedirectQueryParam(location.search);
  const preservedTarget =
    sanitizeInternalRedirectPath(stateFrom, { allowAdmin: true }) ??
    sanitizeInternalRedirectPath(queryFrom, { allowAdmin: true });

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await register(fullName.trim(), email.trim(), password);
      const allowAdmin = hasAdminAccess(profile, auth.currentUser);
      const destination = consumePostAuthDestination({
        search: location.search,
        stateFrom,
        allowAdmin,
      });
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="relative min-h-[calc(100vh-140px)] flex items-center justify-center py-12 px-4">
        <div className="absolute inset-0 overflow-hidden">
          <CampusImage className="w-full h-full object-cover opacity-20 dark:opacity-15" />
          <div className="absolute inset-0 bg-[#FAF9F6]/88 dark:bg-[#111214]/90" />
        </div>

        <div className="relative w-full max-w-md bg-white dark:bg-[#18191E] rounded-2xl border border-[#E7E0D4] dark:border-[#2E3036] shadow-lg p-6 sm:p-8">
          <div className="flex flex-col items-center text-center mb-6">
            <BrandLogo />
            <h1 className="font-display text-2xl font-bold text-[#252525] dark:text-[#F4EFE6] mt-5">
              Create Your Account
            </h1>
            <p className="text-sm text-[#252525]/70 dark:text-[#B8B2A6] mt-1">
              Join SAU Tayari for smart entry test preparation
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#252525]/45 dark:text-[#8E897E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32] dark:focus:outline-[#F5B51F]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#252525]/45 dark:text-[#8E897E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32] dark:focus:outline-[#F5B51F]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-pass" className="block text-sm font-medium text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#252525]/45 dark:text-[#8E897E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32] dark:focus:outline-[#F5B51F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#252525]/55 dark:text-[#B8B2A6] hover:text-[#252525] dark:hover:text-[#F4EFE6] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#252525] dark:text-[#E7E1D7] mb-1.5">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#252525]/45 dark:text-[#8E897E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D8D0C2] dark:border-[#343740] bg-[#FAF9F6] dark:bg-[#121316] text-sm text-[#252525] dark:text-[#F4EFE6] placeholder:text-[#252525]/45 dark:placeholder:text-[#8E897E] focus:bg-white dark:focus:bg-[#18191E] focus:outline-2 focus:outline-[#702B32] dark:focus:outline-[#F5B51F]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#702B32] text-white font-semibold text-sm hover:bg-[#5A2127] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Creating Account...' : 'Register'}
            </button>
          </form>

          <p className="text-center text-sm text-[#252525]/75 dark:text-[#B8B2A6] mt-6">
            Already have an account?{' '}
            <Link
              to={buildLoginRedirectUrl(preservedTarget)}
              state={preservedTarget ? { from: preservedTarget } : undefined}
              className="font-semibold text-[#702B32] dark:text-[#F5B51F] hover:underline"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
