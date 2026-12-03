import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, KeyRound, Lock, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { FIREBASE_CONSOLE_AUTH_URL } from '../lib/firebase';
import { extractInviteToken } from '../lib/validation';
import type { AppView } from '../types/game';

interface AuthPagesProps {
  mode: 'register' | 'login';
  initialInviteToken: string;
  onNavigate: (view: AppView) => void;
}

export function AuthPages({ mode, initialInviteToken, onNavigate }: AuthPagesProps) {
  const {
    gameConfig,
    gameConfigLoaded,
    firebaseUser,
    profile,
    isAdmin,
    emailPasswordNotEnabled,
    clearEmailPasswordWarning,
    validateInviteToken,
    initializeGameAsOrganizer,
    registerParticipant,
    loginWithUsername,
    loginWithGoogle,
  } = useGame();

  const [inviteInput, setInviteInput] = useState(initialInviteToken);
  const [inviteStatus, setInviteStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [alsoJoinAsParticipant, setAlsoJoinAsParticipant] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const isFirstRunOrganizerSetup = gameConfigLoaded && gameConfig === null;
  const isRegistrationFull = Boolean(
    gameConfig && (gameConfig.registrationClosed || gameConfig.participantCount >= 6)
  );

  useEffect(() => {
    if (initialInviteToken) {
      setInviteInput(initialInviteToken);
    }
  }, [initialInviteToken]);

  useEffect(() => {
    let active = true;
    const token = extractInviteToken(inviteInput);
    if (!token || isFirstRunOrganizerSetup || mode !== 'register') {
      setInviteStatus('idle');
      return;
    }
    setInviteStatus('checking');
    validateInviteToken(token).then((res) => {
      if (!active) return;
      setInviteStatus(res.valid ? 'valid' : 'invalid');
    });
    return () => {
      active = false;
    };
  }, [inviteInput, isFirstRunOrganizerSetup, mode, validateInviteToken]);

  const handleCopyInvite = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleOrganizerInit = async (useGoogle: boolean) => {
    setError(null);
    clearEmailPasswordWarning();
    if (!useGoogle && alsoJoinAsParticipant && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!useGoogle && !alsoJoinAsParticipant && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const { inviteToken } = await initializeGameAsOrganizer({
        fullName,
        username,
        password,
        useGoogle,
        alsoJoinAsParticipant,
      });
      const url = `${window.location.origin}/?invite=${inviteToken}`;
      setCreatedInviteUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize Christmas family.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (useGoogle: boolean) => {
    setError(null);
    clearEmailPasswordWarning();
    if (!useGoogle && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await registerParticipant({
        fullName,
        username,
        password,
        inviteToken: inviteInput,
        useGoogle,
      });
      onNavigate('reveal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearEmailPasswordWarning();
    setLoading(true);
    try {
      await loginWithUsername(username, password);
      onNavigate('reveal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle();
      onNavigate('home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  // Show created invite success screen right after organizer setup
  if (createdInviteUrl) {
    return (
      <div className="max-w-xl mx-auto bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-200 p-8 sm:p-10 shadow-xl space-y-6">
        <div className="flex items-center gap-3 text-emerald-800">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
          <h2 className="font-display text-2xl sm:text-3xl font-bold">
            Christmas Family Room Ready!
          </h2>
        </div>
        <p className="text-slate-700 text-sm leading-relaxed">
          Share this private registration link with your friends. Only people with this link
          can register until all 6 spots are filled.
        </p>
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
          <input
            type="text"
            readOnly
            value={createdInviteUrl}
            aria-label="Private registration link"
            className="flex-1 bg-transparent text-xs sm:text-sm font-mono text-emerald-950 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleCopyInvite(createdInviteUrl)}
            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedInvite ? 'Copied!' : 'Copy Link'}
          </button>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            Open Organizer Dashboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-6 py-3 bg-emerald-100 hover:bg-emerald-200 text-emerald-950 font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  // Already logged in & registered
  if (firebaseUser && profile && mode === 'register') {
    return (
      <div className="max-w-lg mx-auto bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-200 p-8 text-center shadow-xl space-y-5">
        <Sparkles className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-emerald-950">
          You're already in the Christmas family, {profile.fullName}!
        </h2>
        <p className="text-sm text-slate-600">
          Signed in as @{profile.username}. Check your secret mission or visit the dare board.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('reveal')}
            className="px-6 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl cursor-pointer"
          >
            My Mission
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dares')}
            className="px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl cursor-pointer"
          >
            Dare Board
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6 pb-12">
      {emailPasswordNotEnabled && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-5 text-sm text-amber-950 space-y-2 shadow-sm">
          <p className="font-bold">Enable Email/Password in Firebase Console</p>
          <p className="leading-relaxed">
            Firebase Email/Password authentication needs to be enabled once in your Firebase
            Console to use username & password sign-in, or you can sign in immediately using Google
            below.
          </p>
          <a
            href={FIREBASE_CONSOLE_AUTH_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-block font-semibold text-red-700 underline hover:text-red-800"
          >
            Open Firebase Authentication Providers →
          </a>
        </div>
      )}

      {mode === 'login' ? (
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-8 sm:p-10 shadow-xl space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-3xl font-bold text-emerald-950">
              Welcome Back to the Village
            </h2>
            <p className="text-sm text-slate-600">
              Sign in with your registered username and password to check your secret Chris Child
              and Christmas dares.
            </p>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. santa_helper"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none text-slate-900 bg-white"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none text-slate-900 bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900 disabled:opacity-60 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="relative py-1 flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="px-3 text-xs font-medium text-slate-500">or</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            Continue with Google
          </button>

          {!isRegistrationFull && (
            <p className="text-center text-sm text-slate-600 pt-2">
              New to the group?{' '}
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="font-semibold text-red-700 hover:underline cursor-pointer"
              >
                Join with your invite link
              </button>
            </p>
          )}
        </div>
      ) : isRegistrationFull ? (
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-red-200 p-8 sm:p-10 shadow-xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="font-display text-3xl font-bold text-emerald-950">
            Registration Closed
          </h2>
          <p className="text-lg font-semibold text-red-700">
            Our Christmas family is complete! All 6 members have arrived!
          </p>
          <p className="text-sm text-slate-600">
            Already registered? Sign in with your username and password to reveal your secret Chris
            Child.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-7 py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl transition-colors cursor-pointer"
          >
            Sign In to Your Account
          </button>
        </div>
      ) : isFirstRunOrganizerSetup ? (
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-8 sm:p-10 shadow-xl space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-800 text-sm font-bold">
              <ShieldCheck className="w-5 h-5 text-red-600" />
              <span>First-Time Organizer Setup</span>
            </div>
            <h2 className="font-display text-3xl font-bold text-emerald-950">
              Start Vaangoo Velaadalaam
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Initialize your 6-friend Christmas family room and generate the private invitation
              link to share with your friends.
            </p>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <label className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoJoinAsParticipant}
                onChange={(e) => setAlsoJoinAsParticipant(e.target.checked)}
                className="w-4 h-4 accent-emerald-700"
              />
              <span className="text-sm font-semibold text-emerald-950">
                Also register me as 1 of the 6 participants (share link with the other 5)
              </span>
            </label>

            {alsoJoinAsParticipant && (
              <>
                <div>
                  <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                    Unique Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="letters, numbers, underscores (3-24)"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
                  />
                </div>
              </>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                  Password (for username login)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleOrganizerInit(false)}
                className="w-full py-3.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 disabled:opacity-60 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer"
              >
                {loading ? 'Creating Room...' : 'Initialize with Username & Password'}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleOrganizerInit(true)}
                className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {firebaseUser
                  ? `Initialize as Organizer (${firebaseUser.email || 'Google Account'})`
                  : 'Initialize Organizer Room with Google'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-8 sm:p-10 shadow-xl space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-3xl font-bold text-emerald-950">
                Join the Christmas Family
              </h2>
              <span className="font-mono text-sm font-bold text-emerald-800 tabular-nums shrink-0">
                {gameConfig?.participantCount ?? 0} / 6
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Enter your invitation link or code from the organizer and create your secret game
              account.
            </p>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            {!isAdmin && (
              <div>
                <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                  Private Invitation Link or Code
                </label>
                <input
                  type="text"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="Paste your ?invite=... link or code"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none font-mono text-sm bg-white"
                />
                {inviteStatus === 'valid' && (
                  <p className="text-xs font-semibold text-emerald-700 mt-1.5">
                    Valid invitation confirmed! You may register below.
                  </p>
                )}
                {inviteStatus === 'invalid' && (
                  <p className="text-xs font-semibold text-red-600 mt-1.5">
                    This invitation code is invalid or expired. Ask the organizer for the active link.
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name (shown on dare board)"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                Unique Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="3–24 letters, numbers, underscores"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-emerald-950 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-600 focus:outline-none bg-white"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={loading || (!isAdmin && inviteStatus === 'invalid')}
              onClick={() => handleRegister(false)}
              className="w-full py-3.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 disabled:opacity-50 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {loading ? 'Joining Christmas Family...' : 'Complete Registration'}
            </button>

            <div className="relative py-1 flex items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="px-3 text-xs font-medium text-slate-500">or</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              disabled={loading || (!isAdmin && inviteStatus === 'invalid')}
              onClick={() => handleRegister(true)}
              className="w-full py-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-950 font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {firebaseUser
                ? 'Complete Profile with Signed-In Google Account'
                : 'Register with Google Account'}
            </button>
          </div>

          <p className="text-center text-sm text-slate-600">
            Already registered?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              Sign in here
            </button>
          </p>
        </div>
      )}
    </div>
  );
}
