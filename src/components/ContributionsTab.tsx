import { useState, type FormEvent } from 'react';
import { Bell, CheckCircle2, PlusCircle, Printer, Receipt, Search, Smartphone, X } from 'lucide-react';
import {
  apiRequest,
  enqueueOfflineAction,
  formatDateShort,
  formatDateTime,
  formatKes,
} from '../lib/api';
import type { ContributionCall, ContributionPayment, Member, SystemState } from '../types';

interface ContributionsTabProps {
  state: SystemState;
  currentUser: Member;
  isOffline: boolean;
  onStateUpdate: (next: SystemState) => void;
  onOfflineQueued: () => void;
  payModalTarget: ContributionPayment | null;
  setPayModalTarget: (p: ContributionPayment | null) => void;
}

export function ContributionsTab({
  state,
  currentUser,
  isOffline,
  onStateUpdate,
  onOfflineQueued,
  payModalTarget,
  setPayModalTarget,
}: ContributionsTabProps) {
  const isTreasurer = currentUser.role === 'Treasurer';
  const isPrincipal =
    currentUser.role === 'Chairman' ||
    currentUser.role === 'Secretary' ||
    currentUser.role === 'Treasurer';

  const [selectedCallId, setSelectedCallId] = useState<string>(state.calls[0]?.id || '');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Pending Verification' | 'Unpaid'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Payment modal state (Rule 36: Treasurer M-Pesa number fetched ONLY when member clicks Pay)
  const [mpesaInstructions, setMpesaInstructions] = useState<{
    treasurerName: string;
    treasurerMpesaNumber: string;
    instructions: string;
  } | null>(null);
  const [mpesaCodeInput, setMpesaCodeInput] = useState('');

  // Receipt modal
  const [receiptPayment, setReceiptPayment] = useState<ContributionPayment | null>(null);

  // Treasurer manual contribution recording modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualPaymentId, setManualPaymentId] = useState('');
  const [manualMethod, setManualMethod] = useState<'M-Pesa' | 'Cash'>('M-Pesa');
  const [manualMpesaCode, setManualMpesaCode] = useState('');

  const selectedCall: ContributionCall | undefined =
    state.calls.find((c) => c.id === selectedCallId) || state.calls[0];

  const callPayments = state.payments.filter((p) => p.callId === selectedCall?.id);
  const filteredPayments = callPayments.filter((p) => {
    if (statusFilter !== 'All' && p.status !== statusFilter) return false;
    if (
      searchQuery &&
      !p.memberName.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !p.membershipNumber.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const totalCollected = callPayments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amountPaid, 0);
  const totalExpected = callPayments.reduce((sum, p) => sum + p.amountDue, 0);
  const paidCount = callPayments.filter((p) => p.status === 'Paid').length;

  const openPaymentModal = async (p: ContributionPayment) => {
    setPayModalTarget(p);
    setMpesaCodeInput('');
    setMpesaInstructions(null);
    setError('');
    try {
      const details = await apiRequest<{
        treasurerName: string;
        treasurerMpesaNumber: string;
        instructions: string;
      }>('/api/payment-details');
      setMpesaInstructions(details);
    } catch {
      setMpesaInstructions({
        treasurerName: state.treasurerName,
        treasurerMpesaNumber: '0720402136',
        instructions: 'Send via M-Pesa to Treasurer 0720402136 (Isaac Chege) and enter the confirmation code.',
      });
    }
  };

  const handleSubmitMpesa = async (e: FormEvent) => {
    e.preventDefault();
    if (!payModalTarget) return;
    setError('');
    const cleanCode = mpesaCodeInput.trim().toUpperCase();
    if (cleanCode.length < 6) {
      setError('Enter a valid M-Pesa transaction code (at least 6 characters).');
      return;
    }

    if (isOffline) {
      enqueueOfflineAction({
        type: 'SUBMIT_MPESA',
        label: `M-Pesa code ${cleanCode} (${payModalTarget.membershipNumber})`,
        payload: { paymentId: payModalTarget.id, mpesaCode: cleanCode },
      });
      onOfflineQueued();
      setPayModalTarget(null);
      return;
    }

    try {
      setBusyId(payModalTarget.id);
      const res = await apiRequest<{ state: SystemState }>('/api/payments/submit-mpesa', {
        method: 'POST',
        body: JSON.stringify({ paymentId: payModalTarget.id, mpesaCode: cleanCode }),
      });
      onStateUpdate(res.state);
      setPayModalTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit M-Pesa reference');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmPayment = async (p: ContributionPayment, method: 'M-Pesa' | 'Cash') => {
    setError('');
    if (isOffline) {
      enqueueOfflineAction({
        type: 'RECORD_PAYMENT',
        label: `Confirm ${method} payment for ${p.memberName}`,
        payload: { paymentId: p.id, method, mpesaCode: p.mpesaCode },
      });
      onOfflineQueued();
      return;
    }

    try {
      setBusyId(p.id);
      const res = await apiRequest<{ payment: ContributionPayment; state: SystemState }>(
        '/api/payments/confirm',
        {
          method: 'POST',
          body: JSON.stringify({
            paymentId: p.id,
            method,
            mpesaCode: p.mpesaCode,
          }),
        }
      );
      onStateUpdate(res.state);
      setReceiptPayment(res.payment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm payment');
    } finally {
      setBusyId(null);
    }
  };

  const openManualModal = (target?: ContributionPayment) => {
    const unpaidOrPending = callPayments.filter((p) => p.status !== 'Paid');
    const chosen = target || unpaidOrPending[0];
    setManualPaymentId(chosen?.id || '');
    setManualMethod(chosen?.method === 'Cash' ? 'Cash' : 'M-Pesa');
    setManualMpesaCode(chosen?.mpesaCode || '');
    setError('');
    setManualOpen(true);
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const target = state.payments.find((p) => p.id === manualPaymentId);
    if (!target) {
      setError('Select an unpaid or pending member contribution to record.');
      return;
    }
    const cleanCode = manualMethod === 'M-Pesa' ? manualMpesaCode.trim().toUpperCase() : undefined;
    if (manualMethod === 'M-Pesa' && cleanCode && cleanCode.length < 4) {
      setError('Enter a valid M-Pesa code or leave it blank to auto-tag MPESA-CONF.');
      return;
    }
    setManualOpen(false);
    await handleConfirmPayment(
      { ...target, mpesaCode: cleanCode },
      manualMethod
    );
  };

  const handleSendReminder = async () => {
    if (!selectedCall) return;
    setError('');
    setBusyId('remind');
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/notifications/remind', {
        method: 'POST',
        body: JSON.stringify({ callId: selectedCall.id }),
      });
      onStateUpdate(res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to broadcast reminder');
    } finally {
      setBusyId(null);
    }
  };

  const receiptCall = receiptPayment ? state.calls.find((c) => c.id === receiptPayment.callId) : undefined;

  return (
    <div className="space-y-6">
      {/* Contribution Calls Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {state.calls.map((c) => {
          const ps = state.payments.filter((p) => p.callId === c.id);
          const paid = ps.filter((p) => p.status === 'Paid').length;
          const active = selectedCall?.id === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCallId(c.id)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-950 text-white border-blue-950'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-900'
              }`}
            >
              <div className={`text-[11px] font-medium ${active ? 'text-blue-200' : 'text-slate-500'}`}>
                {c.fund} · {c.category}
              </div>
              <div className="mt-1 text-sm font-semibold line-clamp-2">{c.title}</div>
              <div
                className={`mt-3 text-xs font-mono tabular-nums flex items-center justify-between ${
                  active ? 'text-blue-100' : 'text-slate-600'
                }`}
              >
                <span>{formatKes(c.amountPerMember)}/member</span>
                <span>
                  {paid}/{ps.length} Paid
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Selected Call Summary & Toolbar */}
      {selectedCall && (
        <div className="bg-white border border-slate-200 rounded-xl">
          <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500">
                {selectedCall.fund} · Due {formatDateShort(selectedCall.deadlineAt)} · {selectedCall.status}
              </div>
              <h2 className="mt-1 text-base font-semibold text-slate-900">{selectedCall.title}</h2>
              <p className="mt-0.5 text-xs text-slate-600">{selectedCall.notes}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <div className="text-right">
                <p className="text-[11px] text-slate-500">Collected / Expected</p>
                <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                  {formatKes(totalCollected)} / {formatKes(totalExpected)} ({paidCount}/{callPayments.length})
                </p>
              </div>
              {isTreasurer && paidCount < callPayments.length && (
                <button
                  type="button"
                  onClick={() => openManualModal()}
                  className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-xs font-medium text-white rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  Record Contribution
                </button>
              )}
              {isPrincipal && paidCount < callPayments.length && (
                <button
                  onClick={handleSendReminder}
                  disabled={busyId === 'remind'}
                  className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-800 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5 text-amber-700" />
                  Send SMS & App Reminder
                </button>
              )}
            </div>
          </div>

          {/* Search & Status Filter */}
          <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search member or EUG ID..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/20"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(['All', 'Unpaid', 'Pending Verification', 'Paid'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Member Transparent Ledger Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Member Name</th>
                  <th className="py-3 px-4 text-right">Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Method & Reference</th>
                  <th className="py-3 px-4">Receipt</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-medium text-slate-700">{p.membershipNumber}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {p.memberName}
                      {p.memberId === currentUser.id && (
                        <span className="ml-1.5 text-[11px] text-blue-800 font-normal">(You)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {formatKes(p.amountDue)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          p.status === 'Paid'
                            ? 'text-blue-800'
                            : p.status === 'Pending Verification'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {p.method ? `${p.method}${p.mpesaCode ? ` · ${p.mpesaCode}` : ''}` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {p.receiptNumber ? (
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(p)}
                          className="text-blue-900 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          {p.receiptNumber}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {p.memberId === currentUser.id && p.status === 'Unpaid' && (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(p)}
                            className="px-2.5 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded-md font-medium whitespace-nowrap cursor-pointer"
                          >
                            Pay M-Pesa
                          </button>
                        )}
                        {isTreasurer && p.status === 'Pending Verification' && (
                          <button
                            type="button"
                            onClick={() => openManualModal(p)}
                            disabled={busyId === p.id}
                            className="px-2.5 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded-md font-medium whitespace-nowrap cursor-pointer"
                          >
                            Verify / Record
                          </button>
                        )}
                        {isTreasurer && p.status === 'Unpaid' && (
                          <button
                            type="button"
                            onClick={() => openManualModal(p)}
                            disabled={busyId === p.id}
                            className="px-2.5 py-1 border border-blue-900 text-blue-900 hover:bg-blue-50 rounded-md font-medium whitespace-nowrap cursor-pointer"
                          >
                            Record Payment
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pay via M-Pesa Modal — Reveals Treasurer M-Pesa Number ONLY here (Rule 36) */}
      {payModalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-blue-800" />
                <h2 className="text-base font-semibold text-slate-900">M-Pesa Contribution Payment</h2>
              </div>
              <button
                onClick={() => setPayModalTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 space-y-1.5">
                <p className="text-xs font-medium text-blue-900">Send M-Pesa Payment to Treasurer</p>
                <p className="text-xl font-semibold font-mono text-blue-950">
                  {mpesaInstructions?.treasurerMpesaNumber || 'Loading...'}
                </p>
                <p className="text-xs text-blue-900">
                  Recipient: <span className="font-semibold">{mpesaInstructions?.treasurerName || 'Isaac Chege'}</span>{' '}
                  · Amount: <span className="font-mono font-semibold">{formatKes(payModalTarget.amountDue)}</span>
                </p>
              </div>

              <form onSubmit={handleSubmitMpesa} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Enter M-Pesa Transaction Code
                  </label>
                  <input
                    type="text"
                    required
                    value={mpesaCodeInput}
                    onChange={(e) => setMpesaCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g. UBM94K7P21"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Treasurer Isaac Chege will verify this code and issue your digital receipt & SMS confirmation.
                  </p>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPayModalTarget(null)}
                    className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === payModalTarget.id}
                    className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                  >
                    {isOffline ? 'Save Offline & Sync Later' : 'Submit M-Pesa Code'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Digital Receipt Modal */}
      {receiptPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print">
              <div className="flex items-center gap-2 text-blue-900">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-sm font-semibold">Official Digital Receipt</span>
              </div>
              <button
                onClick={() => setReceiptPayment(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 p-5 border border-slate-200 rounded-lg space-y-3 text-xs">
              <div className="text-center border-b border-slate-200 pb-3">
                <p className="text-sm font-bold tracking-tight text-slate-900">ENDARASHA UNITED GROUP</p>
                <p className="text-[11px] text-slate-500">Welfare Management System · Official Payment Receipt</p>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt Number</span>
                <span className="font-mono font-semibold text-slate-900">{receiptPayment.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Member</span>
                <span className="font-medium text-slate-900">
                  {receiptPayment.memberName} ({receiptPayment.membershipNumber})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Purpose</span>
                <span className="font-medium text-slate-900 text-right max-w-[60%]">
                  {receiptCall?.title || receiptPayment.callId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-mono font-semibold text-blue-900">
                  {formatKes(receiptPayment.amountPaid)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method</span>
                <span className="font-mono text-slate-900">
                  {receiptPayment.method}
                  {receiptPayment.mpesaCode ? ` (${receiptPayment.mpesaCode})` : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date Confirmed</span>
                <span className="font-mono text-slate-700">{formatDateTime(receiptPayment.verifiedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Confirmed By</span>
                <span className="text-slate-800">{receiptPayment.verifiedBy || 'Isaac Chege (Treasurer)'}</span>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Treasurer Manual Contribution Recording Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-blue-900" />
                <h2 className="text-base font-semibold text-slate-900">Record Member Contribution</h2>
              </div>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-slate-500">Contribution Call</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">{selectedCall?.title}</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Member (Unpaid or Pending Verification)
                </label>
                <select
                  required
                  value={manualPaymentId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setManualPaymentId(id);
                    const found = callPayments.find((p) => p.id === id);
                    if (found?.mpesaCode) {
                      setManualMethod('M-Pesa');
                      setManualMpesaCode(found.mpesaCode);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {callPayments
                    .filter((p) => p.status !== 'Paid')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.membershipNumber} · {p.memberName} ({formatKes(p.amountDue)} — {p.status})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['M-Pesa', 'Cash'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setManualMethod(m)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                        manualMethod === m
                          ? 'bg-blue-950 text-white border-blue-950'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {manualMethod === 'M-Pesa' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    M-Pesa Transaction Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={manualMpesaCode}
                    onChange={(e) => setManualMpesaCode(e.target.value.toUpperCase())}
                    placeholder="e.g. UBM94K7P21"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Enter the M-Pesa confirmation code received on 0720402136, or leave blank if already verified.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  {isOffline ? 'Queue Confirmation' : 'Confirm & Issue Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
