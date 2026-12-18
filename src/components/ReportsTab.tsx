import { useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, Printer, X } from 'lucide-react';
import { apiRequest, downloadCsv, formatDateShort, formatKes } from '../lib/api';
import type { FundAccount, Member, SystemState } from '../types';
import { ReserveModal } from './ReserveModal';

interface ReportsTabProps {
  state: SystemState;
  currentUser: Member;
  onStateUpdate: (next: SystemState) => void;
}

type ReportType = 'daily' | 'member' | 'welfare' | 'emergency' | 'annual';

export function ReportsTab({ state, currentUser, onStateUpdate }: ReportsTabProps) {
  const isTreasurer = currentUser.role === 'Treasurer';
  const [activeReport, setActiveReport] = useState<ReportType>('annual');
  const [selectedMemberId, setSelectedMemberId] = useState(currentUser.id);
  const [selectedDate, setSelectedDate] = useState('2026-12-07');

  // Treasurer record expense modal
  const [expOpen, setExpOpen] = useState(false);
  const [expFund, setExpFund] = useState<FundAccount>('AGM & Party Fund');
  const [expCat, setExpCat] = useState('Catering & Refreshments');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [reserveOpen, setReserveOpen] = useState(false);
  const [error, setError] = useState('');

  const callMap = new Map(state.calls.map((c) => [c.id, c]));
  const paidPayments = state.payments.filter((p) => p.status === 'Paid');

  // Compute strict separated fund totals
  const welfareCollected = paidPayments
    .filter((p) => callMap.get(p.callId)?.fund === 'Welfare Fund')
    .reduce((s, p) => s + p.amountPaid, 0);
  const welfareDisbursed = state.cases
    .filter((c) => c.status === 'Approved - Disbursed')
    .reduce((s, c) => s + c.benefitAmount, 0);
  const welfareExpenses = state.expenses
    .filter((e) => e.fund === 'Welfare Fund')
    .reduce((s, e) => s + e.amount, 0);

  const agmCollected = paidPayments
    .filter((p) => callMap.get(p.callId)?.fund === 'AGM & Party Fund')
    .reduce((s, p) => s + p.amountPaid, 0);
  const agmExpenses = state.expenses
    .filter((e) => e.fund === 'AGM & Party Fund')
    .reduce((s, e) => s + e.amount, 0);
  const reserveAdjustments = state.reserveAdjustments || [];
  const reserveAdjustmentDelta = reserveAdjustments.reduce((s, r) => s + r.amount, 0);

  const dailyPayments = paidPayments.filter((p) => (p.verifiedAt || '').slice(0, 10) === selectedDate);
  const memberPayments = state.payments.filter((p) => p.memberId === selectedMemberId);
  const selectedMember = state.members.find((m) => m.id === selectedMemberId);

  const handleRecordExpense = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          fund: expFund,
          category: expCat,
          description: expDesc,
          amount: Number(expAmount),
          date: expDate,
        }),
      });
      onStateUpdate(res.state);
      setExpOpen(false);
      setExpDesc('');
      setExpAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record expenditure');
    }
  };

  const handleExportReport = () => {
    if (activeReport === 'daily') {
      downloadCsv(
        `Endarasha_Daily_Contributions_${selectedDate}.csv`,
        ['Receipt', 'Membership No', 'Member Name', 'Purpose', 'Method', 'M-Pesa Ref', 'Amount Paid'],
        dailyPayments.map((p) => [
          p.receiptNumber || '',
          p.membershipNumber,
          p.memberName,
          callMap.get(p.callId)?.title || p.callId,
          p.method || '',
          p.mpesaCode || '',
          p.amountPaid,
        ])
      );
    } else if (activeReport === 'member') {
      downloadCsv(
        `Endarasha_Statement_${selectedMember?.membershipNumber || 'member'}.csv`,
        ['Contribution Call', 'Fund', 'Due', 'Paid', 'Status', 'Method', 'Receipt'],
        memberPayments.map((p) => [
          callMap.get(p.callId)?.title || p.callId,
          callMap.get(p.callId)?.fund || '',
          p.amountDue,
          p.amountPaid,
          p.status,
          p.method || '',
          p.receiptNumber || '',
        ])
      );
    } else if (activeReport === 'welfare') {
      downloadCsv(
        'Endarasha_Death_Illness_Assistance_Report.csv',
        ['Case No', 'Type', 'Member', 'Reported', 'Status', 'Benefit Paid'],
        state.cases.map((c) => [
          c.caseNumber,
          c.type,
          `${c.affectedMemberName} (${c.affectedMembershipNumber})`,
          c.reportedAt.slice(0, 10),
          c.status,
          c.status === 'Approved - Disbursed' ? c.benefitAmount : 0,
        ])
      );
    } else if (activeReport === 'emergency') {
      downloadCsv(
        'Endarasha_Emergency_Reserve_Statement.csv',
        ['Date', 'Reference', 'Action', 'Reason', 'Change (KES)', 'New Balance (KES)', 'Recorded By'],
        reserveAdjustments.map((r) => [
          r.date,
          r.reference,
          r.mode,
          r.reason,
          r.amount,
          r.newBalance,
          r.recordedBy,
        ])
      );
    } else {
      downloadCsv(
        'Endarasha_Annual_Financial_Statement.csv',
        ['Account', 'Item', 'Amount (KES)'],
        [
          ['Welfare Fund', 'Total Contributions Collected', welfareCollected],
          ['Welfare Fund', 'Total Welfare Benefits Disbursed', -welfareDisbursed],
          ['Welfare Fund', 'Burial & Welfare Expenses', -welfareExpenses],
          ...(reserveAdjustmentDelta !== 0
            ? [['Welfare Fund', 'Emergency Reserve Adjustments', reserveAdjustmentDelta]]
            : []),
          [
            'Welfare Fund',
            'Net Welfare & Reserve Balance',
            welfareCollected - welfareDisbursed - welfareExpenses + reserveAdjustmentDelta,
          ],
          ['AGM & Party Fund', 'Total AGM & Party Contributions', agmCollected],
          ['AGM & Party Fund', 'Total AGM & Party Expenditure', -agmExpenses],
          ['AGM & Party Fund', 'Net AGM & Party Balance', agmCollected - agmExpenses],
        ]
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'annual', label: 'Annual Financial Statement' },
              { id: 'daily', label: 'Daily Contributions' },
              { id: 'member', label: 'Member Statement' },
              { id: 'welfare', label: 'Death & Illness Report' },
              { id: 'emergency', label: 'Emergency Reserve' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setActiveReport(r.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                activeReport === r.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isTreasurer && (
            <>
              <button
                type="button"
                onClick={() => setReserveOpen(true)}
                className="px-3.5 py-2 bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit / Record Reserve
              </button>
              <button
                type="button"
                onClick={() => setExpOpen(true)}
                className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Record Expense
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExportReport}
            className="px-3 py-2 border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {/* Report 1: Annual Financial Statement (Two Isolated Funds) */}
      {activeReport === 'annual' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <p className="text-xs text-slate-500">Account 1 (Isolated)</p>
                <h2 className="text-base font-semibold text-slate-900">Welfare & Emergency Fund Statement</h2>
              </div>
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Emergency Reserve + Replenishment + Transport Inflows</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {formatKes(welfareCollected)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Welfare Claims Disbursed (Death & Illness)</dt>
                  <dd className="font-mono tabular-nums text-red-700">-{formatKes(welfareDisbursed)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Burial Representative Transport & Welfare Expenses</dt>
                  <dd className="font-mono tabular-nums text-red-700">-{formatKes(welfareExpenses)}</dd>
                </div>
                {reserveAdjustmentDelta !== 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Emergency Reserve Recorded Adjustments</dt>
                    <dd
                      className={`font-mono tabular-nums font-medium ${
                        reserveAdjustmentDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {reserveAdjustmentDelta >= 0 ? '+' : '-'}
                      {formatKes(Math.abs(reserveAdjustmentDelta))}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-slate-200 text-sm font-semibold">
                  <dt className="text-slate-900">Net Welfare Account Balance</dt>
                  <dd className="font-mono tabular-nums text-blue-900">
                    {formatKes(welfareCollected - welfareDisbursed - welfareExpenses + reserveAdjustmentDelta)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <p className="text-xs text-slate-500">Account 2 (Isolated)</p>
                <h2 className="text-base font-semibold text-slate-900">Annual Meeting & End-of-Year Party Fund</h2>
              </div>
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-600">AGM & Party Member Contributions Collected</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {formatKes(agmCollected)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Venue, Catering & Meeting Expenditure</dt>
                  <dd className="font-mono tabular-nums text-red-700">-{formatKes(agmExpenses)}</dd>
                </div>
                <div className="flex justify-between pt-3 border-t border-slate-200 text-sm font-semibold">
                  <dt className="text-slate-900">Net AGM & Party Account Balance</dt>
                  <dd className="font-mono tabular-nums text-blue-900">
                    {formatKes(agmCollected - agmExpenses)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Complete Expenditure Ledger */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Group Expenditure Ledger</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-500">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Ref</th>
                    <th className="py-3 px-4">Account</th>
                    <th className="py-3 px-4">Category & Description</th>
                    <th className="py-3 px-4">Recorded By</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td className="py-3 px-4 font-mono text-slate-600">{formatDateShort(exp.date)}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{exp.receiptRef}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{exp.fund}</td>
                      <td className="py-3 px-4 text-slate-700">
                        <span className="font-medium text-slate-900">{exp.category}</span> — {exp.description}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{exp.recordedBy}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatKes(exp.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Report 2: Daily Contribution Report */}
      {activeReport === 'daily' && (
        <div className="bg-white border border-slate-200 rounded-xl">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Daily Contribution Report</h2>
              <p className="text-xs text-slate-500">
                Total confirmed on {formatDateShort(selectedDate)}:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatKes(dailyPayments.reduce((s, p) => s + p.amountPaid, 0))}
                </span>
              </p>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-500">
                  <th className="py-3 px-4">Receipt No.</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Contribution</th>
                  <th className="py-3 px-4">Method / M-Pesa Ref</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dailyPayments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No payments confirmed on {formatDateShort(selectedDate)}. Try 2026-12-07 or 2026-12-08.
                    </td>
                  </tr>
                ) : (
                  dailyPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-mono text-slate-700">{p.receiptNumber}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {p.memberName} ({p.membershipNumber})
                      </td>
                      <td className="py-3 px-4 text-slate-700">{callMap.get(p.callId)?.title}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {p.method} {p.mpesaCode ? `· ${p.mpesaCode}` : ''}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatKes(p.amountPaid)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report 3: Individual Member Statement */}
      {activeReport === 'member' && (
        <div className="bg-white border border-slate-200 rounded-xl">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Individual Member Contribution Statement</h2>
              <p className="text-xs text-slate-500">
                Total Paid:{' '}
                <span className="font-mono font-semibold text-blue-900">
                  {formatKes(memberPayments.reduce((s, p) => s + p.amountPaid, 0))}
                </span>{' '}
                · Outstanding:{' '}
                <span className="font-mono font-semibold text-red-700">
                  {formatKes(
                    memberPayments
                      .filter((p) => p.status !== 'Paid')
                      .reduce((s, p) => s + p.amountDue, 0)
                  )}
                </span>
              </p>
            </div>
            <select
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.membershipNumber} — {m.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-500">
                  <th className="py-3 px-4">Contribution Call</th>
                  <th className="py-3 px-4">Fund</th>
                  <th className="py-3 px-4 text-right">Due</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {memberPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {callMap.get(p.callId)?.title || p.callId}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{callMap.get(p.callId)?.fund}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatKes(p.amountDue)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatKes(p.amountPaid)}</td>
                    <td className="py-3 px-4 font-medium">{p.status}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{p.receiptNumber || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report 4: Death & Illness Assistance Report */}
      {activeReport === 'welfare' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Death & Illness Assistance Report</h2>
            <p className="text-xs text-slate-500">
              Complete log of reported welfare claims, 3-official approvals, and disbursements.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-500">
                  <th className="py-3 px-4">Case No.</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Affected Member</th>
                  <th className="py-3 px-4">Reported</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Disbursed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.cases.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-mono font-medium text-slate-800">{c.caseNumber}</td>
                    <td className="py-3 px-4">{c.type}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {c.affectedMemberName} ({c.affectedMembershipNumber})
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">{formatDateShort(c.reportedAt)}</td>
                    <td className="py-3 px-4">{c.status}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                      {c.status === 'Approved - Disbursed' ? formatKes(c.benefitAmount) : 'KES 0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Report 5: Emergency Preparedness Fund Statement */}
      {activeReport === 'emergency' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Emergency Preparedness Fund & Burial Transport Statement
                </h2>
                <p className="text-xs text-slate-500">
                  Permanent {formatKes(state.emergencyTarget)} reserve (KES 500 startup per member) replenished after each claim.
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-slate-500">Current Emergency Reserve</p>
                  <p className="text-xl font-semibold font-mono tabular-nums text-blue-900">
                    {formatKes(state.emergencyReserveBalance)} / {formatKes(state.emergencyTarget)}
                  </p>
                </div>
                {isTreasurer && (
                  <button
                    type="button"
                    onClick={() => setReserveOpen(true)}
                    className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer no-print"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Record / Edit Reserve
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-lg border border-slate-200">
                <p className="text-slate-500">Startup Preparedness Collected</p>
                <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
                  {formatKes(
                    paidPayments
                      .filter((p) => callMap.get(p.callId)?.category === 'Emergency Preparedness')
                      .reduce((s, p) => s + p.amountPaid, 0)
                  )}
                </p>
              </div>
              <div className="p-4 rounded-lg border border-slate-200">
                <p className="text-slate-500">Replenishment Collected</p>
                <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
                  {formatKes(
                    paidPayments
                      .filter((p) => callMap.get(p.callId)?.category === 'Welfare Replenishment')
                      .reduce((s, p) => s + p.amountPaid, 0)
                  )}
                </p>
              </div>
              <div className="p-4 rounded-lg border border-slate-200">
                <p className="text-slate-500">Treasurer Reserve Adjustments</p>
                <p
                  className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
                    reserveAdjustmentDelta >= 0 ? 'text-slate-900' : 'text-red-700'
                  }`}
                >
                  {reserveAdjustmentDelta >= 0 ? '+' : '-'}
                  {formatKes(Math.abs(reserveAdjustmentDelta))}
                </p>
              </div>
              <div className="p-4 rounded-lg border border-slate-200">
                <p className="text-slate-500">Burial Transport Net Balance</p>
                <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
                  {formatKes(state.burialTransportBalance)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Emergency Reserve Adjustments & Manual Entries
                </h3>
                <p className="text-xs text-slate-500">
                  Audit ledger of manual additions, deductions, and balance edits recorded by the Treasurer.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-500">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Ref</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Recorded By</th>
                    <th className="py-3 px-4 text-right">Change</th>
                    <th className="py-3 px-4 text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reserveAdjustments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No manual Emergency Reserve adjustments have been recorded yet.
                      </td>
                    </tr>
                  ) : (
                    reserveAdjustments.map((adj) => (
                      <tr key={adj.id}>
                        <td className="py-3 px-4 font-mono text-slate-600">{formatDateShort(adj.date)}</td>
                        <td className="py-3 px-4 font-mono text-slate-700">{adj.reference}</td>
                        <td className="py-3 px-4 font-medium text-slate-800">{adj.mode}</td>
                        <td className="py-3 px-4 text-slate-700">{adj.reason}</td>
                        <td className="py-3 px-4 text-slate-600">{adj.recordedBy}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-medium ${
                            adj.amount >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {adj.amount >= 0 ? '+' : '-'}
                          {formatKes(Math.abs(adj.amount))}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatKes(adj.newBalance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Treasurer Record Expenditure Modal */}
      {expOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Record Group Expenditure</h2>
              <button onClick={() => setExpOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRecordExpense} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Source Fund Account</label>
                <select
                  value={expFund}
                  onChange={(e) => setExpFund(e.target.value as FundAccount)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="AGM & Party Fund">AGM & Party Fund</option>
                  <option value="Welfare Fund">Welfare Fund (Burial Transport / Welfare)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <input
                  type="text"
                  required
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Amount (KES)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExpOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Save Expenditure
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ReserveModal
        open={reserveOpen}
        onClose={() => setReserveOpen(false)}
        currentBalance={state.emergencyReserveBalance}
        targetBalance={state.emergencyTarget}
        onStateUpdate={onStateUpdate}
      />
    </div>
  );
}
