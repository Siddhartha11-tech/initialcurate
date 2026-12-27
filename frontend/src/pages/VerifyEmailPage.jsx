import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { apiRequest, EMAIL_RE, toRelativeRoute } from '../api/authApi';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const verifiedTokenRef = useRef(null);

  const [alert, setAlert] = useState(null);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setAlert({
        type: 'info',
        text: 'Open the verification link sent to your email, or enter your email below to generate a new verification link.'
      });
      return;
    }

    if (verifiedTokenRef.current === token) return;
    verifiedTokenRef.current = token;

    setAlert({ type: 'info', text: 'Verifying your email address...' });
    apiRequest(`/verify-email?token=${encodeURIComponent(token)}`, { method: 'GET' })
      .then((data) => {
        setAlert({
          type: 'success',
          text: data.message || 'Your email address has been verified!',
          canLogin: true
        });
      })
      .catch((err) => {
        setAlert({ type: 'error', text: err.message });
      });
  }, [token]);

  async function handleResend(e) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setEmailError('');

    setSubmitting(true);
    try {
      const data = await apiRequest('/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail.toLowerCase() })
      });
      setAlert({
        type: 'success',
        text: data.message,
        verifyRoute: data.verificationUrl ? toRelativeRoute(data.verificationUrl) : null
      });
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      headline="Confirm your email."
      description="Email verification keeps buyer orders and independent label applications secure on Curate."
      rightNav={<Link to="/login">Log in</Link>}
    >
      <h1>Email verification</h1>
      <p className="lede">Verify your email address to complete your registration.</p>

      {alert && (
        <div className={`alert alert--${alert.type}`} role="status">
          <span>{alert.text}</span>
          {alert.canLogin && (
            <>
              {' '}
              <Link to="/login?verified=1">Proceed to log in</Link>.
            </>
          )}
          {alert.verifyRoute && (
            <div style={{ marginTop: '0.5rem' }}>
              <strong>Verify email now:</strong>{' '}
              <Link to={alert.verifyRoute}>Click here to verify</Link>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleResend} noValidate>
        <div className="field">
          <label htmlFor="resend-email">Need a new verification link?</label>
          <input
            id="resend-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="name@example.com"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(emailError)}
            aria-describedby="resend-email-error"
          />
          <p className="error-msg" id="resend-email-error" aria-live="polite">
            {emailError}
          </p>
        </div>

        <button
          type="submit"
          className={`btn btn--outline${submitting ? ' is-loading' : ''}`}
          disabled={submitting}
        >
          <span className="spinner" aria-hidden="true" />
          <span className="btn-label">Resend verification link</span>
        </button>
      </form>

      <p className="alt">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthLayout>
  );
}
