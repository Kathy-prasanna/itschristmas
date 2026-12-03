import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import type { AppView, DareSecret, PrivateAssignment } from '../types/game';

interface AdminDashboardPageProps {
  onNavigate: (view: AppView) => void;
}

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const {
    firebaseUser,
    isAdmin,
    gameConfig,
    roster,
    dares,
    activeInviteToken,
    fetchAllAssignmentsForAdmin,
    fetchDareSenderForAdmin,
    adminRemoveDare,
    adminToggleDareBoard,
    adminArchiveOldDares,
    adminRegenerateInvite,
    adminResetAndReassign,
  } = useGame();

  const [assignmentsList, setAssignmentsList] = useState<PrivateAssignment[]>([]);
  const [showAssignments, setShowAssignments] = useState(false);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [senderMap, setSenderMap] = useState<Record<string, DareSecret>>({});
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Two-step Reset Modal state
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);

  const loadAssignments = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAssignments(true);
    try {
      const items = await fetchAllAssignmentsForAdmin();
      setAssignmentsList(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assignments.');
    } finally {
      setLoadingAssignments(false);
    }
  }, [isAdmin, fetchAllAssignmentsForAdmin]);

  useEffect(() => {
    if (isAdmin && gameConfig?.assignmentsGenerated) {
      void loadAssignments();
    }
  }, [isAdmin, gameConfig?.assignmentsGenerated, gameConfig?.resetCount, loadAssignments]);

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto bg-white/95 rounded-3xl border border-red-200 p-8 text-center shadow-lg space-y-4">
        <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
        <h2 className="font-display text-2xl font-bold text-emerald-950">
          Organizer Access Only
        </h2>
        <p className="text-sm text-slate-600">
          This dashboard is strictly protected for the designated Vaangoo Velaadalaam organizer.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="px-6 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  const inviteUrl = activeInviteToken
    ? `${window.location.origin}/?invite=${activeInviteToken}`
    : '';

  const anyRevealed = assignmentsList.some((a) => a.revealed);

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleRegenerateInvite = async () => {
    setError(null);
    setStatusMessage(null);
    setBusyAction(true);
    try {
      await adminRegenerateInvite();
      setStatusMessage('Generated a fresh private registration link and deactivated the old one.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate invite link.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleBoard = async () => {
    if (!gameConfig) return;
    setError(null);
    setBusyAction(true);
    try {
      await adminToggleDareBoard(!gameConfig.dareBoardOpen);
      setStatusMessage(
        !gameConfig.dareBoardOpen
          ? 'Christmas Dare Board is now open for submissions.'
          : 'Christmas Dare Board has been paused.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update dare board state.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleArchiveOldDares = async () => {
    setError(null);
    setBusyAction(true);
    try {
      const count = await adminArchiveOldDares();
      setStatusMessage(
        count > 0
          ? `Archived ${count} active dare${count === 1 ? '' : 's'}.`
          : 'No unarchived dares to archive.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to archive dares.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleInspectSender = async (dareId: string) => {
    setError(null);
    try {
      const secret = await fetchDareSenderForAdmin(dareId);
      if (secret) {
        setSenderMap((prev) => ({ ...prev, [dareId]: secret }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch dare sender.');
    }
  };

  const handleRemoveDare = async (dareId: string) => {
    setError(null);
    try {
      await adminRemoveDare(dareId);
      setStatusMessage('Dare removed from the board.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove dare.');
    }
  };

  const handleConfirmResetStep1 = () => {
    if (anyRevealed) {
      setResetStep(2);
    } else {
      void executeResetAndReassign();
    }
  };

  const executeResetAndReassign = async () => {
    setError(null);
    setStatusMessage(null);
    setBusyAction(true);
    try {
      const result = await adminResetAndReassign();
      setResetStep(0);
      await loadAssignments();
      setStatusMessage(
        `Christmas assignments reset and regenerated for all 6 participants! ${result.archivedDaresCount} previous dare(s) archived.`
      );
    } catch (err) {
      setResetStep(0);
      setError(
        err instanceof Error
          ? err.message
          : 'Reset failed; previous assignments remain intact.'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const memberNameById = new Map(
    (roster?.members || []).map((m) => [m.uid, m.fullName])
  );

  return (
    <div className="space-y-8 pb-16">
      <section className="bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-900/10 pb-5">
          <div>
            <h1 className="font-display text-3xl font-bold text-emerald-950">
              Christmas Family Management
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Organizer control center for invitations, secret assignments, resets, and dare
              moderation.
            </p>
          </div>
          <div className="text-right font-mono text-sm font-bold text-emerald-800 tabular-nums">
            <p>Registered: {gameConfig?.participantCount ?? 0} / 6</p>
            <p className="text-xs text-slate-500 font-normal">
              Assignments: {gameConfig?.assignmentsGenerated ? 'Generated' : 'Pending 6/6'}
            </p>
          </div>
        </div>

        {statusMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Private Invitation Link Manager */}
        <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-emerald-950">
              Private Registration Link
            </h2>
            <button
              type="button"
              disabled={busyAction}
              onClick={handleRegenerateInvite}
              className="px-3.5 py-2 text-xs font-semibold bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate Link
            </button>
          </div>
          <p className="text-xs text-slate-600">
            Share this private URL only with your friends. Registration locks automatically after
            6 members.
          </p>
          {inviteUrl ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                aria-label="Active private invite link"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 font-mono text-xs text-emerald-950 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedInvite ? 'Copied!' : 'Copy Invite Link'}
              </button>
            </div>
          ) : (
            <p className="text-xs text-amber-800 font-semibold">
              No active invite link found — click Regenerate Link to create one.
            </p>
          )}
        </div>

        {/* 6 Registered Participants */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-700" />
            <h2 className="font-display text-xl font-bold text-emerald-950">
              Registered Participants ({roster?.members.length ?? 0} / 6)
            </h2>
          </div>
          {!roster || roster.members.length === 0 ? (
            <p className="text-sm text-slate-600">No participants registered yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {roster.members.map((m, i) => (
                <div
                  key={m.uid}
                  className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-emerald-950 truncate">{m.fullName}</p>
                    <p className="text-xs font-mono text-slate-500 truncate">
                      @{m.username} · #{i + 1}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 shrink-0">
                    {m.isOrganizer ? 'Organizer' : 'Joined'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Secure View of All Assignments + Reset Button */}
        <div className="pt-4 border-t border-emerald-900/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-emerald-950">
                Secret Assignments & Reassignment
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Keep hidden if you are also playing, or reveal to verify pairings.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {gameConfig?.assignmentsGenerated && (
                <button
                  type="button"
                  onClick={() => setShowAssignments((prev) => !prev)}
                  className="px-4 py-2.5 text-sm font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-200 rounded-xl flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {showAssignments ? (
                    <>
                      <EyeOff className="w-4 h-4" />
                      Hide Secret Assignments
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      Show Secret Assignments
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={busyAction || (roster?.members.length ?? 0) < 6}
                onClick={() => setResetStep(1)}
                className="px-5 py-2.5 text-sm font-bold bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl shadow-sm transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Reset & Reassign Christmas Family
              </button>
            </div>
          </div>

          {showAssignments && gameConfig?.assignmentsGenerated && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 overflow-hidden">
              {loadingAssignments ? (
                <p className="p-4 text-sm text-slate-600">Loading secret pairings...</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="bg-amber-100/80 text-emerald-950 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Chris Mom</th>
                      <th className="px-4 py-3">Assigned Chris Child</th>
                      <th className="px-4 py-3">Reveal Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-200/70">
                    {assignmentsList.map((a) => (
                      <tr key={a.chrisMomId} className="bg-white/70">
                        <td className="px-4 py-3 font-semibold text-emerald-950">
                          {memberNameById.get(a.chrisMomId) || a.chrisMomId}
                        </td>
                        <td className="px-4 py-3 font-semibold text-red-700">
                          {a.chrisChildName} (@{a.chrisChildUsername})
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-600">
                          {a.revealed ? 'Revealed' : 'Unrevealed'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Dare Board Moderation */}
      <section className="bg-white/95 backdrop-blur-md rounded-3xl border border-emerald-900/10 p-6 sm:p-8 shadow-xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-emerald-950">
              Dare Board Moderation
            </h2>
            <p className="text-sm text-slate-600">
              Pause submissions, archive old dares, inspect reported senders, or remove
              inappropriate dares.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busyAction || !gameConfig}
              onClick={handleToggleBoard}
              className="px-4 py-2.5 text-sm font-semibold bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 rounded-xl flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {gameConfig?.dareBoardOpen ? (
                <>
                  <Lock className="w-4 h-4" />
                  Close Dare Board
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4" />
                  Reopen Dare Board
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busyAction}
              onClick={handleArchiveOldDares}
              className="px-4 py-2.5 text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              Archive Active Dares
            </button>
          </div>
        </div>

        {dares.length === 0 ? (
          <p className="text-sm text-slate-600 py-4">No dares on the board yet.</p>
        ) : (
          <div className="space-y-3">
            {dares.map((d) => {
              const revealedSecret = senderMap[d.dareId];
              return (
                <div
                  key={d.dareId}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    d.status === 'reported'
                      ? 'bg-red-50/90 border-red-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-slate-500">
                      For {d.chrisChildName} ·{' '}
                      {d.status === 'reported' ? 'REPORTED' : 'Active'} ·{' '}
                      {d.archived ? 'Archived' : 'Current Round'}
                      {revealedSecret ? ` · Sender: ${revealedSecret.senderName}` : ''}
                    </p>
                    <p className="text-sm font-medium text-slate-900">{d.description}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!revealedSecret && (
                      <button
                        type="button"
                        onClick={() => handleInspectSender(d.dareId)}
                        className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Identify Sender
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveDare(d.dareId)}
                      className="px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove Dare
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Reset & Reassign Confirmation Modal (Step 1 & Step 2) */}
      {resetStep > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-emerald-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-white rounded-3xl border border-red-200 p-6 sm:p-8 shadow-2xl space-y-5">
            {resetStep === 1 ? (
              <>
                <div className="flex items-center gap-3 text-red-700">
                  <AlertTriangle className="w-7 h-7 shrink-0" />
                  <h3 className="font-display text-2xl font-bold">
                    Reset & Reassign Christmas Family
                  </h3>
                </div>
                <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                  <p className="font-semibold text-slate-900">
                    Are you sure you want to reset the Christmas assignments?
                  </p>
                  <p>
                    This will generate a completely new set of Chris Mom–Chris Child assignments
                    for all 6 participants.
                  </p>
                  <p>
                    Existing dares will be archived so that they are not confused with the new
                    assignments.
                  </p>
                  <p className="font-semibold text-red-700">This action cannot be undone.</p>
                </div>
                <div className="flex flex-wrap justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => setResetStep(0)}
                    className="px-5 py-2.5 text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleConfirmResetStep1}
                    className="px-5 py-2.5 text-sm font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl cursor-pointer"
                  >
                    {busyAction ? 'Resetting...' : 'Confirm Reset & Reassign'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 text-amber-700">
                  <ShieldAlert className="w-7 h-7 shrink-0" />
                  <h3 className="font-display text-2xl font-bold">
                    Assignments Already Revealed
                  </h3>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  At least one participant has already revealed their current Chris Child.
                  Confirming this second step will immediately replace all 6 assignments, reset
                  everyone's reveal status, archive existing dares, and notify all participants.
                </p>
                <div className="flex flex-wrap justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => setResetStep(0)}
                    className="px-5 py-2.5 text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void executeResetAndReassign()}
                    className="px-5 py-2.5 text-sm font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl cursor-pointer"
                  >
                    {busyAction ? 'Reassigning All 6...' : 'Yes, Reset & Reassign Now'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
