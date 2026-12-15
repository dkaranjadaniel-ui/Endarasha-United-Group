import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Phone, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Member } from '../types';

interface LoginScreenProps {
  onAuthenticated: (token: string, member: Member) => void;
}

const QUICK_ACCOUNTS = [
  { label: 'Benard Kariuki', role: 'Chairman', phone: '0725488636' },
  { label: 'Daniel Mathenge', role: 'Secretary', phone: '0723296780' },
  { label: 'Isaac Chege', role: 'Treasurer', phone: '0720402136' },
  { label: 'Regina Kibe', role: 'Vice Chairperson', phone: '0724042749' },
  { label: 'Augustine Ndiritu', role: 'Coordinator/Whip', phone: '0720250189' },
  { label: 'Ann Kamaku', role: 'Coordinator/Whip', phone: '0721163230' },
  { label: 'Paul Njoroge', role: 'Member (EUG029)', phone: '0711822067' },
  { label: 'Timothy Kabatha', role: 'Member (EUG036 · Unpaid)', phone: '0721677638' },
];

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [phoneNumber, setPhoneNumber] = useState('0725488636');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; member: Member }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber, password }),
      });
      onAuthenticated(res.token, res.member);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0047AB] via-[#005CE6] to-[#02388A] flex flex-col lg:flex-row">
      {/* Left Institutional Summary with Orbital Visual Format */}
      <div className="lg:w-[48%] text-white p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#F59E0B] border-[3px] border-[#FDE68A] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">ENDARASHA UNITED GROUP</p>
              <p className="text-xs text-blue-100/85">Welfare Management System</p>
            </div>
          </div>

          <h1 className="mt-8 text-3xl lg:text-4xl font-semibold tracking-tight text-white text-balance leading-tight">
            Mutual welfare, emergency preparedness, and transparent group accounts.
          </h1>
          <p className="mt-3 text-sm lg:text-base text-blue-100/85 leading-relaxed max-w-lg">
            Member portal for all 37 registered active members (EUG001–EUG037). Track death and hospitalisation
            claims, verify M-Pesa contributions, review the Emergency Preparedness Reserve, and access AGM &
            By-Laws records.
          </p>

          {/* Miniature Orbital Diagram Preview */}
          <div className="hidden sm:flex items-center justify-center my-8">
            <div className="relative w-[290px] h-[290px]">
              <div
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[210px] h-[210px] rounded-full border-2 border-blue-200/30"
              />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full bg-[#F59E0B] border-[6px] border-[#FDE68A]/90 shadow-lg flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-bold text-white underline decoration-white/80 underline-offset-2">
                  ENDARASHA
                </span>
                <span className="text-[9px] text-amber-50 mt-0.5">Welfare Hub</span>
              </div>
              {[
                { label: 'Overview', deg: -90 },
                { label: 'Pay', deg: -30 },
                { label: 'Welfare', deg: 30 },
                { label: 'Members', deg: 90 },
                { label: 'Reports', deg: 150 },
                { label: 'By-Laws', deg: 210 },
              ].map((item) => {
                const rad = (item.deg * Math.PI) / 180;
                const left = 50 + 36 * Math.cos(rad);
                const top = 50 + 36 * Math.sin(rad);
                return (
                  <div
                    key={item.label}
                    style={{ left: `${left}%`, top: `${top}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-[4px] border-[#DBEAFE]/90 bg-[#0046A8]/80 flex items-center justify-center text-[10px] font-semibold text-white text-center px-1"
                  >
                    {item.label}
                  </div>
                );
              })}
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-6 border-t border-blue-200/20 pt-6 max-w-lg">
            <div>
              <dt className="text-xs text-blue-200/80">Emergency Reserve Target</dt>
              <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">KES 18,500</dd>
            </div>
            <div>
              <dt className="text-xs text-blue-200/80">Per-Incident Contribution</dt>
              <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">KES 500</dd>
            </div>
            <div>
              <dt className="text-xs text-blue-200/80">Registered Membership</dt>
              <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">37 Members</dd>
            </div>
            <div>
              <dt className="text-xs text-blue-200/80">Replenishment Window</dt>
              <dd className="mt-1 text-xl font-semibold font-mono tabular-nums text-white">72 Hours</dd>
            </div>
          </dl>
        </div>

        <p className="mt-8 text-xs text-blue-200/75 relative z-10">
          Governance: Benard Kariuki (Chairman) · Daniel Mathenge (Secretary) · Isaac Chege (Treasurer)
        </p>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-14">
        <div className="w-full max-w-md bg-white border border-blue-200/30 shadow-[0_20px_50px_rgba(2,24,68,0.35)] rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-slate-900">Member Sign In</h2>
          <p className="mt-1 text-sm text-slate-500">
            Use your registered phone number and the shared group password{' '}
            <span className="font-mono text-slate-800 font-medium">123456</span>.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="phoneNumber" className="block text-xs font-medium text-slate-700 mb-1.5">
                Registered Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="phoneNumber"
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="07XXXXXXXX"
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In to Portal'}
            </button>
          </form>

          {/* Quick Role Switcher for Testing */}
          <div className="mt-7 pt-5 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-700 mb-2.5">
              Quick Fill Member Credentials (Default password: 123456)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {QUICK_ACCOUNTS.map((acc) => (
                <button
                  key={acc.phone}
                  type="button"
                  onClick={() => {
                    setPhoneNumber(acc.phone);
                    setPassword('123456');
                    setError('');
                  }}
                  className={`text-left px-2.5 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    phoneNumber === acc.phone
                      ? 'border-blue-800 bg-blue-50/70 text-blue-950'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="font-medium truncate">{acc.label}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {acc.role} · <span className="font-mono">{acc.phone}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
