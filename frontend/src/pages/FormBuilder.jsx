import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Plus,
  Save,
  ExternalLink,
  X,
} from 'lucide-react';
import API from '../api/axios';
import { useToast } from '../context/ToastContext';

const QUESTION_TYPES = [
  { value: 'short_text', label: 'Short Text' },
  { value: 'long_text', label: 'Paragraph' },
  { value: 'multiple_choice', label: 'Multiple Choice' },
  { value: 'checkboxes', label: 'Checkboxes' },
  { value: 'dropdown', label: 'Dropdown' },
];

const CHOICE_TYPES = new Set(['multiple_choice', 'checkboxes', 'dropdown']);

function createEmptyQuestion(type = 'short_text') {
  return {
    id: crypto.randomUUID(),
    type,
    text: '',
    options: CHOICE_TYPES.has(type) ? ['Option 1', 'Option 2'] : [],
    required: false,
  };
}

const FormBuilder = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [title, setTitle] = useState('Untitled Form');
  const [description, setDescription] = useState('');
  const [isAcceptingResponses, setIsAcceptingResponses] = useState(true);
  const [questions, setQuestions] = useState(() => [createEmptyQuestion('short_text')]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isEditing) return;
    let active = true;

    API.get(`/forms/${id}`)
      .then((res) => {
        if (!active) return;
        const data = res.data;
        setTitle(data.title || 'Untitled Form');
        setDescription(data.description || '');
        setIsAcceptingResponses(data.isAcceptingResponses !== false);
        setQuestions(
          Array.isArray(data.questions) && data.questions.length > 0
            ? data.questions
            : [createEmptyQuestion('short_text')]
        );
      })
      .catch(() => {
        if (active) {
          showToast('Could not load form for editing', 'error');
          navigate('/dashboard');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEditing, navigate, showToast]);

  const addQuestion = (type) => {
    setFormError('');
    setQuestions((prev) => [...prev, createEmptyQuestion(type)]);
  };

  const updateQuestion = (qId, field, value) => {
    setFormError('');
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        if (field === 'type') {
          const needsOptions = CHOICE_TYPES.has(value);
          const nextOptions = needsOptions
            ? (q.options && q.options.length > 0 ? q.options : ['Option 1', 'Option 2'])
            : [];
          return { ...q, type: value, options: nextOptions };
        }
        return { ...q, [field]: value };
      })
    );
  };

  const moveQuestion = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const duplicateQuestion = (index) => {
    setQuestions((prev) => {
      const source = prev[index];
      const copy = {
        ...source,
        id: crypto.randomUUID(),
        options: [...(source.options || [])],
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const removeQuestion = (qId) => {
    setQuestions((prev) => prev.filter((q) => q.id !== qId));
  };

  const updateOption = (qId, optIndex, value) => {
    setFormError('');
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const options = [...q.options];
        options[optIndex] = value;
        return { ...q, options };
      })
    );
  };

  const addOption = (qId) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId
          ? { ...q, options: [...q.options, `Option ${q.options.length + 1}`] }
          : q
      )
    );
  };

  const removeOption = (qId, optIndex) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === qId
          ? { ...q, options: q.options.filter((_, idx) => idx !== optIndex) }
          : q
      )
    );
  };

  const validateAndBuildPayload = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      return { error: 'Please enter a form title.' };
    }
    if (questions.length === 0) {
      return { error: 'Add at least one question before saving.' };
    }

    const cleanQuestions = [];
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      const text = q.text.trim();
      if (!text) {
        return { error: `Question ${i + 1} needs a prompt.` };
      }
      let options = [];
      if (CHOICE_TYPES.has(q.type)) {
        options = (q.options || []).map((o) => o.trim()).filter(Boolean);
        if (options.length === 0) {
          return { error: `Question ${i + 1} ("${text}") needs at least one non-empty option.` };
        }
      }
      cleanQuestions.push({
        id: q.id,
        type: q.type,
        text,
        options,
        required: Boolean(q.required),
      });
    }

    return {
      payload: {
        title: cleanTitle,
        description: description.trim(),
        questions: cleanQuestions,
        isAcceptingResponses,
      },
    };
  };

  const handleSave = async () => {
    const { payload, error } = validateAndBuildPayload();
    if (error) {
      setFormError(error);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (isEditing) {
        await API.put(`/forms/${id}`, payload);
        showToast('Form updated', 'success');
      } else {
        await API.post('/forms', payload);
        showToast('Form created', 'success');
      }
      navigate('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save form';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
        <span>Loading form...</span>
      </div>
    );
  }

  return (
    <div className="container-narrow" style={{ paddingTop: '1.75rem', paddingBottom: '5rem' }}>
      {/* Top Action Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '1.25rem',
        }}
      >
        <Link to="/dashboard" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} /> Back to Dashboard
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.85rem',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '0.35rem 0.6rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
            }}
          >
            <input
              type="checkbox"
              checked={isAcceptingResponses}
              onChange={(e) => setIsAcceptingResponses(e.target.checked)}
              style={{ accentColor: 'var(--primary)' }}
            />
            Accepting responses
          </label>

          {isEditing && (
            <Link to={`/form/${id}`} className="btn btn-secondary btn-sm">
              <ExternalLink size={14} /> Preview
            </Link>
          )}

          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
            <Save size={15} /> {saving ? 'Saving...' : isEditing ? 'Update Form' : 'Publish Form'}
          </button>
        </div>
      </div>

      {formError && (
        <div className="alert-error" style={{ marginBottom: '1rem' }}>
          {formError}
        </div>
      )}

      {/* Form Title Card */}
      <div
        className="card"
        style={{
          borderTop: '4px solid var(--primary)',
          marginBottom: '1.25rem',
        }}
      >
        <input
          type="text"
          className="input-ghost"
          value={title}
          onChange={(e) => {
            setFormError('');
            setTitle(e.target.value);
          }}
          placeholder="Form title"
          style={{ fontSize: '1.6rem', fontWeight: 700, marginBottom: '0.5rem' }}
        />
        <textarea
          className="input-ghost"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add an optional description or instructions..."
          style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', resize: 'vertical' }}
        />
      </div>

      {/* Question Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {questions.map((q, index) => (
          <div key={q.id} className="card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
                marginBottom: '0.9rem',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: 'var(--primary-hover)',
                  background: 'var(--primary-soft)',
                  padding: '0.2rem 0.5rem',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                Q{index + 1}
              </span>

              <input
                type="text"
                className="input"
                value={q.text}
                onChange={(e) => updateQuestion(q.id, 'text', e.target.value)}
                placeholder={`Question ${index + 1}`}
                style={{ flex: '1 1 260px', fontWeight: 500 }}
              />

              <select
                className="select"
                value={q.type}
                onChange={(e) => updateQuestion(q.id, 'type', e.target.value)}
                style={{ width: 'auto', minWidth: '165px' }}
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Type-specific preview/options */}
            <div style={{ paddingLeft: '0.25rem' }}>
              {q.type === 'short_text' && (
                <div
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: '0.875rem',
                    padding: '0.5rem 0',
                    borderBottom: '1px dashed var(--border-strong)',
                    maxWidth: '340px',
                  }}
                >
                  Short answer text
                </div>
              )}

              {q.type === 'long_text' && (
                <div
                  style={{
                    color: 'var(--text-muted)',
                    fontSize: '0.875rem',
                    padding: '0.65rem 0.85rem',
                    border: '1px dashed var(--border-strong)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg)',
                  }}
                >
                  Long paragraph answer
                </div>
              )}

              {CHOICE_TYPES.has(q.type) && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {q.options.map((opt, optIdx) => (
                    <div key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', width: '18px', textAlign: 'center' }}>
                        {q.type === 'multiple_choice' ? '○' : q.type === 'checkboxes' ? '☐' : `${optIdx + 1}.`}
                      </span>
                      <input
                        type="text"
                        className="input"
                        value={opt}
                        onChange={(e) => updateOption(q.id, optIdx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addOption(q.id);
                          }
                        }}
                        placeholder={`Option ${optIdx + 1}`}
                        style={{ padding: '0.45rem 0.7rem', fontSize: '0.875rem' }}
                      />
                      {q.options.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => removeOption(q.id, optIdx)}
                          title="Remove option"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => addOption(q.id)}
                    style={{ alignSelf: 'flex-start', color: 'var(--primary)' }}
                  >
                    <Plus size={14} /> Add Option
                  </button>
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                marginTop: '1.1rem',
                paddingTop: '0.85rem',
                borderTop: '1px solid var(--border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => moveQuestion(index, -1)}
                  disabled={index === 0}
                  title="Move up"
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => moveQuestion(index, 1)}
                  disabled={index === questions.length - 1}
                  title="Move down"
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => duplicateQuestion(index)}
                  title="Duplicate question"
                >
                  <Copy size={15} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.85rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={q.required}
                    onChange={(e) => updateQuestion(q.id, 'required', e.target.checked)}
                    style={{ accentColor: 'var(--primary)' }}
                  />
                  Required
                </label>

                <button
                  type="button"
                  className="btn btn-danger-ghost btn-icon"
                  onClick={() => removeQuestion(q.id)}
                  disabled={questions.length === 1}
                  title={questions.length === 1 ? 'At least one question is required' : 'Delete question'}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Question Bar */}
      <div
        className="card"
        style={{
          marginTop: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap',
          padding: '1rem',
        }}
      >
        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginRight: '0.25rem' }}>
          Add question:
        </span>
        {QUESTION_TYPES.map((t) => (
          <button
            key={t.value}
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => addQuestion(t.value)}
          >
            <Plus size={13} /> {t.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default FormBuilder;
