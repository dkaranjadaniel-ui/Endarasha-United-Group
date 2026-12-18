import { useState } from 'react';
import { ArrowRight, Bell, CheckCircle2, Clock, Pencil, ShieldCheck, Wallet } from 'lucide-react';
import { formatDateShort, formatDateTime, formatKes } from '../lib/api';
import type { ContributionPayment, Member, SystemState } from '../types';
import { ReserveModal } from './ReserveModal';

export type NavTab =
  | 'overview'
  | 'welfare'
  | 'contributions'
  | 'members'
  | 'reports'
  | 'agm'
  | 'bylaws';

interface OverviewTabProps {
  state: SystemState;
  currentUser: Member;
  onNavigate: (tab: NavTab) => void;
  onOpenPayModal: (payment: ContributionPayment) => void;
  onOpenReportCase: () => void;
  onStateUpdate: (next: SystemState) => void;
}

export function OverviewTab({
  state,
  currentUser,
  onNavigate,
  onOpenPayModal,
  onOpenReportCase,
  onStateUpdate,
}: OverviewTabProps) {
  const [reserveModalOpen, setReserveModalOpen] = useState(false);
  const activeMembers = state.members.filter((m) => m.status === 'Active');
  const myUnpaid = state.payments.filter((p) => p.memberId === currentUser.id && p.status === 'Unpaid');
  const myPending = state.payments.filter(
    (p) => p.memberId === currentUser.id && p.status === 'Pending Verification'
  );
  const myOutstandingTotal = myUnpaid.reduce((sum, p) => sum + p.amountDue, 0) +
    myPending.reduce((sum, p) => sum + p.amountDue, 0);

  const reservePct = Math.min(100, Math.round((state.emergencyReserveBalance / state.emergencyTarget) * 100));
  const pendingVerifications = state.payments.filter((p) => p.status === 'Pending Verification');
  const pendingApprovals = state.cases.filter(
    (c) =>
      c.status === 'Reported' ||
      c.status === 'Awaiting Hospital Verification' ||
      c.status === 'Verified - Pending Approvals' ||
      c.status === 'Approved - Queued'
  );
  const assignedHospitalVisit = state.cases.find(
    (c) =>
      c.type === 'Illness' &&
      c.assignedVerifierId === currentUser.id &&
      !c.verificationReport
  );

  const callById = new Map(state.calls.map((c) => [c.id, c]));

  return (
    <div className="space-y-8">
      {/* Top 4-KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Emergency Preparedness Reserve</span>
            <ShieldCheck className="w-4 h-4 text-blue-800" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatKes(state.emergencyReserveBalance)}
          </p>
          <div className="mt-3 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-800 transition-all"
              style={{ width: `${Math.max(0, reservePct)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Target {formatKes(state.emergencyTarget)} · {reservePct}% funded
            </p>
            {currentUser.role === 'Treasurer' && (
              <button
                type="button"
                onClick={() => setReserveModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                Edit / Record
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">AGM & End-of-Year Party Fund</span>
            <Wallet className="w-4 h-4 text-slate-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatKes(state.agmPartyFundBalance)}
          </p>
          <p className="mt-4 text-xs text-slate-500">
            Separate account · Never mixed with Welfare Fund
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Welfare Cases & Queue</span>
            <Clock className="w-4 h-4 text-amber-700" />
          </div>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {pendingApprovals.length} Open
          </p>
          <p className="mt-4 text-xs text-slate-500 font-mono tabular-nums">
            {state.cases.filter((c) => c.status === 'Approved - Disbursed').length} Disbursed ·{' '}
            {state.cases.filter((c) => c.status === 'Approved - Queued').length} Queued
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">My Welfare Eligibility</span>
            <CheckCircle2
              className={`w-4 h-4 ${myOutstandingTotal === 0 ? 'text-blue-700' : 'text-amber-700'}`}
            />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {myOutstandingTotal === 0 ? 'Eligible' : 'Action Needed'}
          </p>
          <p className="mt-4 text-xs text-slate-500 font-mono tabular-nums">
            {myOutstandingTotal === 0
              ? `All ${activeMembers.length} active · Zero arrears`
              : `${formatKes(myOutstandingTotal)} unpaid or pending`}
          </p>
        </div>
      </section>

      {/* Main Split: Actionable Queue + Group Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Immediate Tasks & My Contributions */}
        <div className="lg:col-span-7 space-y-6">
          {assignedHospitalVisit && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-amber-900">
                    Hospital Verification Assigned to You
                  </p>
                  <p className="mt-1 text-sm text-amber-950">
                    Chairman appointed you to physically confirm admission of{' '}
                    <span className="font-semibold">{assignedHospitalVisit.affectedMemberName}</span> at{' '}
                    <span className="font-semibold">{assignedHospitalVisit.hospitalName}</span>.
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('welfare')}
                  className="px-3.5 py-2 bg-amber-900 hover:bg-amber-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </div>
          )}

          {/* My Open Contributions */}
          <div className="bg-white border border-slate-200 rounded-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">My Contributions & Standing</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Active member status: {currentUser.membershipNumber} · {currentUser.role}
                </p>
              </div>
              <button
                onClick={() => onNavigate('contributions')}
                className="text-xs font-medium text-blue-900 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Full {activeMembers.length}-Member Matrix <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {myUnpaid.length === 0 && myPending.length === 0 ? (
              <div className="p-6 text-sm text-slate-600 flex items-center justify-between gap-4">
                <span>
                  You have settled all active welfare, burial transport, and AGM & Party contributions. You qualify
                  for full welfare assistance.
                </span>
                <button
                  onClick={onOpenReportCase}
                  className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Report Incident
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {[...myUnpaid, ...myPending].map((p) => {
                  const call = callById.get(p.callId);
                  return (
                    <div key={p.id} className="px-5 py-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {call?.title || p.callId}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          {formatKes(p.amountDue)} · Due {formatDateShort(call?.deadlineAt)} ·{' '}
                          <span
                            className={
                              p.status === 'Pending Verification' ? 'text-amber-700 font-medium' : 'text-red-700 font-medium'
                            }
                          >
                            {p.status}
                          </span>
                          {p.mpesaCode ? ` (${p.mpesaCode})` : ''}
                        </p>
                      </div>
                      {p.status === 'Unpaid' ? (
                        <button
                          onClick={() => onOpenPayModal(p)}
                          className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Pay via M-Pesa
                        </button>
                      ) : (
                        <span className="text-xs text-amber-800 font-medium whitespace-nowrap shrink-0">
                          Awaiting Treasurer
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Welfare Claims Snapshot */}
          <div className="bg-white border border-slate-200 rounded-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">Recent Welfare Incidents</h2>
              <button
                onClick={() => onNavigate('welfare')}
                className="text-xs font-medium text-blue-900 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage Cases <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {state.cases.slice(0, 4).map((c) => {
                const sigCount =
                  (c.approvals.chairman ? 1 : 0) +
                  (c.approvals.secretary ? 1 : 0) +
                  (c.approvals.treasurer ? 1 : 0);
                return (
                  <div key={c.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {c.caseNumber} · {c.type} — {c.affectedMemberName} ({c.affectedMembershipNumber})
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {formatKes(c.benefitAmount)} · {sigCount}/3 Official Approvals · {c.status}
                      </p>
                    </div>
                    <button
                      onClick={() => onNavigate('welfare')}
                      className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Inspect
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 5 cols: Public Notifications & SMS Broadcast Log */}
        <div className="lg:col-span-5 space-y-6">
          {currentUser.role === 'Treasurer' && pendingVerifications.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {pendingVerifications.length} M-Pesa Payment(s) Awaiting Verification
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirm transaction codes to issue digital receipts & replenish reserve.
                </p>
              </div>
              <button
                onClick={() => onNavigate('contributions')}
                className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Verify Queue
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-800" />
                <h2 className="text-base font-semibold text-slate-900">Group Notifications & SMS Feed</h2>
              </div>
              <span className="text-xs text-slate-500">Visible to all members</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {state.notifications.map((n) => (
                <div key={n.id} className="px-5 py-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-blue-900">{n.category}</span>
                    <span className="font-mono tabular-nums">{formatDateTime(n.createdAt)}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <p className="text-[11px] font-mono text-slate-500 pt-1">
                    SMS Dispatched ({n.smsRecipientsCount} recipient{n.smsRecipientsCount === 1 ? '' : 's'}):{' '}
                    {n.smsPreview}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <ReserveModal
        open={reserveModalOpen}
        onClose={() => setReserveModalOpen(false)}
        currentBalance={state.emergencyReserveBalance}
        targetBalance={state.emergencyTarget}
        onStateUpdate={onStateUpdate}
      />
    </div>
  );
}
