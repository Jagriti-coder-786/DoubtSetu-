import React, { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Moon, Shield, Sun } from 'lucide-react';
import { post } from '../api';
import { useApp } from '../context/AppContext.jsx';
import { Brand, Btn, Feedback, Orbit, useAction } from '../components/UiPrimitives.jsx';

export function AuthPage() {
  const { user, setUser, dark, toggleTheme } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [mode, setMode] = useState(
    params.has('reset')
      ? 'reset'
      : params.has('verify') || params.has('change')
        ? 'confirm'
        : 'login'
  );
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const a = useAction();

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    a.run(async () => {
      if (mode === 'forgot') {
        const r = await post('/auth/forgot', { email: form.email });
        a.setNotice(r.message);
        return;
      }
      if (mode === 'reset') {
        await post('/auth/reset', { token: params.get('reset'), password: form.password });
        setMode('login');
        setForm({ ...form, password: '' });
        a.setNotice('Password updated. Sign in again.');
        return;
      }
      if (mode === 'confirm') {
        await post('/auth/confirm-email', {
          token: params.get('verify') || params.get('change'),
          kind: params.has('verify') ? 'verify' : 'change',
        });
        setMode('login');
        a.setNotice('Email confirmed.');
        return;
      }
      const u = await post('/auth/' + (mode === 'signup' ? 'register' : 'login'), form);
      setUser(u);
      navigate('/dashboard');
    });
  };

  if (user && ['login', 'signup'].includes(mode)) return <Navigate to="/dashboard" replace />;

  return (
    <div className="authpage">
      <header className="landingnav">
        <Brand />
        <Btn onClick={toggleTheme} aria-label="Switch theme">
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </Btn>
      </header>

      <div className="authsplit">
        <aside className="authart">
          <div>
            <div className="eyebrow accent">Your next chapter</div>
            <h2>
              Better questions.
              <br />
              Deeper understanding.
            </h2>
          </div>
          <Orbit />
          <p>Understand / Practice / Remember</p>
        </aside>

        <main className="authform">
          <motion.div initial={{ y: 10 }} animate={{ y: 0 }} className="formbox">
            <div className="eyebrow accent">Your study workspace</div>
            <h1>
              {
                {
                  login: 'Welcome back.',
                  signup: 'Start learning.',
                  forgot: 'Recover your account.',
                  reset: 'Reset your password.',
                  confirm: 'Confirm your email.',
                }[mode]
              }
            </h1>

            {['login', 'signup'].includes(mode) && (
              <div className="segments">
                <button className={mode === 'login' ? 'selected' : ''} onClick={() => setMode('login')}>
                  Sign in
                </button>
                <button className={mode === 'signup' ? 'selected' : ''} onClick={() => setMode('signup')}>
                  Create account
                </button>
              </div>
            )}

            <Feedback a={a} />

            <form onSubmit={submit}>
              {mode === 'signup' && (
                <label>
                  Full name
                  <input
                    required
                    value={form.name}
                    onChange={(e) => update('name', e.target.value)}
                    autoComplete="name"
                  />
                </label>
              )}

              {!['reset', 'confirm'].includes(mode) && (
                <label>
                  Email address
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => update('email', e.target.value)}
                    autoComplete="email"
                  />
                </label>
              )}

              {!['forgot', 'confirm'].includes(mode) && (
                <label>
                  Password
                  <div className="password">
                    <input
                      required
                      minLength={8}
                      maxLength={72}
                      type={show ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => update('password', e.target.value)}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    />
                    <button type="button" onClick={() => setShow(!show)}>
                      {show ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </label>
              )}

              {mode === 'signup' && <small>At least 8 characters; use a unique password.</small>}

              {mode === 'login' && (
                <button className="textbtn" type="button" onClick={() => setMode('forgot')}>
                  Forgot password?
                </button>
              )}

              <Btn primary disabled={a.busy} type="submit">
                {
                  {
                    login: 'Sign in',
                    signup: 'Create my account',
                    forgot: 'Request reset link',
                    reset: 'Save password',
                    confirm: 'Confirm email',
                  }[mode]
                }{' '}
                ↗
              </Btn>
            </form>

            {!['login', 'signup'].includes(mode) && (
              <button className="textbtn" onClick={() => setMode('login')}>
                ← Back to sign in
              </button>
            )}

            <p className="secure">
              <Shield size={15} /> Private learning workspace
            </p>
          </motion.div>
        </main>
      </div>
    </div>
  );
}
