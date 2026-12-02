import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { WorkspaceShell } from '../components/WorkspaceShell.jsx';

export function SettingsPage() {
  const {
    demoMode,
    setDemoMode,
    effectiveUser,
    setUser,
    theme,
    setTheme,
    reduceMotion,
    toggleReduceMotion,
    setDemoName,
    setDemoTarget,
    runAction,
    showNotice,
    busy,
  } = useApp();
  const navigate = useNavigate();

  const [name, setName] = useState(effectiveUser?.name || 'Student');
  const [target, setTarget] = useState(effectiveUser?.target || 45);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (effectiveUser) {
      setName(effectiveUser.name || 'Student');
      setTarget(effectiveUser.target || 45);
    }
  }, [effectiveUser]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (demoMode) {
      setDemoName(name.trim() || 'Student');
      setDemoTarget(Number(target));
      showNotice('Sample workspace preferences updated locally.');
      return;
    }
    await runAction(async () => {
      const updated = await apiFetch('/profile', {
        method: 'PATCH',
        body: { name: name.trim(), target: Number(target), theme, reduceMotion },
      });
      setUser(updated);
      showNotice('Preferences saved.');
    });
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (demoMode) return;
    await runAction(async () => {
      await apiFetch('/profile/password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      showNotice('Password updated.');
    });
  };

  const handleLogout = async () => {
    if (demoMode) {
      setDemoMode(false);
      navigate('/');
      return;
    }
    await runAction(async () => {
      await apiFetch('/auth/logout', { method: 'POST' });
      setUser(null);
      navigate('/');
    });
  };

  return (
    <WorkspaceShell title="Profile & Settings">
      <div className="head">
        <div className="mono accent">Personal workspace</div>
        <h2>Your preferences.</h2>
        <p>Keep your study space readable, calm, and calibrated to your daily schedule.</p>
      </div>

      <form onSubmit={handleSaveProfile} className="frame">
        <div className="two">
          <div>
            <label htmlFor="pref-name">Display name</label>
            <input
              id="pref-name"
              name="name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="pref-target">Daily study target (minutes)</label>
            <select
              id="pref-target"
              name="target"
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
            >
              {[15, 30, 45, 60, 90].map((m) => (
                <option key={m} value={m}>
                  {m} minutes / day
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <button className="btn solid" type="submit" disabled={busy}>
            Save preferences
          </button>
        </div>
      </form>

      <div className="line" />

      <h3>Appearance &amp; motion</h3>
      <div className="row" style={{ margin: '15px 0' }}>
        <button
          type="button"
          className={`btn ${theme === 'light' ? 'solid' : ''}`}
          onClick={() => setTheme('light')}
        >
          Chalk / light
        </button>
        <button
          type="button"
          className={`btn ${theme === 'dark' ? 'solid' : ''}`}
          onClick={() => setTheme('dark')}
        >
          Carbon / dark
        </button>
        <button type="button" className="btn" onClick={toggleReduceMotion}>
          Reduce motion: {reduceMotion ? 'On' : 'Off'}
        </button>
      </div>

      {!demoMode && (
        <>
          <div className="line" />
          <h3>Security</h3>
          <form onSubmit={handlePasswordChange} className="frame" style={{ marginTop: 12 }}>
            <div className="two">
              <div>
                <label htmlFor="curr-pass">Current password</label>
                <input
                  id="curr-pass"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="new-pass">New password (min 8 characters)</label>
                <input
                  id="new-pass"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit" disabled={busy}>
                Update password
              </button>
            </div>
          </form>
        </>
      )}

      <div className="line" />
      <button type="button" className="btn ghost" onClick={handleLogout} disabled={busy}>
        {demoMode ? 'Exit sample workspace' : 'Sign out'}
      </button>
    </WorkspaceShell>
  );
}
