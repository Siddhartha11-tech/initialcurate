import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    navigate('/login?loggedOut=1');
  }

  return (
    <>
      <Header />
      <main className="dashboard-shell">
        {loading ? (
          <section className="dashboard-card">
            <p className="lede" style={{ margin: 0 }}>
              Loading your account...
            </p>
          </section>
        ) : !user ? (
          <section className="dashboard-card">
            <p className="editorial-eyebrow" style={{ color: 'var(--brand-warm)' }}>
              Made in Nepal
            </p>
            <h1 style={{ margin: '0 0 0.5rem' }}>Independent Nepali clothing labels, one cart.</h1>
            <p className="lede">
              Discover clothing from independent labels across streetwear, workwear, minimalism,
              grunge, and old money.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', maxWidth: '440px' }}>
              <Link to="/login" className="btn" style={{ flex: '1 1 180px' }}>
                Log in
              </Link>
              <Link to="/register" className="btn btn--outline" style={{ flex: '1 1 180px' }}>
                Create account
              </Link>
            </div>
          </section>
        ) : (
          <section className="dashboard-card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem'
              }}
            >
              <div>
                <span className="badge badge--success">Active Account</span>
                <h1 style={{ margin: '0.5rem 0 0.2rem' }}>Welcome, {user.fullName}</h1>
                <p className="lede" style={{ margin: 0 }}>
                  Manage your Curate account details below.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className={`btn btn--outline${loggingOut ? ' is-loading' : ''}`}
                style={{ width: 'auto', padding: '0.6rem 1.2rem' }}
              >
                <span className="spinner" aria-hidden="true" />
                <span className="btn-label">Log out</span>
              </button>
            </div>

            <dl className="meta-grid">
              <div className="meta-box">
                <dt>Email Address</dt>
                <dd>{user.email}</dd>
              </div>
              <div className="meta-box">
                <dt>Account Type</dt>
                <dd style={{ textTransform: 'capitalize' }}>{user.role}</dd>
              </div>
              <div className="meta-box">
                <dt>Email Status</dt>
                <dd>{user.isVerified ? 'Verified' : 'Unverified'}</dd>
              </div>
            </dl>

            <div className="alert alert--info" style={{ marginBottom: 0 }}>
              {user.role === 'admin' ? (
                <>
                  <strong>Admin Account:</strong> Manage vendor applications, product categories,
                  and marketplace orders.
                </>
              ) : user.role === 'vendor' ? (
                <>
                  <strong>{user.vendor?.businessName || 'Vendor Store'}:</strong> Store approval
                  status is currently{' '}
                  <span className="badge badge--warn">{user.vendor?.status || 'pending'}</span>.
                </>
              ) : (
                <>
                  <strong>Shopper Account:</strong> Browse independent Nepali clothing labels and
                  explore styles tailored to you.
                </>
              )}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
