import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { apiRequest, EMAIL_RE, toRelativeRoute } from '../api/authApi';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { saveSession } = useAuth();

  const [view, setView] = useState('login'); // 'login' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null);

  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetAlert, setResetAlert] = useState(null);

  useEffect(() => {
    if (searchParams.get('verified') === '1') {
      setAlert({
        type: 'success',
        text: 'Your email has been verified. You can now log in.'
      });
    } else if (searchParams.get('reset') === '1') {
      setAlert({
        type: 'success',
        text: 'Your password has been updated. Please log in with your new password.'
      });
    } else if (searchParams.get('loggedOut') === '1') {
      setAlert({
        type: 'info',
        text: 'You have been logged out safely.'
      });
    }
  }, [searchParams]);

  async function handleResendVerification(targetEmail) {
    try {
      const res = await apiRequest('/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: targetEmail })
      });
      setAlert({
        type: 'info',
        text: res.message,
        actionLink: res.verificationUrl ? toRelativeRoute(res.verificationUrl) : null,
        actionLabel: 'Click here to verify your email'
      });
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setAlert(null);

    const nextErrors = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!EMAIL_RE.test(cleanEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Please enter your password.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const data = await apiRequest('/login', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail.toLowerCase(),
          password
        })
      });
      saveSession(data.token, data.user);
      navigate('/');
    } catch (err) {
      if (err instanceof TypeError) {
        setAlert({
          type: 'error',
          text: 'Unable to reach the server. Please try again shortly.'
        });
      } else if (err.data?.needsVerification) {
        setAlert({
          type: 'error',
          text: err.message,
          resendEmail: cleanEmail.toLowerCase()
        });
      } else {
        setAlert({ type: 'error', text: err.message });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetSubmit(e) {
    e.preventDefault();
    setResetAlert(null);

    const cleanEmail = resetEmail.trim();
    if (!cleanEmail) {
      setResetError('Please enter your email address.');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setResetError('Please enter a valid email address.');
      return;
    }
    setResetError('');

    setResetSubmitting(true);
    try {
      const data = await apiRequest('/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail.toLowerCase() })
      });
      setResetAlert({
        type: 'success',
        text: data.message,
        actionLink: data.resetUrl ? toRelativeRoute(data.resetUrl) : null,
        actionLabel: 'Set a new password'
      });
    } catch (err) {
      setResetAlert({ type: 'error', text: err.message });
    } finally {
      setResetSubmitting(false);
    }
  }

  return (
    <AuthLayout
      headline="Independent labels, one cart."
      description="Discover clothing from Nepal's independent labels, sorted by the aesthetic you actually wear."
      rightNav={<Link to="/register?role=vendor">Become a vendor</Link>}
    >
      {view === 'login' ? (
        <div id="login-view">
          <h1>Welcome back</h1>
          <p className="lede">Log in to your Curate account.</p>

          {alert && (
            <div className={`alert alert--${alert.type}`} role="alert">
              <span>{alert.text}</span>
              {alert.resendEmail && (
                <>
                  {' '}
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => handleResendVerification(alert.resendEmail)}
                  >
                    Resend verification link
                  </button>
                </>
              )}
              {alert.actionLink && (
                <div style={{ marginTop: '0.5rem' }}>
                  <Link to={alert.actionLink}>{alert.actionLabel}</Link>
                </div>
              )}
            </div>
          )}

          <form id="login-form" onSubmit={handleLoginSubmit} noValidate>
            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="name@example.com"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby="login-email-error"
              />
              <p className="error-msg" id="login-email-error" aria-live="polite">
                {errors.email || ''}
              </p>
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="input-wrap">
                <input
                  id="login-password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby="login-password-error"
                />
                <button
                  type="button"
                  className="toggle-pw"
                  aria-controls="login-password"
                  aria-pressed={showPw}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPw((prev) => !prev)}
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
              <p className="error-msg" id="login-password-error" aria-live="polite">
                {errors.password || ''}
              </p>
            </div>

            <div className="row-between">
              <span />
              <button
                type="button"
                className="link-btn"
                id="forgot-link"
                onClick={() => {
                  if (email.trim() && !resetEmail) setResetEmail(email.trim());
                  setResetAlert(null);
                  setView('reset');
                }}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              className={`btn${submitting ? ' is-loading' : ''}`}
              disabled={submitting}
            >
              <span className="spinner" aria-hidden="true" />
              <span className="btn-label">Log in</span>
            </button>
          </form>

          <p className="alt">
            New to Curate? <Link to="/register">Create an account</Link>
          </p>
          <p className="alt">
            Selling a label? <Link to="/register?role=vendor">Register as a vendor</Link>
          </p>
        </div>
      ) : (
        <div id="reset-view">
          <h1>Reset your password</h1>
          <p className="lede">
            Enter the email address for your account. If it is registered, we will send a link to
            set a new password.
          </p>

          {resetAlert && (
            <div className={`alert alert--${resetAlert.type}`} role="status">
              <span>{resetAlert.text}</span>
              {resetAlert.actionLink && (
                <div style={{ marginTop: '0.5rem' }}>
                  <strong>Reset password link:</strong>{' '}
                  <Link to={resetAlert.actionLink}>{resetAlert.actionLabel}</Link>
                </div>
              )}
            </div>
          )}

          <form id="reset-form" onSubmit={handleResetSubmit} noValidate>
            <div className="field">
              <label htmlFor="reset-email">Email address</label>
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="name@example.com"
                maxLength={254}
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                aria-invalid={Boolean(resetError)}
                aria-describedby="reset-email-error"
              />
              <p className="error-msg" id="reset-email-error" aria-live="polite">
                {resetError}
              </p>
            </div>

            <button
              type="submit"
              className={`btn${resetSubmitting ? ' is-loading' : ''}`}
              disabled={resetSubmitting}
            >
              <span className="spinner" aria-hidden="true" />
              <span className="btn-label">Send reset link</span>
            </button>
          </form>

          <p className="alt">
            <button
              type="button"
              className="link-btn"
              id="back-to-login"
              onClick={() => setView('login')}
            >
              Back to log in
            </button>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
