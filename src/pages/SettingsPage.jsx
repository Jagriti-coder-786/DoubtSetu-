import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Upload } from 'lucide-react';
import { api, del, patch, post } from '../api';
import { useApp } from '../context/AppContext.jsx';
import {
  Btn,
  Feedback,
  Head,
  Load,
  Modal,
  useAction,
  useLoad,
} from '../components/UiPrimitives.jsx';

export function SettingsPage() {
  const { user, setUser, logout } = useApp();
  const [tab, setTab] = useState('profile');
  const [profile, setProfile] = useState({
    name: user.name,
    course: user.course,
    year: user.year,
  });
  const [prefs, setPrefs] = useState(user.preferences);
  const [dialog, setDialog] = useState('');
  const [current, setCurrent] = useState('');
  const [value, setValue] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [target, setTarget] = useState('');
  const [weeklySummary, setWeeklySummary] = useState(null);

  const sessions = useLoad('/sessions');
  const saved = useLoad('/saved-explanations');
  const avatarRef = useRef();
  const a = useAction();
  const navigate = useNavigate();

  const setP = (k, v) => setPrefs((p) => ({ ...p, [k]: v }));

  const savePrefs = () =>
    a.run(async () => {
      const u = await patch('/preferences', prefs);
      setUser(u);
      setPrefs(u.preferences);
    }, 'Preferences saved.');

  const immediate = (k, v) =>
    a.run(async () => {
      const u = await patch('/preferences', { [k]: v });
      setUser(u);
      setPrefs(u.preferences);
    }, 'Preference saved.');

  const open = (d, t = '') => {
    setDialog(d);
    setCurrent('');
    setValue('');
    setConfirmText('');
    setTarget(t);
  };
  const close = () => {
    setDialog('');
    setCurrent('');
    setValue('');
  };

  const execute = () =>
    a.run(async () => {
      if (dialog === 'password') await post('/security/password', { current, password: value });
      if (dialog === 'email') await post('/security/email', { current, email: value });
      if (dialog === 'revoke') {
        await del('/sessions/' + target);
        await sessions.refresh();
      }
      if (dialog === 'revokeall') {
        await del('/sessions');
        await sessions.refresh();
      }
      if (dialog === 'history') await del('/chats');
      if (dialog === 'delete') {
        await del('/account', { password: current, confirm: confirmText });
        setUser(null);
        navigate('/auth');
      }
      const msg =
        dialog === 'email' ? 'Verification link sent to the new address.' : 'Request completed.';
      close();
      a.setNotice(msg);
    });

  async function uploadAvatar(file) {
    if (!file) return;
    const fd = new FormData();
    fd.append('avatar', file);
    await a.run(async () => {
      const updated = await api('/profile/avatar', { method: 'POST', body: fd });
      setUser(updated);
    }, 'Profile picture updated.');
  }

  async function download() {
    await a.run(async () => {
      const data = await api('/export');
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      );
      const l = document.createElement('a');
      l.href = url;
      l.download = 'doubtsetu-data.json';
      l.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  return (
    <>
      <Head
        eyebrow="Make it yours"
        title="Your space. Your rules."
        description="Manage your account and personalize your learning experience."
      />

      <div className="hero identity">
        <div className="avatar bigavatar">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name} />
          ) : (
            user.name.slice(0, 2).toUpperCase()
          )}
        </div>
        <div className="grow">
          <div className="eyebrow">Personal workspace</div>
          <h2>{user.name}</h2>
          <p>{user.email}</p>
        </div>
        <div className="row">
          <Btn onClick={() => avatarRef.current.click()} disabled={a.busy}>
            <Upload size={15} /> Upload photo
          </Btn>
          {user.hasAvatar && (
            <Btn
              disabled={a.busy}
              onClick={() =>
                a.run(async () => setUser(await del('/profile/avatar')), 'Profile photo removed.')
              }
            >
              Remove
            </Btn>
          )}
          <input
            hidden
            ref={avatarRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              uploadAvatar(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      <div className="segments settings-tabs">
        {[
          ['profile', 'Profile'],
          ['security', 'Security'],
          ['learning', 'Learning'],
          ['appearance', 'Appearance'],
          ['privacy', 'Privacy & data'],
        ].map(([k, n]) => (
          <button key={k} className={tab === k ? 'selected' : ''} onClick={() => setTab(k)}>
            {n}
          </button>
        ))}
      </div>

      <Feedback a={a} />

      {tab === 'profile' && (
        <section className="panel">
          <h2>Your profile</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              a.run(async () => setUser(await patch('/profile', profile)), 'Profile saved.');
            }}
          >
            <label>
              Full name
              <input
                required
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              />
            </label>
            <label>
              Email
              <input value={user.email} readOnly />
            </label>
            <div className="row">
              <Btn type="button" onClick={() => open('email')}>
                Change email
              </Btn>
              {!user.verified && (
                <Btn
                  type="button"
                  disabled={a.busy}
                  onClick={() => a.run(() => post('/auth/verify', {}), 'Verification email sent.')}
                >
                  Send verification
                </Btn>
              )}
            </div>
            <p>{user.verified ? 'Email verified' : 'Email not verified'}</p>
            <label>
              Course
              <input
                value={profile.course}
                onChange={(e) => setProfile((p) => ({ ...p, course: e.target.value }))}
              />
            </label>
            <label>
              Academic year
              <input
                value={profile.year}
                onChange={(e) => setProfile((p) => ({ ...p, year: e.target.value }))}
              />
            </label>
            <Btn red disabled={a.busy}>
              Save changes
            </Btn>
          </form>
        </section>
      )}

      {tab === 'security' && (
        <>
          <section className="panel">
            <h2>Account security</h2>
            <div className="listrow">
              <div className="grow">
                <b>Password</b>
                <p>Change using your current credentials.</p>
              </div>
              <Btn onClick={() => open('password')}>Change ↗</Btn>
            </div>
            <div className="listrow">
              <div className="grow">
                <b>Recovery</b>
                <p>Send a password reset email.</p>
              </div>
              <Btn
                disabled={a.busy}
                onClick={() =>
                  a.run(
                    () => post('/auth/forgot', { email: user.email }),
                    'Recovery request submitted.'
                  )
                }
              >
                Recover
              </Btn>
            </div>
          </section>

          <section className="panel">
            <h2>Active sessions</h2>
            <Load r={sessions}>
              {(sessions.data || []).map((s) => (
                <div className="listrow" key={s.id}>
                  <Shield size={19} />
                  <div className="grow">
                    <b>{s.agent}</b>
                    <small>{new Date(s.createdAt).toLocaleString()}</small>
                  </div>
                  {s.current ? (
                    <span className="tag strong">Current</span>
                  ) : (
                    <Btn onClick={() => open('revoke', s.id)}>Revoke</Btn>
                  )}
                </div>
              ))}
              <Btn onClick={() => open('revokeall')}>Sign out other sessions</Btn>
            </Load>
          </section>
        </>
      )}

      {tab === 'learning' && (
        <>
          <section className="panel">
            <h2>Learning preferences</h2>
            <label>
              Teaching style
              <select value={prefs.mode} onChange={(e) => setP('mode', e.target.value)}>
                <option value="guided">Socratic · Hint → Explanation → Answer</option>
                <option value="direct">Direct explanation</option>
              </select>
            </label>
            <label>
              Explanation language
              <select value={prefs.language} onChange={(e) => setP('language', e.target.value)}>
                {['English', 'Hindi', 'Hinglish'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Daily study goal (minutes)
              <input
                type="number"
                min="15"
                max="180"
                value={prefs.minutes}
                onChange={(e) => setP('minutes', +e.target.value)}
              />
            </label>
            <label>
              Assessment difficulty
              <select value={prefs.difficulty} onChange={(e) => setP('difficulty', e.target.value)}>
                {['adaptive', 'easy', 'medium', 'hard'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>

            <div className="listrow">
              <div className="grow">
                <b>In-app revision reminders</b>
                <p>Highlight due revisions on your dashboard and planner.</p>
              </div>
              <button
                type="button"
                className={`switch ${prefs.reminders ? 'on' : ''}`}
                role="switch"
                aria-checked={Boolean(prefs.reminders)}
                aria-label="In-app revision reminders"
                onClick={() => setP('reminders', !prefs.reminders)}
              />
            </div>

            <div className="listrow">
              <div className="grow">
                <b>Weekly learning summaries</b>
                <p>Generate 7-day recall &amp; mastery reports (SMTP optional for email).</p>
              </div>
              <button
                type="button"
                className={`switch ${prefs.weekly ? 'on' : ''}`}
                role="switch"
                aria-checked={Boolean(prefs.weekly)}
                aria-label="Weekly learning summaries"
                onClick={() => setP('weekly', !prefs.weekly)}
              />
            </div>

            <div className="row" style={{ marginTop: 12 }}>
              <Btn red disabled={a.busy} onClick={savePrefs}>
                Save preferences
              </Btn>
              <Btn
                disabled={a.busy}
                onClick={() =>
                  a.run(async () => setWeeklySummary(await api('/reports/weekly')))
                }
              >
                Preview weekly report
              </Btn>
              <Btn
                disabled={a.busy}
                onClick={() =>
                  a.run(
                    () => post('/reports/weekly/send', {}),
                    'Weekly summary sent to your email.'
                  )
                }
              >
                Email weekly report
              </Btn>
            </div>

            {weeklySummary && (
              <div className="message success" style={{ marginTop: 12 }}>
                <b>7-day summary:</b> {weeklySummary.attemptsCount} attempts ·{' '}
                {weeklySummary.averageAccuracy ?? '—'}% accuracy ·{' '}
                {weeklySummary.assessedTopics}/{weeklySummary.totalTopics} topics assessed ·{' '}
                {weeklySummary.completedPlanTasks} completed tasks
              </div>
            )}
          </section>

          <section className="panel">
            <h2>Saved AI explanations</h2>
            <Load r={saved}>
              {(saved.data || []).map((item) => (
                <div className="listrow" key={item._id}>
                  <div className="grow">
                    <b>{item.title}</b>
                    <p>{item.response?.answer || item.response?.explanation}</p>
                  </div>
                  <Btn
                    onClick={() =>
                      a.run(async () => {
                        await del(`/saved-explanations/${item._id}`);
                        await saved.refresh();
                      })
                    }
                  >
                    Remove
                  </Btn>
                </div>
              ))}
              {!saved.data?.length && <p>No saved explanations yet.</p>}
            </Load>
          </section>
        </>
      )}

      {tab === 'appearance' && (
        <>
          <section className="panel">
            <h2>Appearance</h2>
            <div className="grid3 themechoices">
              {['light', 'dark', 'system'].map((t) => (
                <button
                  key={t}
                  className={`themechoice ${user.preferences.theme === t ? 'chosen' : ''}`}
                  onClick={() => immediate('theme', t)}
                >
                  <div className={`minitheme ${t}`}>
                    <span />
                    <span />
                    <span />
                  </div>
                  {t} {user.preferences.theme === t ? '✓' : ''}
                </button>
              ))}
            </div>
          </section>

          <section className="panel">
            <h2>Motion &amp; accessibility</h2>
            <div className="listrow">
              <div className="grow">
                <b>Interface animations</b>
                <p>Respect system reduced-motion settings.</p>
              </div>
              <button
                className={`switch ${user.preferences.motion ? 'on' : ''}`}
                role="switch"
                aria-checked={user.preferences.motion}
                aria-label="Interface animations"
                onClick={() => immediate('motion', !user.preferences.motion)}
              />
            </div>
          </section>
        </>
      )}

      {tab === 'privacy' && (
        <>
          <section className="panel">
            <h2>Privacy &amp; personal data</h2>
            <div className="listrow">
              <div className="grow">
                <b>Export personal data</b>
                <p>Download your account and learning records as JSON.</p>
              </div>
              <Btn onClick={download} disabled={a.busy}>
                Export ↗
              </Btn>
            </div>
            <div className="listrow">
              <div className="grow">
                <b>Conversation history</b>
                <p>Delete saved tutoring conversations.</p>
              </div>
              <Btn onClick={() => open('history')}>Clear</Btn>
            </div>
            <div className="listrow">
              <div className="grow">
                <b>Uploaded study materials</b>
              </div>
              <Link to="/library">Manage ↗</Link>
            </div>
          </section>

          <section className="panel danger">
            <h2>Delete account</h2>
            <p>Permanently remove your account and associated learning records.</p>
            <Btn red onClick={() => open('delete')}>
              Delete my account
            </Btn>
          </section>

          <Btn onClick={logout}>Sign out ↗</Btn>
        </>
      )}

      {dialog && (
        <Modal
          title={
            {
              password: 'Change password',
              email: 'Change email',
              revoke: 'Revoke session?',
              revokeall: 'Sign out other sessions?',
              history: 'Delete all conversations?',
              delete: 'Permanently delete account?',
            }[dialog]
          }
          onClose={close}
        >
          <Feedback a={a} />
          {['password', 'email', 'delete'].includes(dialog) && (
            <label>
              Current password
              <input
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </label>
          )}
          {dialog === 'password' && (
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
          )}
          {dialog === 'email' && (
            <label>
              New email
              <input type="email" value={value} onChange={(e) => setValue(e.target.value)} />
            </label>
          )}
          {dialog === 'delete' && (
            <>
              <p>This cannot be undone.</p>
              <label>
                Type DELETE
                <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
              </label>
            </>
          )}
          {dialog === 'history' && <p>All saved tutoring conversations will be removed.</p>}
          <div className="row">
            <Btn
              red
              disabled={
                a.busy ||
                (['password', 'email', 'delete'].includes(dialog) && !current) ||
                (dialog === 'delete' && confirmText !== 'DELETE')
              }
              onClick={execute}
            >
              Confirm
            </Btn>
            <Btn onClick={close}>Cancel</Btn>
          </div>
        </Modal>
      )}
    </>
  );
}
