import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Copy,
  Check,
  Printer,
  Trash2,
  Pencil,
  ExternalLink,
} from 'lucide-react';
import API, { getFormShareUrl } from '../api/axios';
import { useToast } from '../context/ToastContext';

const CHOICE_TYPES = new Set(['multiple_choice', 'checkboxes', 'dropdown']);

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const ResponsesDashboard = () => {
  const { id } = useParams();
  const { showToast } = useToast();

  const [form, setForm] = useState(null);
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('table');
  const [copied, setCopied] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    let active = true;

    Promise.all([API.get(`/forms/${id}`), API.get(`/responses/${id}`)])
      .then(([formRes, responsesRes]) => {
        if (!active) return;
        setForm(formRes.data);
        setResponses(responsesRes.data);
      })
      .catch(() => {
        if (active) setError('Could not load responses. Make sure you own this form.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const getAnswerDisplay = (response, questionId) => {
    const answer = response.answers?.find((a) => a.questionId === questionId);
    if (!answer) return '';
    if (Array.isArray(answer.value)) return answer.value.join(', ');
    return String(answer.value ?? '');
  };

  const summaryStats = useMemo(() => {
    if (!form) return [];
    return form.questions.map((q) => {
      const answered = responses
        .map((r) => r.answers?.find((a) => a.questionId === q.id)?.value)
        .filter((val) => (Array.isArray(val) ? val.length > 0 : typeof val === 'string' && val.trim() !== ''));

      if (CHOICE_TYPES.has(q.type)) {
        const counts = new Map((q.options || []).map((opt) => [opt, 0]));
        for (const val of answered) {
          const items = Array.isArray(val) ? val : [val];
          for (const item of items) {
            counts.set(item, (counts.get(item) || 0) + 1);
          }
        }
        return {
          question: q,
          totalAnswered: answered.length,
          options: Array.from(counts.entries()),
        };
      }

      return {
        question: q,
        totalAnswered: answered.length,
        recentText: answered.slice(0, 5),
      };
    });
  }, [form, responses]);

  const handleCopyLink = async () => {
    const url = getFormShareUrl(id);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast('Form link copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(url, 'info');
    }
  };

  const handleExportCsv = () => {
    if (!form || responses.length === 0) return;
    const headers = ['Submitted At', ...form.questions.map((q) => q.text)];
    const rows = responses.map((res) => [
      new Date(res.createdAt).toISOString(),
      ...form.questions.map((q) => getAnswerDisplay(res, q.id)),
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = (form.title || 'openform').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `${safeName}-responses.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('CSV exported', 'success');
  };

  const handleDeleteResponse = async (responseId) => {
    try {
      await API.delete(`/responses/${id}/${responseId}`);
      setResponses((prev) => prev.filter((r) => r._id !== responseId));
      setConfirmDeleteId(null);
      showToast('Response deleted', 'success');
    } catch {
      showToast('Failed to delete response', 'error');
    }
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
        <span>Loading responses...</span>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="container" style={{ maxWidth: '540px', paddingTop: '4rem' }}>
        <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
          <p className="alert-error" style={{ marginBottom: '1rem' }}>
            {error || 'Form not found.'}
          </p>
          <Link to="/dashboard" className="btn btn-secondary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const shareUrl = getFormShareUrl(id);

  return (
    <div className="container" style={{ paddingTop: '1.75rem', paddingBottom: '4rem' }}>
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/dashboard" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} /> Back to Dashboard
        </Link>
      </div>

      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          flexWrap: 'wrap',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
            <h1 style={{ fontSize: '1.5rem', letterSpacing: '-0.02em' }}>{form.title}</h1>
            <span className={`badge ${form.isAcceptingResponses ? 'badge-success' : 'badge-muted'}`}>
              {form.isAcceptingResponses ? 'Live' : 'Closed'}
            </span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            <strong>{responses.length}</strong> {responses.length === 1 ? 'response' : 'responses'} &middot;{' '}
            {form.questions.length} {form.questions.length === 1 ? 'question' : 'questions'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyLink}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
          <Link to={`/form/${id}`} className="btn btn-secondary btn-sm">
            <ExternalLink size={14} /> Open
          </Link>
          <Link to={`/form/builder/${id}`} className="btn btn-secondary btn-sm">
            <Pencil size={14} /> Edit Form
          </Link>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportCsv}
            disabled={responses.length === 0}
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
            disabled={responses.length === 0}
          >
            <Printer size={14} /> Print
          </button>
        </div>
      </div>

      {responses.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3.25rem 1.5rem' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '0.4rem' }}>No responses yet</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Share this link to start collecting submissions:
          </p>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem 0.75rem',
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              maxWidth: '100%',
              overflowX: 'auto',
            }}
          >
            <code style={{ fontSize: '0.82rem', color: 'var(--text)' }}>{shareUrl}</code>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyLink}>
              {copied ? <Check size={13} /> : <Copy size={13} />} Copy
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Tabs */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'table' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('table')}
            >
              Table View ({responses.length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'summary' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('summary')}
            >
              Summary
            </button>
          </div>

          {activeTab === 'table' ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Submitted</th>
                    {form.questions.map((q) => (
                      <th key={q.id} style={{ minWidth: '150px' }}>
                        {q.text}
                      </th>
                    ))}
                    <th style={{ width: '90px', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {responses.map((res) => (
                    <tr key={res._id}>
                      <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                        {new Date(res.createdAt).toLocaleString()}
                      </td>
                      {form.questions.map((q) => {
                        const display = getAnswerDisplay(res, q.id);
                        return (
                          <td key={q.id} style={{ color: display ? 'var(--text)' : 'var(--text-muted)' }}>
                            {display || '—'}
                          </td>
                        );
                      })}
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {confirmDeleteId === res._id ? (
                          <span style={{ display: 'inline-flex', gap: '0.25rem' }}>
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-sm"
                              onClick={() => handleDeleteResponse(res._id)}
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-icon"
                            onClick={() => setConfirmDeleteId(res._id)}
                            title="Delete response"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {summaryStats.map((stat, idx) => (
                <div key={stat.question.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.75rem' }}>
                    <h3 style={{ fontSize: '1rem' }}>
                      {idx + 1}. {stat.question.text}
                    </h3>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {stat.totalAnswered} {stat.totalAnswered === 1 ? 'answer' : 'answers'}
                    </span>
                  </div>

                  {stat.options ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                      {stat.options.map(([optLabel, count]) => {
                        const pct = stat.totalAnswered > 0 ? Math.round((count / stat.totalAnswered) * 100) : 0;
                        return (
                          <div key={optLabel}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.85rem',
                                marginBottom: '0.2rem',
                              }}
                            >
                              <span>{optLabel}</span>
                              <span style={{ color: 'var(--text-muted)' }}>
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div style={{ height: '8px', borderRadius: '999px', background: 'var(--surface-muted)', overflow: 'hidden' }}>
                              <div
                                style={{
                                  height: '100%',
                                  width: `${pct}%`,
                                  background: 'var(--primary)',
                                  borderRadius: '999px',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : stat.recentText.length === 0 ? (
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>No answers yet.</p>
                  ) : (
                    <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {stat.recentText.map((txt, i) => (
                        <li
                          key={i}
                          style={{
                            fontSize: '0.875rem',
                            padding: '0.5rem 0.75rem',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--bg)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          {txt}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ResponsesDashboard;
