import React, { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  ExternalLink,
  BarChart2,
  Pencil,
  Trash2,
  Copy,
  Check,
  Search,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import API, { getFormShareUrl } from '../api/axios';
import { AuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const Dashboard = () => {
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { showToast } = useToast();

  useEffect(() => {
    if (!user) return;
    let active = true;

    API.get('/forms')
      .then((res) => {
        if (active) setForms(res.data);
      })
      .catch(() => {
        if (active) showToast('Failed to load your forms', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, showToast]);

  const handleCopyLink = async (formId) => {
    const url = getFormShareUrl(formId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(formId);
      showToast('Form link copied to clipboard', 'success');
      setTimeout(() => setCopiedId((prev) => (prev === formId ? null : prev)), 2000);
    } catch {
      showToast(url, 'info');
    }
  };

  const handleToggleAccepting = async (form) => {
    const nextState = !form.isAcceptingResponses;
    setForms((prev) =>
      prev.map((f) => (f._id === form._id ? { ...f, isAcceptingResponses: nextState } : f))
    );

    try {
      await API.put(`/forms/${form._id}`, { isAcceptingResponses: nextState });
      showToast(nextState ? 'Form is now accepting responses' : 'Form responses paused', 'success');
    } catch {
      setForms((prev) =>
        prev.map((f) => (f._id === form._id ? { ...f, isAcceptingResponses: form.isAcceptingResponses } : f))
      );
      showToast('Could not update form status', 'error');
    }
  };

  const handleDelete = async (formId) => {
    try {
      await API.delete(`/forms/${formId}`);
      setForms((prev) => prev.filter((f) => f._id !== formId));
      setConfirmDeleteId(null);
      showToast('Form deleted', 'success');
    } catch {
      showToast('Failed to delete form', 'error');
    }
  };

  const filteredForms = forms.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.title?.toLowerCase().includes(q) ||
      f.description?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.5rem', letterSpacing: '-0.02em' }}>My Forms</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Create, share, and track responses for your forms.
          </p>
        </div>

        <Link to="/form/builder" className="btn btn-primary">
          <Plus size={16} /> Create New Form
        </Link>
      </div>

      {forms.length > 0 && (
        <div style={{ position: 'relative', maxWidth: '340px', marginBottom: '1.5rem' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '0.8rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="input"
            placeholder="Search forms..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: '2.2rem' }}
          />
        </div>
      )}

      {loading ? (
        <div className="page-loading">
          <div className="spinner" />
          <span>Loading your forms...</span>
        </div>
      ) : forms.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '0.4rem' }}>No forms yet</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Create your first form in seconds and share it with anyone.
          </p>
          <Link to="/form/builder" className="btn btn-primary">
            <Plus size={16} /> Create First Form
          </Link>
        </div>
      ) : filteredForms.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem', color: 'var(--text-muted)' }}>
          No forms matching &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
            gap: '1rem',
          }}
        >
          {filteredForms.map((form) => {
            const isConfirming = confirmDeleteId === form._id;
            return (
              <div
                key={form._id}
                className="card card-interactive"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '0.5rem',
                      marginBottom: '0.45rem',
                    }}
                  >
                    <h3
                      style={{
                        fontSize: '1.05rem',
                        lineHeight: 1.35,
                        wordBreak: 'break-word',
                      }}
                    >
                      {form.title}
                    </h3>
                    <span className={`badge ${form.isAcceptingResponses ? 'badge-success' : 'badge-muted'}`}>
                      {form.isAcceptingResponses ? 'Live' : 'Closed'}
                    </span>
                  </div>

                  {form.description && (
                    <p
                      style={{
                        fontSize: '0.85rem',
                        color: 'var(--text-secondary)',
                        marginBottom: '0.75rem',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {form.description}
                    </p>
                  )}

                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {form.questions?.length || 0} {form.questions?.length === 1 ? 'question' : 'questions'} &middot;{' '}
                    <strong>{form.responseCount ?? 0}</strong>{' '}
                    {form.responseCount === 1 ? 'response' : 'responses'} &middot;{' '}
                    {new Date(form.updatedAt || form.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => navigate(`/responses/${form._id}`)}
                    >
                      <BarChart2 size={14} /> Results ({form.responseCount ?? 0})
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => navigate(`/form/builder/${form._id}`)}
                    >
                      <Pencil size={14} /> Edit
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => navigate(`/form/${form._id}`)}
                        title="Open form"
                      >
                        <ExternalLink size={14} /> Open
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleCopyLink(form._id)}
                        title="Copy shareable link"
                      >
                        {copiedId === form._id ? <Check size={14} /> : <Copy size={14} />}
                        {copiedId === form._id ? 'Copied' : 'Share'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleToggleAccepting(form)}
                        title={form.isAcceptingResponses ? 'Pause responses' : 'Resume responses'}
                      >
                        {form.isAcceptingResponses ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                      </button>
                    </div>

                    {isConfirming ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => handleDelete(form._id)}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-icon"
                        onClick={() => setConfirmDeleteId(form._id)}
                        title="Delete form"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
