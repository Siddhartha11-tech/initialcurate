import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import {
  apiRequest,
  EMAIL_RE,
  NEPALI_PHONE_RE,
  evaluatePassword,
  toRelativeRoute
} from '../api/authApi';

export default function RegisterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'vendor' ? 'vendor' : 'customer';

  const [role, setRole] = useState(initialRole);
  const [fullName, setFullName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [terms, setTerms] = useState(false);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    const paramRole = searchParams.get('role') === 'vendor' ? 'vendor' : 'customer';
    setRole(paramRole);
  }, [searchParams]);

  function handleRoleSwitch(nextRole) {
    setRole(nextRole);
    setErrors({});
    setAlert(null);
    if (nextRole === 'vendor') {
      setSearchParams({ role: 'vendor' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }

  const pwStatus = evaluatePassword(password);
  const isVendor = role === 'vendor';

  function validate() {
    const next = {};

    if (!isVendor) {
      if (!fullName.trim()) next.fullName = 'Please enter your full name.';
    } else {
      if (!contactPerson.trim()) next.contactPerson = 'Please enter the contact person name.';
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      next.email = 'Please enter your email address.';
    } else if (!EMAIL_RE.test(cleanEmail)) {
      next.email = 'Please enter a valid email address.';
    }

    if (!password) {
      next.password = 'Please create a password.';
    } else if (!pwStatus.isValid) {
      next.password = 'Password must be at least 8 characters and include a letter and a digit.';
    }

    if (!confirmPassword) {
      next.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match.';
    }

    if (isVendor) {
      if (!businessName.trim()) next.businessName = 'Please enter your label or business name.';
      const cleanPhone = phone.replace(/[\s-]/g, '');
      if (!cleanPhone) {
        next.phone = 'Please enter a contact phone number.';
      } else if (!NEPALI_PHONE_RE.test(cleanPhone)) {
        next.phone = 'Enter a valid 10-digit Nepali mobile number (e.g. 98XXXXXXXX).';
      }
      if (!address.trim()) next.address = 'Please enter your business address.';
      if (!description.trim()) next.description = 'Please add a short description of your label.';
    }

    if (!terms) {
      next.terms = 'You must agree to the terms to create an account.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert(null);

    if (!validate()) return;

    const payload = {
      role,
      fullName: isVendor ? contactPerson.trim() : fullName.trim(),
      email: email.trim().toLowerCase(),
      password
    };

    if (isVendor) {
      payload.vendor = {
        contactPerson: contactPerson.trim(),
        businessName: businessName.trim(),
        phone: phone.replace(/[\s-]/g, ''),
        address: address.trim(),
        description: description.trim()
      };
    }

    setSubmitting(true);
    try {
      const result = await apiRequest('/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setAlert({
        type: 'success',
        text: result.message || 'Account created! Please verify your email.',
        verifyRoute: result.verificationUrl ? toRelativeRoute(result.verificationUrl) : null
      });

      setFullName('');
      setContactPerson('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setBusinessName('');
      setPhone('');
      setAddress('');
      setDescription('');
      setTerms(false);
      setErrors({});
    } catch (err) {
      if (err instanceof TypeError) {
        setAlert({
          type: 'error',
          text: 'Unable to reach the server. Please try again shortly.'
        });
      } else {
        setAlert({ type: 'error', text: err.message });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      headline="Wear what you are into."
      description="Shoppers find labels by aesthetic. Labels reach shoppers who are looking for exactly what they make."
      rightNav={<Link to="/login">Log in</Link>}
    >
      <h1>Create your account</h1>
      <p className="lede" id="register-lede">
        {isVendor
          ? 'Apply to list your independent clothing label on Curate.'
          : 'Shop independent Nepali labels in one cart.'}
      </p>

      <div className="role-tabs" role="tablist" aria-label="Account type">
        <button
          type="button"
          role="tab"
          id="tab-customer"
          aria-selected={!isVendor}
          aria-controls="register-form"
          tabIndex={isVendor ? -1 : 0}
          onClick={() => handleRoleSwitch('customer')}
        >
          I am shopping
        </button>
        <button
          type="button"
          role="tab"
          id="tab-vendor"
          aria-selected={isVendor}
          aria-controls="register-form"
          tabIndex={isVendor ? 0 : -1}
          onClick={() => handleRoleSwitch('vendor')}
        >
          I sell a label
        </button>
      </div>

      {alert && (
        <div className={`alert alert--${alert.type}`} role="alert">
          <span>{alert.text}</span>
          {alert.verifyRoute && (
            <div style={{ marginTop: '0.5rem' }}>
              <strong>Verify email now:</strong>{' '}
              <Link to={alert.verifyRoute}>Click here to verify your email</Link>
            </div>
          )}
        </div>
      )}

      <form id="register-form" role="tabpanel" onSubmit={handleSubmit} noValidate>
        {isVendor && <p className="section-title section-title--first">Account details</p>}

        {!isVendor ? (
          <div className="field">
            <label htmlFor="fullName">Full name</label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              maxLength={100}
              placeholder="e.g. Aarati Gurung"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby="fullName-error"
            />
            <p className="error-msg" id="fullName-error" aria-live="polite">
              {errors.fullName || ''}
            </p>
          </div>
        ) : (
          <div className="field">
            <label htmlFor="contactPerson">Contact person</label>
            <input
              id="contactPerson"
              name="contactPerson"
              type="text"
              autoComplete="name"
              maxLength={100}
              placeholder="Owner or manager"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              aria-invalid={Boolean(errors.contactPerson)}
              aria-describedby="contactPerson-error"
            />
            <p className="error-msg" id="contactPerson-error" aria-live="polite">
              {errors.contactPerson || ''}
            </p>
          </div>
        )}

        <div className="field">
          <label htmlFor="email">Email address</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby="email-error"
          />
          <p className="error-msg" id="email-error" aria-live="polite">
            {errors.email || ''}
          </p>
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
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
          <label htmlFor="confirmPassword">Confirm password</label>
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
              (confirmPassword && confirmPassword !== password ? 'Passwords do not match.' : '')}
          </p>
        </div>

        {isVendor && (
          <div>
            <p className="section-title">Business details</p>

            <div className="field">
              <label htmlFor="businessName">Business name</label>
              <input
                id="businessName"
                name="businessName"
                type="text"
                autoComplete="organization"
                maxLength={100}
                placeholder="Label name shown to shoppers"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                aria-invalid={Boolean(errors.businessName)}
                aria-describedby="businessName-error"
              />
              <p className="error-msg" id="businessName-error" aria-live="polite">
                {errors.businessName || ''}
              </p>
            </div>

            <div className="field">
              <label htmlFor="phone">Phone</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                autoComplete="tel-national"
                inputMode="numeric"
                maxLength={12}
                placeholder="98XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby="phone-hint phone-error"
              />
              <p className="hint" id="phone-hint">
                10-digit Nepali mobile number.
              </p>
              <p className="error-msg" id="phone-error" aria-live="polite">
                {errors.phone || ''}
              </p>
            </div>

            <div className="field">
              <label htmlFor="address">Business address</label>
              <input
                id="address"
                name="address"
                type="text"
                autoComplete="street-address"
                maxLength={200}
                placeholder="Street, city"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                aria-invalid={Boolean(errors.address)}
                aria-describedby="address-error"
              />
              <p className="error-msg" id="address-error" aria-live="polite">
                {errors.address || ''}
              </p>
            </div>

            <div className="field">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                maxLength={500}
                placeholder="What you make, your aesthetic, where you are based"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby="description-count description-error"
              />
              <div className="counter" id="description-count">
                {description.length} / 500
              </div>
              <p className="error-msg" id="description-error" aria-live="polite">
                {errors.description || ''}
              </p>
            </div>
          </div>
        )}

        <div className="field">
          <label className="check" htmlFor="terms">
            <input
              id="terms"
              name="terms"
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              aria-describedby="terms-error"
            />
            <span>
              I agree to the{' '}
              <a href="#terms" onClick={(e) => e.preventDefault()}>
                {isVendor ? 'Vendor Terms and Privacy Policy' : 'Terms and Privacy Policy'}
              </a>
              .
            </span>
          </label>
          <p className="error-msg" id="terms-error" aria-live="polite">
            {errors.terms || ''}
          </p>
        </div>

        <button
          type="submit"
          className={`btn${submitting ? ' is-loading' : ''}`}
          disabled={submitting}
        >
          <span className="spinner" aria-hidden="true" />
          <span className="btn-label">Create account</span>
        </button>
      </form>

      <p className="alt">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
