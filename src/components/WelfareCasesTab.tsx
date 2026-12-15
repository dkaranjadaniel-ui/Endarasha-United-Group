import { useState, type FormEvent } from 'react';
import { AlertTriangle, Check, FileText, Hospital, Plus, ShieldAlert, UserCheck, X } from 'lucide-react';
import { apiRequest, enqueueOfflineAction, formatDateShort, formatDateTime, formatKes } from '../lib/api';
import type { Member, SystemState, WelfareCase } from '../types';

interface WelfareCasesTabProps {
  state: SystemState;
  currentUser: Member;
  isOffline: boolean;
  onStateUpdate: (next: SystemState) => void;
  onOfflineQueued: () => void;
  reportModalOpen: boolean;
  setReportModalOpen: (open: boolean) => void;
}

export function WelfareCasesTab({
  state,
  currentUser,
  isOffline,
  onStateUpdate,
  onOfflineQueued,
  reportModalOpen,
  setReportModalOpen,
}: WelfareCasesTabProps) {
  const isPrincipal =
    currentUser.role === 'Chairman' ||
    currentUser.role === 'Secretary' ||
    currentUser.role === 'Treasurer';
  const activeMembers = state.members.filter((m) => m.status === 'Active');

  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // New Case Report Form
  const [caseType, setCaseType] = useState<'Death' | 'Illness'>('Illness');
  const [affectedMemberId, setAffectedMemberId] = useState(activeMembers[6]?.id || currentUser.id);
  const [qualifyingRelative, setQualifyingRelative] = useState<'Parent' | 'Spouse' | 'Child'>('Parent');
  const [relativeName, setRelativeName] = useState('');
  const [deathDate, setDeathDate] = useState(new Date().toISOString().slice(0, 10));
  const [confirmingMember1, setConfirmingMember1] = useState('');
  const [confirmingMember2, setConfirmingMember2] = useState('');
  const [burialLocation, setBurialLocation] = useState('Endarasha, Nyeri County');
  const [hospitalName, setHospitalName] = useState('');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().slice(0, 10));
  const [illnessSummary, setIllnessSummary] = useState('');

  // Hospital Verifier Assignment (Chairman)
  const [verifierSelection, setVerifierSelection] = useState<Record<string, string>>({});

  // Hospital Verification Report Modal
  const [verifyTarget, setVerifyTarget] = useState<WelfareCase | null>(null);
  const [verHospitalName, setVerHospitalName] = useState('');
  const [verVisitDate, setVerVisitDate] = useState(new Date().toISOString().slice(0, 10));
  const [verAdmitted, setVerAdmitted] = useState(true);
  const [verRemarks, setVerRemarks] = useState('');
  const [verDocName, setVerDocName] = useState('');
  const [verDocDataUrl, setVerDocDataUrl] = useState('');

  // Burial Transport & Rep Modal on Death Approval
  const [deathApproveCase, setDeathApproveCase] = useState<WelfareCase | null>(null);
  const [burialRep1, setBurialRep1] = useState('Regina Kibe (EUG033)');
  const [burialRep2, setBurialRep2] = useState('Augustine Ndiritu (EUG001)');
  const [burialTransportTotal, setBurialTransportTotal] = useState('3700');

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const payload = {
      type: caseType,
      affectedMemberId,
      qualifyingRelative,
      relativeName,
      deathDate,
      confirmingMember1,
      confirmingMember2,
      burialLocation,
      hospitalName,
      admissionDate,
      illnessSummary,
    };

    if (isOffline) {
      enqueueOfflineAction({
        type: 'REPORT_CASE',
        label: `Report ${caseType} case`,
        payload,
      });
      onOfflineQueued();
      setReportModalOpen(false);
      return;
    }

    try {
      setBusyId('new-case');
      const res = await apiRequest<{ state: SystemState }>('/api/cases', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onStateUpdate(res.state);
      setReportModalOpen(false);
      setRelativeName('');
      setHospitalName('');
      setIllnessSummary('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to report welfare incident');
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignVerifier = async (caseId: string) => {
    const verifierId = verifierSelection[caseId] || activeMembers[5]?.id;
    if (!verifierId) return;
    setError('');
    setBusyId(caseId);
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/cases/${caseId}/assign-verifier`, {
        method: 'POST',
        body: JSON.stringify({ verifierId }),
      });
      onStateUpdate(res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign verifier');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerificationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    setError('');
    setBusyId(verifyTarget.id);
    try {
      const res = await apiRequest<{ state: SystemState }>(
        `/api/cases/${verifyTarget.id}/verification-report`,
        {
          method: 'POST',
          body: JSON.stringify({
            hospitalName: verHospitalName,
            visitedAt: verVisitDate,
            admittedConfirmed: verAdmitted,
            remarks: verRemarks,
            documentName: verDocName || undefined,
            documentDataUrl: verDocDataUrl || undefined,
          }),
        }
      );
      onStateUpdate(res.state);
      setVerifyTarget(null);
      setVerRemarks('');
      setVerDocName('');
      setVerDocDataUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit verification report');
    } finally {
      setBusyId(null);
    }
  };

  const handleOfficialApprove = async (
    c: WelfareCase,
    decision: 'approve' | 'reject',
    extra?: { burialRepresentatives?: string[]; burialTransportTotal?: number }
  ) => {
    setError('');
    setBusyId(c.id);
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/cases/${c.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          ...extra,
        }),
      });
      onStateUpdate(res.state);
      setDeathApproveCase(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDisburseQueued = async (caseId: string) => {
    setError('');
    setBusyId(caseId);
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/cases/${caseId}/disburse-queued`, {
        method: 'POST',
      });
      onStateUpdate(res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disbursement failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Emergency Reserve Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Welfare Claims & Emergency Preparedness Queue
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Emergency Reserve: <span className="font-mono font-semibold text-slate-900">{formatKes(state.emergencyReserveBalance)}</span> /{' '}
            <span className="font-mono">{formatKes(state.emergencyTarget)}</span> · Benefit:{' '}
            <span className="font-mono font-semibold text-slate-900">{formatKes(state.welfareBenefitAmount)}</span> per
            approved incident · All 3 principal officials must approve
          </p>
        </div>
        <button
          onClick={() => setReportModalOpen(true)}
          className="px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Report Death or Illness
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-4">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-700 hover:underline shrink-0 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Welfare Cases List */}
      <div className="space-y-4">
        {state.cases.map((c) => {
          const isAssignedVerifier = c.assignedVerifierId === currentUser.id;
          const canSubmitVerify =
            c.type === 'Illness' &&
            !c.verificationReport &&
            (isAssignedVerifier || currentUser.role === 'Chairman' || currentUser.role === 'Secretary');
          const myRoleSigned =
            (currentUser.role === 'Chairman' && Boolean(c.approvals.chairman)) ||
            (currentUser.role === 'Secretary' && Boolean(c.approvals.secretary)) ||
            (currentUser.role === 'Treasurer' && Boolean(c.approvals.treasurer));

          const canApproveThisCase =
            isPrincipal &&
            !myRoleSigned &&
            c.status !== 'Approved - Disbursed' &&
            c.status !== 'Approved - Queued' &&
            c.status !== 'Rejected' &&
            (c.type === 'Death' || Boolean(c.verificationReport?.admittedConfirmed));

          // Check current live outstanding status of affected member
          const liveUnpaid = state.payments
            .filter((p) => p.memberId === c.affectedMemberId && p.status !== 'Paid')
            .reduce((sum, p) => sum + p.amountDue, 0);

          return (
            <article key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              {/* Top line */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">{c.caseNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">{c.type} Assistance</span>
                    <span aria-hidden="true">·</span>
                    <span>Reported {formatDateTime(c.reportedAt)} by {c.reportedByName}</span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
                    {c.affectedMemberName} ({c.affectedMembershipNumber})
                  </h2>
                </div>

                <div className="flex flex-col sm:items-end gap-1">
                  <span
                    className={`text-xs font-semibold ${
                      c.status === 'Approved - Disbursed'
                        ? 'text-blue-800'
                        : c.status === 'Rejected'
                        ? 'text-red-700'
                        : 'text-amber-800'
                    }`}
                  >
                    {c.status}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-slate-600">
                    Benefit: {formatKes(c.benefitAmount)}
                  </span>
                </div>
              </div>

              {/* Strict Eligibility Warning */}
              {liveUnpaid > 0 && c.status !== 'Approved - Disbursed' && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>
                    Ineligible under Article 2: {c.affectedMemberName} currently has{' '}
                    <span className="font-mono font-semibold">{formatKes(liveUnpaid)}</span> in unpaid or
                    unverified compulsory contributions. Outstanding contributions must be cleared before approval.
                  </span>
                </div>
              )}

              {/* Case Specific Details */}
              {c.type === 'Death' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p className="text-slate-500">Qualifying Family Member</p>
                    <p className="mt-1 font-medium text-slate-900">
                      {c.qualifyingRelative}: {c.relativeName || 'Recorded'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Confirming Group Members</p>
                    <p className="mt-1 font-medium text-slate-900">
                      {c.confirmingMember1 || 'Pending'} / {c.confirmingMember2 || 'Pending'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">2 Burial Representatives</p>
                    <p className="mt-1 font-medium text-slate-900">
                      {c.burialRepresentatives?.length
                        ? c.burialRepresentatives.join(', ')
                        : 'To be assigned on approval'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Burial Transport Shared Fare</p>
                    <p className="mt-1 font-mono tabular-nums font-medium text-slate-900">
                      {c.burialTransportTotal
                        ? `${formatKes(c.burialTransportTotal)} (${formatKes(Math.ceil(c.burialTransportTotal / Math.max(1, activeMembers.length)))}/member)`
                        : 'Pending officials'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <p className="text-slate-500">Hospital & Admission Date</p>
                      <p className="mt-1 font-medium text-slate-900">
                        {c.hospitalName || 'Not specified'} · {formatDateShort(c.admissionDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Appointed Hospital Verifier</p>
                      <p className="mt-1 font-medium text-slate-900">
                        {c.assignedVerifierName
                          ? `${c.assignedVerifierName} (Appointed ${formatDateShort(c.assignedAt)})`
                          : 'Awaiting Chairman selection'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Clinical Summary</p>
                      <p className="mt-1 text-slate-800">{c.illnessSummary || '—'}</p>
                    </div>
                  </div>

                  {/* Chairman Appoints Hospital Verifier */}
                  {currentUser.role === 'Chairman' &&
                    !c.assignedVerifierId &&
                    c.status !== 'Rejected' && (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-800">
                          <Hospital className="w-4 h-4 text-blue-800" />
                          <span>Select Member to Visit Hospital & Confirm Admission:</span>
                        </div>
                        <select
                          value={verifierSelection[c.id] || activeMembers[5]?.id || ''}
                          onChange={(e) =>
                            setVerifierSelection((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900"
                        >
                          {activeMembers
                            .filter((m) => m.id !== c.affectedMemberId)
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.fullName} ({m.membershipNumber} · {m.role})
                              </option>
                            ))}
                        </select>
                        <button
                          onClick={() => handleAssignVerifier(c.id)}
                          disabled={busyId === c.id}
                          className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Notify Verifier (SMS + App)
                        </button>
                      </div>
                    )}

                  {/* Submit Hospital Verification Report Trigger */}
                  {canSubmitVerify && (
                    <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-lg flex items-center justify-between gap-4">
                      <p className="text-xs text-amber-950">
                        {isAssignedVerifier
                          ? 'You have been selected by the Chairman to physically confirm inpatient admission.'
                          : 'Hospital verification report pending submission.'}
                      </p>
                      <button
                        onClick={() => {
                          setVerifyTarget(c);
                          setVerHospitalName(c.hospitalName || '');
                        }}
                        className="px-3.5 py-2 bg-amber-900 hover:bg-amber-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Submit Verification Report
                      </button>
                    </div>
                  )}

                  {/* Submitted Verification Report */}
                  {c.verificationReport && (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <UserCheck className="w-4 h-4 text-blue-800" />
                          Hospital Verification Report ·{' '}
                          {c.verificationReport.admittedConfirmed ? 'Admission Confirmed' : 'Not Admitted'}
                        </span>
                        <span className="text-slate-500 font-mono">
                          Visited {formatDateShort(c.verificationReport.visitedAt)} · By{' '}
                          {c.verificationReport.submittedByName}
                        </span>
                      </div>
                      <p className="text-slate-700">{c.verificationReport.remarks}</p>
                      {c.verificationReport.documentName && (
                        <p className="text-slate-500 flex items-center gap-1.5 pt-1">
                          <FileText className="w-3.5 h-3.5" />
                          Supporting attachment: <span className="font-mono">{c.verificationReport.documentName}</span>{' '}
                          {isPrincipal
                            ? '(Accessible to officials)'
                            : '(Medical document restricted to principal officials)'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Three-Official Sign-Off Strip */}
              <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 text-xs">
                  {(['chairman', 'secretary', 'treasurer'] as const).map((slot) => {
                    const stamp = c.approvals[slot];
                    const title = slot === 'chairman' ? 'Chairman' : slot === 'secretary' ? 'Secretary' : 'Treasurer';
                    return (
                      <div
                        key={slot}
                        className={`px-3 py-2 rounded-lg border ${
                          stamp
                            ? 'bg-blue-50/60 border-blue-200 text-blue-950'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{title}</span>
                          {stamp ? (
                            <Check className="w-3.5 h-3.5 text-blue-800" />
                          ) : (
                            <span>Pending</span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] truncate">
                          {stamp ? `${stamp.officialName} · ${formatDateShort(stamp.approvedAt)}` : 'Awaiting sign-off'}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Official Action Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  {canApproveThisCase && (
                    <>
                      <button
                        onClick={() => {
                          if (c.type === 'Death' && !c.burialRepresentatives?.length) {
                            setDeathApproveCase(c);
                          } else {
                            handleOfficialApprove(c, 'approve');
                          }
                        }}
                        disabled={busyId === c.id || liveUnpaid > 0}
                        className="px-4 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Approve as {currentUser.role}
                      </button>
                      <button
                        onClick={() => handleOfficialApprove(c, 'reject')}
                        disabled={busyId === c.id}
                        className="px-3 py-2 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {c.status === 'Approved - Queued' && currentUser.role === 'Treasurer' && (
                    <button
                      onClick={() => handleDisburseQueued(c.id)}
                      disabled={busyId === c.id || state.emergencyReserveBalance < c.benefitAmount}
                      className="px-4 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      Disburse Queued Payout ({formatKes(c.benefitAmount)})
                    </button>
                  )}

                  {c.status === 'Approved - Disbursed' && (
                    <span className="text-xs font-mono text-blue-800">
                      Paid {formatDateShort(c.disbursedAt)} · {c.disbursementRef}
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Report Death / Illness Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Report Welfare Incident</h2>
              <button
                onClick={() => setReportModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReportSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                {(['Illness', 'Death'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCaseType(t)}
                    className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      caseType === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t === 'Illness' ? 'Member Hospitalisation' : 'Family Bereavement (Death)'}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Affected Member</label>
                <select
                  value={affectedMemberId}
                  onChange={(e) => setAffectedMemberId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.membershipNumber})
                    </option>
                  ))}
                </select>
              </div>

              {caseType === 'Death' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Qualifying Relative
                      </label>
                      <select
                        value={qualifyingRelative}
                        onChange={(e) =>
                          setQualifyingRelative(e.target.value as 'Parent' | 'Spouse' | 'Child')
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Parent">Parent</option>
                        <option value="Spouse">Spouse</option>
                        <option value="Child">Child</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Date of Passing</label>
                      <input
                        type="date"
                        required
                        value={deathDate}
                        onChange={(e) => setDeathDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Deceased Relative Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={relativeName}
                      onChange={(e) => setRelativeName(e.target.value)}
                      placeholder="Full name of parent, spouse, or child"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Confirming Member 1
                      </label>
                      <input
                        type="text"
                        required
                        value={confirmingMember1}
                        onChange={(e) => setConfirmingMember1(e.target.value)}
                        placeholder="Name & Membership No."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Confirming Member 2
                      </label>
                      <input
                        type="text"
                        required
                        value={confirmingMember2}
                        onChange={(e) => setConfirmingMember2(e.target.value)}
                        placeholder="Name & Membership No."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Burial Location</label>
                    <input
                      type="text"
                      required
                      value={burialLocation}
                      onChange={(e) => setBurialLocation(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Hospital Name</label>
                      <input
                        type="text"
                        required
                        value={hospitalName}
                        onChange={(e) => setHospitalName(e.target.value)}
                        placeholder="e.g. Nyeri County Referral Hospital"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Admission Date</label>
                      <input
                        type="date"
                        required
                        value={admissionDate}
                        onChange={(e) => setAdmissionDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hospital Ward & Illness Remarks
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={illnessSummary}
                      onChange={(e) => setIllnessSummary(e.target.value)}
                      placeholder="Ward details to assist the Chairman-selected verification member"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </>
              )}

              {isOffline && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Offline mode active: report will be queued locally and synced when online.</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'new-case'}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  {isOffline ? 'Save to Offline Queue' : 'Submit Incident Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hospital Verification Report Modal */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Hospital Verification Report · {verifyTarget.caseNumber}
              </h2>
              <button
                onClick={() => setVerifyTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVerificationSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600">
                Confirming inpatient admission for <span className="font-semibold">{verifyTarget.affectedMemberName}</span>.
                Any uploaded admission document is restricted to principal officials only.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Hospital Visited</label>
                  <input
                    type="text"
                    required
                    value={verHospitalName}
                    onChange={(e) => setVerHospitalName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date of Visit</label>
                  <input
                    type="date"
                    required
                    value={verVisitDate}
                    onChange={(e) => setVerVisitDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={verAdmitted}
                  onChange={(e) => setVerAdmitted(e.target.checked)}
                  className="w-4 h-4 accent-blue-800"
                />
                I physically confirmed the member is currently admitted as an inpatient.
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Verification Remarks</label>
                <textarea
                  rows={3}
                  required
                  value={verRemarks}
                  onChange={(e) => setVerRemarks(e.target.value)}
                  placeholder="Ward number, confirmation details, and observations"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Optional Admission Document / Photo (Officials Only)
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setVerDocName(file.name);
                    const reader = new FileReader();
                    reader.onload = () => setVerDocDataUrl(String(reader.result || ''));
                    reader.readAsDataURL(file);
                  }}
                  className="w-full text-xs text-slate-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVerifyTarget(null)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === verifyTarget.id}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Submit Verification Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Death Approval + Burial Representatives & Fare Modal */}
      {deathApproveCase && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Burial Representatives & Transport Fare
              </h2>
              <button
                onClick={() => setDeathApproveCase(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <p className="text-xs text-slate-600">
                Specify the 2 members representing ENDARASHA UNITED GROUP at the burial and their total
                transport fare (shared equally across all {activeMembers.length} active members).
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Burial Representative 1</label>
                <input
                  type="text"
                  value={burialRep1}
                  onChange={(e) => setBurialRep1(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Burial Representative 2</label>
                <input
                  type="text"
                  value={burialRep2}
                  onChange={(e) => setBurialRep2(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Total Transport Fare (KES)
                </label>
                <input
                  type="number"
                  min={0}
                  value={burialTransportTotal}
                  onChange={(e) => setBurialTransportTotal(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
                <p className="mt-1 text-[11px] text-slate-500 font-mono">
                  Each member contributes:{' '}
                  {formatKes(Math.ceil((Number(burialTransportTotal) || 0) / Math.max(1, activeMembers.length)))}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeathApproveCase(null)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleOfficialApprove(deathApproveCase, 'approve', {
                      burialRepresentatives: [burialRep1, burialRep2].filter(Boolean),
                      burialTransportTotal: Number(burialTransportTotal) || 0,
                    })
                  }
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Confirm & Approve as {currentUser.role}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
