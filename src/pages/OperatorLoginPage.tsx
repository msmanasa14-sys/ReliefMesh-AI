import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Loader2, Lock, ShieldAlert, UserCog } from 'lucide-react';
import { useRelief } from '../context/ReliefContext';

export function OperatorLoginPage() {
  const {
    t,
    hasOperatorAccount,
    refreshOperatorStatus,
    loginOperator,
    setupInitialOperator,
    navigate,
  } = useRelief();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // First-run protected setup fields (only active when no operator account exists yet)
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupPassword, setSetupPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refreshOperatorStatus();
  }, [refreshOperatorStatus]);

  const handleOperatorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await loginOperator(identifier.trim(), password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid operator credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitialSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await setupInitialOperator({
        name: setupName.trim(),
        email: setupEmail.trim(),
        username: setupUsername.trim(),
        password: setupPassword,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to complete operator setup.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto py-4 space-y-6">
      <div className="flex flex-col items-center text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[#0B192C] text-teal-400 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          {hasOperatorAccount === false ? t.auth.operatorSetupTitle : t.auth.operatorLoginTitle}
        </h1>
        <p className="text-sm text-slate-600 max-w-md">
          {hasOperatorAccount === false
            ? t.auth.operatorSetupSubtitle
            : t.auth.operatorLoginSubtitle}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
        {hasOperatorAccount === null ? (
          <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
            <span>{t.common.loading}</span>
          </div>
        ) : hasOperatorAccount === false ? (
          <form onSubmit={(e) => void handleInitialSetup(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="setup-op-name" className="block text-sm font-semibold text-slate-800">
                {t.auth.fullNameLabel}
              </label>
              <input
                id="setup-op-name"
                type="text"
                required
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="Commander Vikram S."
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="setup-op-email" className="block text-sm font-semibold text-slate-800">
                {t.auth.emailLabel}
              </label>
              <input
                id="setup-op-email"
                type="email"
                required
                value={setupEmail}
                onChange={(e) => setSetupEmail(e.target.value)}
                placeholder="operator@reliefmesh.local"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="setup-op-user" className="block text-sm font-semibold text-slate-800">
                {t.auth.usernameLabel}
              </label>
              <input
                id="setup-op-user"
                type="text"
                required
                value={setupUsername}
                onChange={(e) => setSetupUsername(e.target.value)}
                placeholder="operator"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="setup-op-pass" className="block text-sm font-semibold text-slate-800">
                {t.auth.passwordLabel}
              </label>
              <input
                id="setup-op-pass"
                type="password"
                required
                minLength={8}
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#0B192C] hover:bg-[#132946] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserCog className="w-4 h-4" />
              )}
              <span>{t.auth.operatorSetupBtn}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleOperatorLogin(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="op-identifier" className="block text-sm font-semibold text-slate-800">
                {t.auth.identifierOperatorLabel}
              </label>
              <input
                id="op-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="operator@reliefmesh.local"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="op-password" className="block text-sm font-semibold text-slate-800">
                {t.auth.passwordLabel}
              </label>
              <input
                id="op-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#0B192C] hover:bg-[#132946] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>{t.auth.operatorSignInBtn}</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-col items-center gap-2 text-center">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <KeyRound className="w-3.5 h-3.5 text-teal-700" />
            <span>{t.auth.operatorOnlyNote}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
          >
            <span>{t.auth.backToCitizenHome}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
