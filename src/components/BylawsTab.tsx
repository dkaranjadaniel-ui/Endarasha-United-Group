import { useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, Download, Eye, FileUp, History, Plus, Printer, X } from 'lucide-react';
import { apiRequest, formatDateShort } from '../lib/api';
import type { Member, SystemState } from '../types';

interface BylawsTabProps {
  state: SystemState;
  currentUser: Member;
  onStateUpdate: (next: SystemState) => void;
}

export function BylawsTab({ state, currentUser, onStateUpdate }: BylawsTabProps) {
  const isPrincipal =
    currentUser.role === 'Chairman' ||
    currentUser.role === 'Secretary' ||
    currentUser.role === 'Treasurer';

  const hasAcknowledged = state.bylaws.acknowledgements.some((a) => a.memberId === currentUser.id);
  const activeCount = state.members.filter((m) => m.status === 'Active').length;

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadDataUrl, setUploadDataUrl] = useState('');

  const [amendOpen, setAmendOpen] = useState(false);
  const [articleTitle, setArticleTitle] = useState('Clause 3 — Nuclear Family Scope & Threshold');
  const [originalProvision, setOriginalProvision] = useState('');
  const [proposedAmendment, setProposedAmendment] = useState('');
  const [amendStatus, setAmendStatus] = useState<'Proposed' | 'Approved'>('Proposed');

  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const constitution = state.bylaws.uploadedConstitution;
  const downloadHref =
    constitution?.fileDataUrl ||
    constitution?.fileUrl ||
    '/assets/aistudio/DOC-20231112-WA0000._3b6d1116.pdf';
  const downloadFileName =
    constitution?.fileName || 'Endarasha_United_Group_Bylaws_Amended_05_05_2019.pdf';

  const handleAcknowledge = async () => {
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/bylaws/acknowledge', {
        method: 'POST',
      });
      onStateUpdate(res.state);
      setNotice('Thank you. Your acknowledgement of the ENDARASHA UNITED GROUP By-Laws has been recorded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record acknowledgement');
    }
  };

  const handleUploadConstitution = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/bylaws/upload', {
        method: 'POST',
        body: JSON.stringify({
          fileName: uploadFileName || 'Signed_Group_Constitution.pdf',
          notes: uploadNotes,
          fileDataUrl: uploadDataUrl || undefined,
        }),
      });
      onStateUpdate(res.state);
      setUploadOpen(false);
      setNotice('Signed group constitution uploaded and preserved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload constitution');
    }
  };

  const handleCreateAmendment = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>('/api/bylaws/amendment', {
        method: 'POST',
        body: JSON.stringify({
          articleTitle,
          originalProvision,
          proposedAmendment,
          status: amendStatus,
        }),
      });
      onStateUpdate(res.state);
      setAmendOpen(false);
      setOriginalProvision('');
      setProposedAmendment('');
      setNotice('Constitutional amendment recorded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save amendment');
    }
  };

  const handleApproveAmendment = async (id: string) => {
    setError('');
    try {
      const res = await apiRequest<{ state: SystemState }>(`/api/bylaws/amendment/${id}/approve`, {
        method: 'POST',
      });
      onStateUpdate(res.state);
      setNotice('Amendment approved and previous version archived.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to approve amendment');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Member Acknowledgement Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <BookOpen className="w-4 h-4 text-blue-800" />
            <span>{state.bylaws.currentVersion}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              {state.bylaws.acknowledgements.length}/{activeCount} Members Acknowledged
            </span>
          </div>
          <h1 className="mt-1 text-lg font-semibold text-slate-900">
            Group Constitution & Welfare By-Laws
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <a
            href={downloadHref}
            download={downloadFileName}
            className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download By-Laws (PDF)
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>

          {!hasAcknowledged ? (
            <button
              type="button"
              onClick={handleAcknowledge}
              className="px-3.5 py-2 border border-blue-800 bg-blue-50 hover:bg-blue-100 text-blue-950 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Acknowledge By-Laws
            </button>
          ) : (
            <span className="px-3 py-2 bg-blue-50 border border-blue-200 text-blue-900 text-xs font-medium rounded-lg flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Acknowledged
            </span>
          )}

          {isPrincipal && (
            <>
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                Upload Signed Copy
              </button>
              <button
                type="button"
                onClick={() => setAmendOpen(true)}
                className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Record Amendment
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Signed Constitution Banner */}
      {constitution && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Authoritative Signed Group By-Laws</p>
            <p className="mt-0.5 text-sm font-semibold font-mono text-slate-900 truncate">
              {constitution.fileName}
            </p>
            <p className="mt-1 text-xs text-slate-600">{constitution.notes}</p>
            <p className="mt-1.5 text-[11px] text-slate-500 font-mono">
              Recorded by {constitution.uploadedBy} · {formatDateShort(constitution.uploadedAt)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={() => setPdfPreviewOpen(true)}
              className="px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              View Original PDF
            </button>
            <a
              href={downloadHref}
              download={downloadFileName}
              className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </a>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 cols: Original Constitution Clauses 1-8 */}
        <div className="lg:col-span-8 space-y-4">
          {state.bylaws.originalArticles.map((art) => (
            <section key={art.number} className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-blue-900">{art.number}</p>
              <h2 className="mt-0.5 text-base font-semibold text-slate-900">{art.title}</h2>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed">{art.content}</p>
            </section>
          ))}
        </div>

        {/* Right 4 cols: Amendments & Version History */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
              Constitutional Amendments & Proposals
            </h3>
            <div className="space-y-4">
              {state.bylaws.amendments.map((amd) => (
                <div key={amd.id} className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{amd.articleTitle}</span>
                    <span
                      className={`font-medium ${
                        amd.status === 'Approved' ? 'text-blue-800' : 'text-amber-700'
                      }`}
                    >
                      {amd.status}
                    </span>
                  </div>
                  <p className="text-slate-500">
                    <span className="font-medium text-slate-700">Original Provision:</span> {amd.originalProvision}
                  </p>
                  <p className="text-slate-800">
                    <span className="font-medium text-blue-900">Amendment:</span> {amd.proposedAmendment}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {amd.proposedBy} · {formatDateShort(amd.approvedAt || amd.proposedAt)}
                  </p>
                  {isPrincipal && amd.status === 'Proposed' && (
                    <button
                      type="button"
                      onClick={() => handleApproveAmendment(amd.id)}
                      className="mt-1 px-3 py-1 bg-blue-900 text-white rounded text-[11px] font-medium cursor-pointer"
                    >
                      Approve & Archive Version
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
              <History className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-semibold text-slate-900">Previous Versions</h3>
            </div>
            <div className="space-y-3 text-xs">
              {state.bylaws.previousVersions.map((v, idx) => (
                <div key={idx}>
                  <p className="font-medium text-slate-900">{v.version}</p>
                  <p className="text-slate-500">{v.summary}</p>
                  <p className="text-[11px] font-mono text-slate-400">Archived {formatDateShort(v.archivedAt)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Upload Signed Constitution Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Upload Signed Constitution</h2>
              <button onClick={() => setUploadOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUploadConstitution} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select Signed PDF / Word / Photo
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploadFileName(f.name);
                    const r = new FileReader();
                    r.onload = () => setUploadDataUrl(String(r.result || ''));
                    r.readAsDataURL(f);
                  }}
                  className="w-full text-xs text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Document Title / File Name</label>
                <input
                  type="text"
                  required
                  value={uploadFileName}
                  onChange={(e) => setUploadFileName(e.target.value)}
                  placeholder="Endarasha_Signed_Constitution.pdf"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Preservation Notes</label>
                <textarea
                  rows={3}
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  placeholder="Original provisions preserved; proposed amendments tracked separately."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Save Constitution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Amendment Modal */}
      {amendOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Record Constitutional Amendment</h2>
              <button onClick={() => setAmendOpen(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAmendment} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Article Affected</label>
                <input
                  type="text"
                  required
                  value={articleTitle}
                  onChange={(e) => setArticleTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Original Provision</label>
                <textarea
                  rows={2}
                  required
                  value={originalProvision}
                  onChange={(e) => setOriginalProvision(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Proposed / Approved Amendment
                </label>
                <textarea
                  rows={3}
                  required
                  value={proposedAmendment}
                  onChange={(e) => setProposedAmendment(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={amendStatus}
                  onChange={(e) => setAmendStatus(e.target.value as 'Proposed' | 'Approved')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Proposed">Proposed (Requires Members Approval)</option>
                  <option value="Approved">Approved (Archive Previous Version)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAmendOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-xs font-medium rounded-lg text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg cursor-pointer"
                >
                  Save Amendment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* PDF Preview & Download Modal */}
      {pdfPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 truncate">{downloadFileName}</h2>
                <p className="text-[11px] text-slate-500">
                  ENDARASHA UNITED GROUP BYLAWS AMENDED ON 05/05/2019
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={downloadHref}
                  download={downloadFileName}
                  className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </a>
                <button
                  type="button"
                  onClick={() => setPdfPreviewOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              src={downloadHref}
              title="Endarasha United Group By-Laws PDF"
              className="flex-1 w-full bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
