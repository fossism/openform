import React, { useContext } from 'react';
import { HashRouter as Router, Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Layers, BarChart3, Zap, LogOut } from 'lucide-react';
import { AuthContext } from './context/AuthContext';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import FormBuilder from './pages/FormBuilder';
import FormViewer from './pages/FormViewer';
import ResponsesDashboard from './pages/ResponsesDashboard';

function Home() {
  const { user } = useContext(AuthContext);

  return (
    <div className="container" style={{ paddingTop: '4.5rem', paddingBottom: '4.5rem' }}>
      <div style={{ maxWidth: '680px', margin: '0 auto', textAlign: 'center' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.3rem 0.75rem',
            borderRadius: '999px',
            background: 'var(--primary-soft)',
            border: '1px solid var(--primary-border)',
            color: 'var(--primary-hover)',
            fontSize: '0.8rem',
            fontWeight: 600,
            marginBottom: '1.25rem',
          }}
        >
          <Zap size={14} /> Open-source, fast &amp; distraction-free forms
        </div>

        <h1
          style={{
            fontSize: 'clamp(2rem, 5vw, 3.1rem)',
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1.12,
            marginBottom: '1rem',
          }}
        >
          Build clean forms in seconds. Collect answers effortlessly.
        </h1>

        <p
          style={{
            fontSize: '1.075rem',
            color: 'var(--text-secondary)',
            marginBottom: '2rem',
            lineHeight: 1.6,
          }}
        >
          Create conversational or single-page forms with instant sharing, keyboard navigation, and real-time response analytics.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {user ? (
            <>
              <Link to="/dashboard" className="btn btn-primary btn-lg">
                Open Dashboard <ArrowRight size={17} />
              </Link>
              <Link to="/form/builder" className="btn btn-secondary btn-lg">
                + New Form
              </Link>
            </>
          ) : (
            <>
              <Link to="/register" className="btn btn-primary btn-lg">
                Get Started Free <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="btn btn-secondary btn-lg">
                Sign In
              </Link>
            </>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1rem',
          marginTop: '4rem',
        }}
      >
        <div className="card">
          <Layers size={20} style={{ color: 'var(--primary)', marginBottom: '0.75rem' }} />
          <h3 style={{ fontSize: '1rem', marginBottom: '0.35rem' }}>Simple Form Builder</h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Short text, paragraphs, multiple choice, checkboxes, and dropdowns with drag-free reordering and instant preview.
          </p>
        </div>

        <div className="card">
          <CheckCircle2 size={20} style={{ color: 'var(--primary)', marginBottom: '0.75rem' }} />
          <h3 style={{ fontSize: '1rem', marginBottom: '0.35rem' }}>Fast Respondent UX</h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            One focused question at a time with full keyboard support, clear progress, and zero clutter.
          </p>
        </div>

        <div className="card">
          <BarChart3 size={20} style={{ color: 'var(--primary)', marginBottom: '0.75rem' }} />
          <h3 style={{ fontSize: '1rem', marginBottom: '0.35rem' }}>Instant Results &amp; CSV</h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Inspect response summaries, view tabular submissions, pause submissions anytime, or export to CSV in one click.
          </p>
        </div>
      </div>
    </div>
  );
}

function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();

  // Keep public form filling distraction-free
  if (location.pathname.startsWith('/form/') && !location.pathname.startsWith('/form/builder')) {
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to={user ? '/dashboard' : '/'} className="brand">
          <span className="brand-mark">O</span>
          <span>OpenForm</span>
        </Link>

        <nav className="nav-links">
          {user ? (
            <>
              <span className="nav-user">{user.name}</span>
              <Link to="/dashboard" className="btn btn-ghost btn-sm">
                Dashboard
              </Link>
              <Link to="/form/builder" className="btn btn-primary btn-sm">
                + New Form
              </Link>
              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm" title="Sign out">
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function ProtectedRoute({ children }) {
  const { user, loading } = useContext(AuthContext);
  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
        <span>Loading...</span>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function GuestRoute({ children }) {
  const { user, loading } = useContext(AuthContext);
  if (loading) {
    return (
      <div className="page-loading">
        <div className="spinner" />
      </div>
    );
  }
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function App() {
  return (
    <Router>
      <div className="app-shell">
        <Navbar />
        <main style={{ flex: 1 }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/form/builder" element={<ProtectedRoute><FormBuilder /></ProtectedRoute>} />
            <Route path="/form/builder/:id" element={<ProtectedRoute><FormBuilder /></ProtectedRoute>} />
            <Route path="/responses/:id" element={<ProtectedRoute><ResponsesDashboard /></ProtectedRoute>} />
            <Route path="/form/:id" element={<FormViewer />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
