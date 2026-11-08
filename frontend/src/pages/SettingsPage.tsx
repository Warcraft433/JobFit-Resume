import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { apiClient, initializeCsrf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setMessage('');
    if (newPassword !== confirmPassword) { setError('The new passwords do not match.'); return; }
    setBusy(true);
    try {
      await initializeCsrf();
      await apiClient.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setMessage('Password changed successfully.');
    } catch (e: any) { setError(e?.response?.data?.message || 'Could not change the password.'); }
    finally { setBusy(false); }
  };

  const deleteAccount = async () => {
    setError(''); setMessage(''); setBusy(true);
    try {
      await initializeCsrf();
      await apiClient.delete('/auth/account', { data: { currentPassword: deletePassword } });
      await logout();
      navigate('/', { replace: true });
    } catch (e: any) { setError(e?.response?.data?.error?.details || e?.response?.data?.message || 'Could not delete the account.'); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <div className="eyebrow">PREFERENCES</div>
          <h1>Appearance & settings</h1>
          <p>Personalize your workspace. The resume document remains print-friendly in every theme.</p>
        </div>
      </div>

      <div className="content-layout">
        <section className="card">
          <h2>Appearance</h2>
          <p className="sub">Switch the application theme instantly.</p>
          <div className="steps">
            <div
              className="step"
            >
              <div className="stepicon">☀</div>
              <div className="steptext">
                <b>Light Professional</b>
                <p>Charcoal · Moonlit Silver · Signal Red</p>
              </div>
              <button className={`btn ${theme === 'light' ? 'primary' : ''}`} onClick={() => setTheme('light')} aria-pressed={theme === 'light'}>Select</button>
            </div>

            <div
              className="step"
            >
              <div className="stepicon">☾</div>
              <div className="steptext">
                <b>Dark Neon</b>
                <p>Jet Black · Neon Red · Neon Blue</p>
              </div>
              <button className={`btn ${theme === 'dark' ? 'primary' : ''}`} onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'}>Select</button>
            </div>
          </div>
        </section>

        <section className="card">
          <h2>Account security</h2>
          <p className="sub">Passwords are sent only over your authenticated session and are never stored in browser storage.</p>
          {error && <div className="callout" role="alert">{error}</div>}
          {message && <div className="callout" role="status">{message}</div>}
          <form onSubmit={changePassword}>
            <div className="field"><label htmlFor="current-password">Current password</label><input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} /></div>
            <div className="field"><label htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" minLength={6} required value={newPassword} onChange={e => setNewPassword(e.target.value)} /></div>
            <div className="field"><label htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" autoComplete="new-password" minLength={6} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></div>
            <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
          </form>
          <hr />
          <h3>Delete account</h3>
          <p className="hint">This permanently removes your profile, saved jobs, analyses, resumes, and applications.</p>
          {!showDeleteConfirmation ? (
            <button className="btn danger" type="button" disabled={busy} onClick={() => setShowDeleteConfirmation(true)}>Delete my account</button>
          ) : (
            <div className="resultbox">
              <p><b>This permanently deletes your workspace.</b> Enter your current password to confirm.</p>
              <div className="field"><label htmlFor="delete-password">Current password</label><input id="delete-password" type="password" autoComplete="current-password" required value={deletePassword} onChange={e => setDeletePassword(e.target.value)} /></div>
              <button className="btn danger" type="button" disabled={busy || !deletePassword} onClick={deleteAccount}>{busy ? 'Deleting…' : 'Permanently delete account'}</button>
              <button className="btn secondary" type="button" disabled={busy} onClick={() => { setShowDeleteConfirmation(false); setDeletePassword(''); }}>Cancel</button>
            </div>
          )}
        </section>

        <aside className="card">
          <h2>Privacy & integrity</h2>
          <p className="sub">A trustworthy resume workflow should preserve user control.</p>
          <div className="resultbox">
            <b style={{ fontSize: '12px' }}>✓ Profile-grounded content</b>
            <p className="hint">
              The resume assistant uses deterministic text rules and details you saved. Profile information is not independently verified, and no AI model is called.
            </p>
          </div>
          <div className="resultbox">
            <b style={{ fontSize: '12px' }}>✓ Document export</b>
            <p className="hint">
              Exported resumes should use a clean white background, selectable text and predictable page breaks.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
