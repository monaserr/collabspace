// Auth pages (Sign In / Sign Up) rebuilt from the UI Design "Sign in" and "Sign up" frames.
// Standalone layout: logo top-left, language dropdown top-right, centered card.
// Login wires to the real API auth module when a token backend is configured;
// the form posts to the real backend and shows the server's own error.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User } from 'lucide-react';
import { setRememberPref } from '../api/session';
import { login, forgotPassword, verifyResetOtp, resetPassword } from '../api/auth';
import LanguageMenu from '../components/LanguageMenu';
import './Auth.css';

// The backend's Google OAuth is misconfigured server-side (observed:
// the generated authorization URL carries no client_id and its callback
// points at http://127.0.0.1:8000). Only the backend owners can fix that, so the
// button stays visible per the design but explains itself instead of failing
// silently or pretending to work.
const GOOGLE_NOTE = "Google sign-in isn't available right now: the Google setup on the CollabSpace backend is incomplete. Please sign in with your email below.";

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.4-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/>
    </svg>
  );
}

function AuthShell({ children, up }) {
  return (
    <div className="auth">
      <header className="auth-top">
        <span className="auth-logo">Collabspace</span>
        <LanguageMenu buttonClass="auth-lang" />
      </header>
      <main className={`auth-main${up ? ' auth-main-up' : ''}`}>
        <div className="auth-card">{children}</div>
      </main>
    </div>
  );
}

export function SignIn() {
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [googleNote, setGoogleNote] = useState(false);
  // Reset flow: signin -> forgot-email -> forgot-otp -> forgot-done
  const [mode, setMode] = useState('signin');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      setRememberPref(remember);
      nav('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await forgotPassword(email);
      setMode('forgot-otp');
    } catch (err) {
      setError(err.message || 'Could not send the reset code');
    } finally {
      setBusy(false);
    }
  }

  async function applyReset(e) {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (newPassword !== confirmPassword) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      await verifyResetOtp({ email, otp });
      await resetPassword({ email, otp, password: newPassword, password_confirmation: confirmPassword });
      setMode('forgot-done');
    } catch (err) {
      setError(err.message || 'Reset failed - check the code and try again');
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'forgot-email') {
    return (
      <AuthShell>
        <h1>Reset Password</h1>
        <p className="auth-sub">Enter your account email and we will send you a one-time code.</p>
        <form onSubmit={sendCode} className="auth-form">
          <label>Email</label>
          <div className="auth-field"><Mail size={15} /><input type="email" autoComplete="email" placeholder="Your Email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          {error && <p className="auth-error">{error}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Sending...' : 'Send code'}</button>
        </form>
        <p className="auth-foot">
          <a className="auth-link" role="button" tabIndex={0} onClick={() => { setMode('signin'); setError(''); }}
             onKeyDown={(e) => { if (e.key === 'Enter') { setMode('signin'); setError(''); } }}>Back to Sign In</a>
        </p>
      </AuthShell>
    );
  }

  if (mode === 'forgot-otp') {
    return (
      <AuthShell>
        <h1>Reset Password</h1>
        <p className="auth-sub">Enter the code we sent to {email} and choose a new password.</p>
        <form onSubmit={applyReset} className="auth-form">
          <label>Code</label>
          <div className="auth-field"><Lock size={15} /><input autoComplete="one-time-code" placeholder="One-time code" value={otp} onChange={(e) => setOtp(e.target.value)} required /></div>
          <label>New Password</label>
          <div className="auth-field"><Lock size={15} /><input type="password" autoComplete="new-password" placeholder="New password (min 8 characters)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></div>
          <label>Confirm Password</label>
          <div className="auth-field"><Lock size={15} /><input type="password" autoComplete="new-password" placeholder="Repeat new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /></div>
          {error && <p className="auth-error">{error}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Updating...' : 'Update password'}</button>
        </form>
        <p className="auth-foot">
          <a className="auth-link" role="button" tabIndex={0} onClick={() => { setMode('forgot-email'); setError(''); }}
             onKeyDown={(e) => { if (e.key === 'Enter') { setMode('forgot-email'); setError(''); } }}>Resend code</a>
        </p>
      </AuthShell>
    );
  }

  if (mode === 'forgot-done') {
    return (
      <AuthShell>
        <h1>Password Updated</h1>
        <p className="auth-sub">Your password was changed. Sign in with your new password.</p>
        <button className="auth-submit" onClick={() => { setMode('signin'); setPassword(''); setOtp(''); setNewPassword(''); setConfirmPassword(''); setError(''); }}>Back to Sign In</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1>Sign In</h1>
      <p className="auth-sub">Welcome back, you've been missed!</p>
      <button type="button" className="auth-google" onClick={() => setGoogleNote(true)}><GoogleMark /> Sign With Google</button>
      {googleNote && <p className="auth-note">{GOOGLE_NOTE}</p>}
      <div className="auth-or"><span>OR</span></div>
      <form onSubmit={submit} className="auth-form">
        <label>Email</label>
        <div className="auth-field"><Mail size={15} /><input type="email" autoComplete="email" placeholder="Your Email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <label>Password</label>
        <div className="auth-field"><Lock size={15} /><input type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <div className="auth-row">
          <label className="auth-remember"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember Me</label>
          <a className="auth-link" role="button" tabIndex={0} onClick={() => { setMode('forgot-email'); setError(''); }}
             onKeyDown={(e) => { if (e.key === 'Enter') { setMode('forgot-email'); setError(''); } }}>Forget Password?</a>
        </div>
        {error && <p className="auth-error">{error}</p>}
        <button className="auth-submit" disabled={busy}>{busy ? 'Signing in...' : 'Log in'}</button>
      </form>
      <p className="auth-foot">Don't have an account yet? <Link to="/signup">Sign Up</Link></p>
    </AuthShell>
  );
}

export function SignUp() {
  // frame: taller card starts higher
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [googleNote, setGoogleNote] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { register } = await import('../api/auth');
      await register({ name, email, password });
      setRememberPref(remember);
      nav('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign up failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell up>
      <h1>Sign Up</h1>
      <p className="auth-sub">Connect with every application!</p>
      <button type="button" className="auth-google" onClick={() => setGoogleNote(true)}><GoogleMark /> Sign With Google</button>
      {googleNote && <p className="auth-note">{GOOGLE_NOTE}</p>}
      <div className="auth-or"><span>OR</span></div>
      <form onSubmit={submit} className="auth-form">
        <label>Full Name</label>
        <div className="auth-field"><User size={15} /><input autoComplete="name" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <label>Email</label>
        <div className="auth-field"><Mail size={15} /><input type="email" autoComplete="email" placeholder="Your Email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <label>Password</label>
        <div className="auth-field"><Lock size={15} /><input type="password" autoComplete="new-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <div className="auth-row">
          <label className="auth-remember"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember Me</label>
        </div>
        {error && <p className="auth-error">{error}</p>}
        <button className="auth-submit" disabled={busy}>{busy ? 'Signing up...' : 'Sign up'}</button>
      </form>
      <p className="auth-foot">Already have an account? <Link to="/signin">Sign In</Link></p>
    </AuthShell>
  );
}
