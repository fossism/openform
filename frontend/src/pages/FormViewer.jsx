import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft, Check, CheckCircle2, Lock } from 'lucide-react';
import API from '../api/axios';

const FormViewer = () => {
  const { id } = useParams();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // -1 = welcome screen, 0..questions.length-1 = questions
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [answers, setAnswers] = useState({});
  const [fieldError, setFieldError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const autoAdvanceTimer = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');

    API.get(`/forms/${id}`)
      .then((res) => {
        if (active) setForm(res.data);
      })
      .catch(() => {
        if (active) setLoadError('This form could not be found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    };
  }, [id]);

  const isQuestionValid = useCallback((question, value) => {
    if (!question.required) return true;
    if (question.type === 'checkboxes') {
      return Array.isArray(value) && value.length > 0;
    }
    return typeof value === 'string' && value.trim() !== '';
  }, []);

  const handleSubmit = useCallback(async (overrideAnswers) => {
    if (!form || submitting) return;
    const activeAnswers = overrideAnswers || answers;

    // Validate all required questions before submitting
    for (let i = 0; i < form.questions.length; i += 1) {
      const q = form.questions[i];
      if (!isQuestionValid(q, activeAnswers[q.id])) {
        setCurrentIndex(i);
        setFieldError('This question is required.');
        return;
      }
    }

    setSubmitting(true);
    setFieldError('');

    const formattedAnswers = Object.entries(activeAnswers)
      .filter(([, val]) => (Array.isArray(val) ? val.length > 0 : typeof val === 'string' && val.trim() !== ''))
      .map(([questionId, value]) => ({ questionId, value }));

    try {
      await API.post('/responses', {
        formId: id,
        answers: formattedAnswers,
      });
      setSubmitted(true);
    } catch (err) {
      setFieldError(err.response?.data?.message || 'Failed to submit form. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [answers, form, id, isQuestionValid, submitting]);

  const handleNext = useCallback((overrideAnswers) => {
    if (!form) return;
    if (currentIndex === -1) {
      if (form.questions.length > 0) {
        setCurrentIndex(0);
        setFieldError('');
      }
      return;
    }

    const activeAnswers = overrideAnswers || answers;
    const q = form.questions[currentIndex];
    if (!isQuestionValid(q, activeAnswers[q.id])) {
      setFieldError('Please answer this required question to continue.');
      return;
    }

    setFieldError('');
    if (currentIndex < form.questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      handleSubmit(activeAnswers);
    }
  }, [answers, currentIndex, form, handleSubmit, isQuestionValid]);

  const handlePrevious = () => {
    if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    setFieldError('');
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    } else if (currentIndex === 0) {
      setCurrentIndex(-1);
    }
  };

  const handleInputChange = (questionId, value) => {
    setFieldError('');
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleMultipleChoiceSelect = (questionId, option) => {
    if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    setFieldError('');
    const updated = { ...answers, [questionId]: option };
    setAnswers(updated);

    // Subtle delay so user sees selection before advancing
    if (currentIndex < (form?.questions?.length || 0) - 1) {
      autoAdvanceTimer.current = setTimeout(() => {
        handleNext(updated);
      }, 220);
    }
  };

  const handleCheckboxToggle = (questionId, option) => {
    setFieldError('');
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? prev[questionId] : [];
      const exists = current.includes(option);
      return {
        ...prev,
        [questionId]: exists ? current.filter((item) => item !== option) : [...current, option],
      };
    });
  };

  const handleReset = () => {
    setAnswers({});
    setFieldError('');
    setSubmitted(false);
    setCurrentIndex(-1);
  };

  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
        <span>Loading form...</span>
      </div>
    );
  }

  if (loadError || !form) {
    return (
      <div className="container" style={{ maxWidth: '520px', paddingTop: '5rem' }}>
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Form Unavailable</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            {loadError || 'This form does not exist.'}
          </p>
          <Link to="/" className="btn btn-secondary">
            Go to OpenForm Home
          </Link>
        </div>
      </div>
    );
  }

  if (!form.isAcceptingResponses) {
    return (
      <div className="container" style={{ maxWidth: '540px', paddingTop: '5rem' }}>
        <div className="card" style={{ textAlign: 'center', padding: '2.75rem 1.5rem' }}>
          <Lock size={28} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: '1.35rem', marginBottom: '0.4rem' }}>{form.title}</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            This form is currently closed and no longer accepting responses.
          </p>
          <Link to="/" className="btn btn-secondary btn-sm">
            Powered by OpenForm
          </Link>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="container" style={{ maxWidth: '540px', paddingTop: '5rem' }}>
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1.75rem' }}>
          <CheckCircle2 size={40} style={{ color: 'var(--success)', marginBottom: '0.9rem' }} />
          <h1 style={{ fontSize: '1.65rem', marginBottom: '0.5rem' }}>Response Recorded</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.75rem' }}>
            Thank you for completing <strong>{form.title}</strong>.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={handleReset}>
              Submit another response
            </button>
            <Link to="/" className="btn btn-primary">
              Create your own form
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const totalQuestions = form.questions?.length || 0;
  const progress =
    currentIndex < 0 || totalQuestions === 0
      ? 0
      : Math.round(((currentIndex + 1) / totalQuestions) * 100);
  const currentQuestion = currentIndex >= 0 && currentIndex < totalQuestions ? form.questions[currentIndex] : null;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      {/* Minimal Distraction-Free Header + Progress Bar */}
      <div style={{ position: 'sticky', top: 0, zIndex: 40, background: 'rgba(248, 250, 252, 0.92)', backdropFilter: 'blur(8px)' }}>
        <div style={{ height: '4px', width: '100%', background: 'var(--border)' }}>
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              background: 'var(--primary)',
              transition: 'width 200ms ease',
            }}
          />
        </div>

        <div
          className="container-narrow"
          style={{
            height: '52px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Link to="/" className="brand" style={{ fontSize: '0.95rem' }}>
            <span className="brand-mark" style={{ width: '22px', height: '22px', fontSize: '0.75rem', borderRadius: '6px' }}>
              O
            </span>
            <span>OpenForm</span>
          </Link>

          {currentQuestion && (
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              {currentIndex + 1} / {totalQuestions}
            </span>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div
        className="container-narrow"
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: '2rem',
          paddingBottom: '4rem',
        }}
      >
        {/* Welcome Screen */}
        {currentIndex === -1 && (
          <div className="card" style={{ width: '100%', padding: '2.5rem 2rem' }}>
            <h1
              style={{
                fontSize: 'clamp(1.6rem, 4vw, 2.25rem)',
                letterSpacing: '-0.025em',
                lineHeight: 1.2,
                marginBottom: '0.75rem',
              }}
            >
              {form.title}
            </h1>
            {form.description && (
              <p style={{ fontSize: '1.025rem', color: 'var(--text-secondary)', marginBottom: '1.75rem', whiteSpace: 'pre-line' }}>
                {form.description}
              </p>
            )}

            {totalQuestions === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>This form currently has no questions.</p>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => handleNext()}
                >
                  Start <ArrowRight size={17} />
                </button>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {totalQuestions} {totalQuestions === 1 ? 'question' : 'questions'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Active Question Card */}
        {currentQuestion && (
          <div className="card" style={{ width: '100%', padding: '2rem' }}>
            <div style={{ marginBottom: '1.5rem' }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: 'var(--primary-hover)',
                  marginBottom: '0.45rem',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                Question {currentIndex + 1} of {totalQuestions}
              </span>
              <h2 style={{ fontSize: '1.35rem', lineHeight: 1.35, color: 'var(--text)' }}>
                {currentQuestion.text}
                {currentQuestion.required && (
                  <span style={{ color: 'var(--error)', marginLeft: '0.25rem' }}>*</span>
                )}
              </h2>
            </div>

            {/* Question Input */}
            <div>
              {currentQuestion.type === 'short_text' && (
                <input
                  key={currentQuestion.id}
                  type="text"
                  autoFocus
                  className="input"
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => handleInputChange(currentQuestion.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  placeholder="Type your answer..."
                  style={{ fontSize: '1.05rem', padding: '0.8rem 0.95rem' }}
                />
              )}

              {currentQuestion.type === 'long_text' && (
                <div>
                  <textarea
                    key={currentQuestion.id}
                    autoFocus
                    rows={4}
                    className="textarea"
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleInputChange(currentQuestion.id, e.target.value)}
                    placeholder="Write your response..."
                    style={{ fontSize: '1rem', padding: '0.8rem 0.95rem', resize: 'vertical' }}
                  />
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                    Press Shift + Enter for a new line.
                  </p>
                </div>
              )}

              {currentQuestion.type === 'dropdown' && (
                <select
                  key={currentQuestion.id}
                  autoFocus
                  className="select"
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => handleInputChange(currentQuestion.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  style={{ fontSize: '1rem', padding: '0.75rem 0.9rem' }}
                >
                  <option value="">Select an option...</option>
                  {currentQuestion.options.map((opt, i) => (
                    <option key={i} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {(currentQuestion.type === 'multiple_choice' || currentQuestion.type === 'checkboxes') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {currentQuestion.options.map((opt, i) => {
                    const isSelected =
                      currentQuestion.type === 'multiple_choice'
                        ? answers[currentQuestion.id] === opt
                        : (answers[currentQuestion.id] || []).includes(opt);
                    const letter = String.fromCharCode(65 + (i % 26));

                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          currentQuestion.type === 'multiple_choice'
                            ? handleMultipleChoiceSelect(currentQuestion.id, opt)
                            : handleCheckboxToggle(currentQuestion.id, opt)
                        }
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          width: '100%',
                          textAlign: 'left',
                          padding: '0.8rem 1rem',
                          borderRadius: 'var(--radius-md)',
                          border: `1.5px solid ${isSelected ? 'var(--primary)' : 'var(--border)'}`,
                          background: isSelected ? 'var(--primary-soft)' : 'var(--surface)',
                          color: 'var(--text)',
                          fontWeight: isSelected ? 600 : 500,
                          transition: 'all 120ms ease',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <span
                            style={{
                              width: '24px',
                              height: '24px',
                              borderRadius: currentQuestion.type === 'multiple_choice' ? '999px' : '6px',
                              border: `1.5px solid ${isSelected ? 'var(--primary)' : 'var(--border-strong)'}`,
                              background: isSelected ? 'var(--primary)' : 'var(--surface)',
                              color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {isSelected ? <Check size={13} /> : letter}
                          </span>
                          <span>{opt}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {fieldError && (
              <div className="alert-error" style={{ marginTop: '1rem' }}>
                {fieldError}
              </div>
            )}

            {/* Navigation Footer */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                marginTop: '1.75rem',
                paddingTop: '1.25rem',
                borderTop: '1px solid var(--border)',
              }}
            >
              <button type="button" className="btn btn-secondary" onClick={handlePrevious}>
                <ArrowLeft size={15} /> Back
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {currentQuestion.type === 'short_text' && (
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Press Enter ↵
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleNext()}
                  disabled={submitting}
                >
                  {submitting
                    ? 'Submitting...'
                    : currentIndex === totalQuestions - 1
                    ? 'Submit'
                    : 'Next'}
                  {!submitting && <ArrowRight size={15} />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FormViewer;
