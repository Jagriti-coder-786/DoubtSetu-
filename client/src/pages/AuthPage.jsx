import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { BrandMark } from '../components/BrandMark.jsx';
import { KineticDiagram } from '../components/KineticDiagram.jsx';

export function AuthPage() {
  const { setUser, setDemoMode, setTheme, toggleReduceMotion, reduceMotion, refreshWorkspace, runAction, busy } =
    useApp();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await runAction(async () => {
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      const payload = isRegister ? { name, email, password } : { email, password };
      const u = await apiFetch(endpoint, { method: 'POST', body: payload });
      setDemoMode(false);
      setUser(u);
      setTheme(u.theme === 'dark' ? 'dark' : 'light');
      if (Boolean(u.reduceMotion) !== reduceMotion) {
        await toggleReduceMotion();
      }
      await refreshWorkspace();
      navigate('/dashboard');
    });
  };

  return (
    <main className="auth">
      <section className="authart">
        <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
          <BrandMark />
        </Link>
        <h2 style={{ fontSize: 'clamp(36px, 5.5vw, 76px)', margin: '28px 0' }}>
          Good questions.
          <br />
          Better answers.
        </h2>
        <KineticDiagram />
        <p>Your space to figure things out.</p>
      </section>

      <section className="authform">
        <div className="head">
          <div className="mono accent">Personal study space</div>
          <h2>{isRegister ? 'Create account.' : 'Welcome back.'}</h2>
          <p>Continue at your own pace with source-grounded guidance.</p>
        </div>

        <div className="row" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            className={`btn ${!isRegister ? 'solid' : ''}`}
            onClick={() => setIsRegister(false)}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            className={`btn ${isRegister ? 'solid' : ''}`}
            onClick={() => setIsRegister(true)}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                name="name"
                type="text"
                required
                maxLength={80}
                autoComplete="name"
                placeholder="e.g. Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </>
          )}

          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@university.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label htmlFor="auth-password">Password</label>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
            <input
              id="auth-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              maxLength={128}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{ whiteSpace: 'nowrap' }}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          <div style={{ marginTop: 22 }} className="row">
            <button className="btn action" type="submit" disabled={busy}>
              {isRegister ? 'Create account' : 'Sign in'}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setDemoMode(true);
                navigate('/dashboard');
              }}
            >
              Try sample workspace ↗
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
