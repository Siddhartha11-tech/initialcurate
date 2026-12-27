import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { apiRequest, evaluatePassword } from '../api/authApi';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null);

  const pwStatus = evaluatePassword(password);

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert(null);

    const next = {};
    if (!password || !pwStatus.isValid) {
      next.password = 'Password must be at least 8 characters and include a letter and a digit.';
    }
    if (!confirmPassword || confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await apiRequest('/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password })
      });
      navigate('/login?reset=1');
    } catch (err) {
      setAlert({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      headline="Reset your password."
      description="Choose a strong new password to get back into your Curate account."
      rightNav={<Link to="/login">Log in</Link>}
    >
      <h1>Set a new password</h1>
      <p className="lede">Enter and confirm your new password below.</p>

      {!token ? (
        <div className="alert alert--error" role="alert">
          Missing password reset token. Please request a new reset link from{' '}
          <Link to="/login">Log in</Link>.
        </div>
      ) : (
        <>
          {alert && (
            <div className={`alert alert--${alert.type}`} role="alert">
              {alert.text}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="password">New password</label>
              <div className="input-wrap">
                <input
                  id="password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby="password-rules password-error"
                />
                <button
                  type="button"
                  className="toggle-pw"
                  aria-controls="password"
                  aria-pressed={showPw}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPw((prev) => !prev)}
                >
                  {showPw ? 'Hide' : 'Show'}
                </button>
              </div>
              <div
                className="pw-meter"
                data-strength={password ? String(pwStatus.score) : undefined}
                aria-hidden="true"
              >
                <span />
              </div>
              <ul className="pw-rules" id="password-rules" aria-label="Password rules">
                <li className={pwStatus.length ? 'is-valid' : ''}>At least 8 characters</li>
                <li className={pwStatus.letter ? 'is-valid' : ''}>A letter</li>
                <li className={pwStatus.digit ? 'is-valid' : ''}>A digit</li>
              </ul>
              <p className="error-msg" id="password-error" aria-live="polite">
                {errors.password || ''}
              </p>
            </div>

            <div className="field">
              <label htmlFor="confirmPassword">Confirm new password</label>
              <div className="input-wrap">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={
                    Boolean(errors.confirmPassword) ||
                    Boolean(confirmPassword && confirmPassword !== password)
                  }
                  aria-describedby="confirmPassword-error"
                />
                <button
                  type="button"
                  className="toggle-pw"
                  aria-controls="confirmPassword"
                  aria-pressed={showConfirmPw}
                  aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowConfirmPw((prev) => !prev)}
                >
                  {showConfirmPw ? 'Hide' : 'Show'}
                </button>
              </div>
              <p className="error-msg" id="confirmPassword-error" aria-live="polite">
                {errors.confirmPassword ||
                  (confirmPassword && confirmPassword !== password
                    ? 'Passwords do not match.'
                    : '')}
              </p>
            </div>

            <button
              type="submit"
              className={`btn${submitting ? ' is-loading' : ''}`}
              disabled={submitting}
            >
              <span className="spinner" aria-hidden="true" />
              <span className="btn-label">Update password</span>
            </button>
          </form>
        </>
      )}

      <p className="alt">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthLayout>
  );
}
