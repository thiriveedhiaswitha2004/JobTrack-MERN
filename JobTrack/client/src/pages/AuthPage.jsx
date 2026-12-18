import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/** One page for both login and register; `mode` switches the fields and copy. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  function validate() {
    const next = {};
    if (isRegister && values.name.trim().length < 2) next.name = 'Name must be at least 2 characters';
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) next.email = 'Enter a valid email address';
    if (isRegister) {
      if (values.password.length < 8) next.password = 'Password must be at least 8 characters';
      else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) next.password = 'Use letters and numbers';
    } else if (!values.password) next.password = 'Password is required';
    return next;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validate();
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      if (isRegister) await register({ name: values.name.trim(), email: values.email.trim(), password: values.password });
      else await login({ email: values.email.trim(), password: values.password });
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else setFormError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">Keep every job application, interview and follow-up in one place.</p>
        {formError && <p className="alert">{formError}</p>}

        {isRegister && (
          <label className="field">
            <span>Name</span>
            <input value={values.name} onChange={set('name')} autoComplete="name" aria-invalid={Boolean(errors.name)} />
            {errors.name && <small className="error">{errors.name}</small>}
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input type="email" value={values.email} onChange={set('email')} autoComplete="email" aria-invalid={Boolean(errors.email)} />
          {errors.email && <small className="error">{errors.email}</small>}
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            value={values.password}
            onChange={set('password')}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            aria-invalid={Boolean(errors.password)}
          />
          {errors.password && <small className="error">{errors.password}</small>}
        </label>

        <button className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
        </button>
        <p className="muted small center">
          {isRegister ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <>
              New here? <Link to="/register">Create an account</Link>
            </>
          )}
        </p>
      </form>
    </main>
  );
}
