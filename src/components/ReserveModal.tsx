import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { apiRequest, formatKes } from '../lib/api';
import type { ReserveAdjustmentMode, SystemState } from '../types';

interface ReserveModalProps {
  open: boolean;
  onClose: () => void;
  currentBalance: number;
  targetBalance: number;
  onStateUpdate: (next: SystemState) => void;
}

export function ReserveModal({
  open,
  onClose,
  currentBalance,
  targetBalance,
  onStateUpdate,
}: ReserveModalProps) {
  const [mode, setMode] = useState<ReserveAdjustmentMode>('Set Balance');
  const [amount, setAmount] = useState<string>(String(currentBalance));
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setMode('Set Balance');
      setAmount(String(currentBalance));
      setDate(new Date().toISOString().slice(0, 10));
      setReason('');
      setError('');
    }
  }, [open, currentBalance]);

  if (!open) return null;

  const handleModeChange = (nextMode: ReserveAdjustmentMode) => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'Set Balance') {
      setAmount(String(currentBalance));
    } else {
      setAmount('');
    }
  };

  const numericInput = Number(amount);
  const hasValidNum = Number.isFinite(numericInput) && (mode === 'Set Balance' ? numericInput >= 0 : numericInput > 0);
  const rounded = hasValidNum ? Math.round(numericInput) : 0;
  const previewDelta =
    !hasValidNum
      ? 0
      : mode === 'Add'
        ? rounded
        : mode === 'Deduct'
          ? -rounded
          : rounded - currentBalance;
  const previewNewBalance = currentBalance + previewDelta;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!hasValidNum) {
      setError(
        mode === 'Set Balance'
          ? 'Enter a valid reserve balance of KES 0 or greater.'
          : 'Enter a valid positive KES amount.'
      );
      return;
    }
    if (!reason.trim()) {
      setError('Please enter a reason or reference note for the audit log.');
      return;
    }
    if (previewNewBalance < 0) {
      setError(`Emergency Reserve balance cannot go below KES 0.`);
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/reserve', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          amount: rounded,
          reason: reason.trim(),
          date,
        }),
      });
      onStateUpdate(res.state);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update Emergency Preparedness Reserve.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-900" />
            <h2 className="text-base font-semibold text-slate-900">
              Record / Edit Emergency Reserve
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
            <div>
              <p className="text-slate-500">Current Reserve Balance</p>
              <p className="text-base font-semibold font-mono tabular-nums text-slate-900">
                {formatKes(currentBalance)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">Group Target</p>
              <p className="text-sm font-medium font-mono tabular-nums text-slate-700">
                {formatKes(targetBalance)}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Action</label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'Set Balance', label: 'Edit Balance' },
                  { id: 'Add', label: 'Add Money' },
                  { id: 'Deduct', label: 'Deduct' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleModeChange(opt.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                    mode === opt.id
                      ? 'bg-white text-blue-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {mode === 'Set Balance' ? 'New Balance (KES)' : 'Amount (KES)'}
              </label>
              <input
                type="number"
                min={mode === 'Set Balance' ? 0 : 1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={mode === 'Set Balance' ? String(currentBalance) : 'e.g. 5000'}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason / Reference Note
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Opening cash balance, M-Pesa/Bank reconciliation, Reserve top-up"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {hasValidNum && (
            <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-xs flex items-center justify-between">
              <span className="text-blue-900 font-medium">Resulting Reserve Balance</span>
              <span className="font-mono tabular-nums font-semibold text-blue-950">
                {formatKes(previewNewBalance)}{' '}
                <span className={previewDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                  ({previewDelta >= 0 ? '+' : '-'}
                  {formatKes(Math.abs(previewDelta))})
                </span>
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : mode === 'Set Balance' ? 'Update Reserve' : 'Save Reserve Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
