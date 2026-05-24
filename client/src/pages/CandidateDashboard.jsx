import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { resumesAPI, applicationsAPI, candidatesAPI, notificationsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageTransition, { StaggerList, StaggerItem } from '../components/PageTransition';
import LoadingSpinner from '../components/LoadingSpinner';
import FileDropzone from '../components/FileDropzone';
import ScoreDisplay from '../components/ScoreDisplay';

function safeParseResumeContent(resume) {
  try {
    return typeof resume.parsed_content === 'string'
      ? JSON.parse(resume.parsed_content)
      : (resume.parsed_content || {});
  } catch {
    return {};
  }
}

function computeResumeMatch(parsed) {
  const skills = Array.isArray(parsed.skills) ? parsed.skills.filter(Boolean) : [];
  const education = Array.isArray(parsed.education) ? parsed.education.filter(Boolean) : [];
  const experience = Array.isArray(parsed.experience) ? parsed.experience.filter(Boolean) : [];
  const meta = parsed.parsing_meta || {};

  const skillScore = Math.min(50, skills.length * 6);
  const structureScore = Math.min(30, (education.length * 7.5) + (experience.length * 7.5));
  const confidenceScore = Math.min(20, Math.round(Number(meta.confidence || 0) * 20));
  const total = Math.round(skillScore + structureScore + confidenceScore);

  const summary =
    total >= 80 ? 'Strong resume profile' :
    total >= 60 ? 'Good resume, can be refined' :
    'Needs stronger resume content';

  return {
    total,
    summary,
    skillScore,
    structureScore,
    confidenceScore,
    skills,
    education,
    experience,
    meta,
  };
}

export default function CandidateDashboard() {
  const { user } = useAuth();
  const [resumes, setResumes] = useState([]);
  const [applications, setApplications] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [profile, setProfile] = useState(null);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [profileForm, setProfileForm] = useState({ phone: '', location: '', summary: '', fullName: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [editingResumeId, setEditingResumeId] = useState(null);
  const [parsedEditor, setParsedEditor] = useState({ skills: '', raw_text: '' });
  const [savingParsed, setSavingParsed] = useState(false);
  const [deletingResumeId, setDeletingResumeId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [resRes, appRes, profRes, notifRes] = await Promise.all([
        resumesAPI.my(),
        applicationsAPI.my(),
        candidatesAPI.myProfile().catch(() => ({ data: null })),
        notificationsAPI.list().catch(() => ({ data: [] })),
      ]);
      setResumes(resRes.data);
      setApplications(appRes.data);
      setProfile(profRes.data);
      setNotifications(notifRes.data || []);
      if (profRes.data) {
        setProfileForm({
          phone: profRes.data.phone || '',
          location: profRes.data.location || '',
          summary: profRes.data.summary || '',
          fullName: profRes.data.full_name || user?.fullName || '',
        });
      }
    } catch (err) {
      setError(err.userMessage || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) { setError('Please select a file'); return; }
    setUploading(true);
    setError('');
    setMessage('');
    try {
      const { data } = await resumesAPI.upload(file);
      const skills = data.parsed?.skills?.join(', ') || 'None detected';
      setMessage(`Resume parsed successfully! Skills: ${skills}`);
      setFile(null);
      load();
    } catch (err) {
      setError(err.userMessage || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await candidatesAPI.updateProfile(profileForm);
      setMessage('Profile updated');
      load();
    } catch (err) {
      setError(err.userMessage || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const beginEditParsed = (resume) => {
    const parsed = typeof resume.parsed_content === 'string' ? JSON.parse(resume.parsed_content) : (resume.parsed_content || {});
    setEditingResumeId(resume.resume_id);
    setParsedEditor({
      skills: Array.isArray(parsed.skills) ? parsed.skills.join(', ') : '',
      raw_text: parsed.raw_text || '',
    });
  };

  const handleSaveParsed = async (resumeId) => {
    setSavingParsed(true);
    setError('');
    try {
      const skills = parsedEditor.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await resumesAPI.updateParsed(resumeId, {
        skills,
        raw_text: parsedEditor.raw_text,
      });
      setMessage('Parsed resume data updated');
      setEditingResumeId(null);
      await load();
    } catch (err) {
      setError(err.userMessage || 'Failed to update parsed data');
    } finally {
      setSavingParsed(false);
    }
  };

  const handleDeleteResume = async (resumeId) => {
    if (!window.confirm('Remove this resume? This action cannot be undone.')) return;
    setDeletingResumeId(resumeId);
    setError('');
    try {
      await resumesAPI.remove(resumeId);
      setMessage('Resume removed');
      if (editingResumeId === resumeId) {
        setEditingResumeId(null);
      }
      await load();
    } catch (err) {
      setError(err.userMessage || 'Failed to remove resume');
    } finally {
      setDeletingResumeId(null);
    }
  };

  const parsedSkills = profile?.skills?.filter(Boolean) || [];
  const unread = notifications.filter((n) => !n.is_read).length;
  const activeResume = resumes.find((r) => r.is_active) || resumes[0] || null;
  const activeParsed = activeResume ? safeParseResumeContent(activeResume) : {};
  const resumeMatch = activeResume ? computeResumeMatch(activeParsed) : null;

  if (loading) return <div className="page"><LoadingSpinner label="Loading your dashboard..." /></div>;

  return (
    <PageTransition className="page">
      <div className="container">
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1>Welcome, {user?.fullName?.split(' ')[0] || 'Candidate'}</h1>
            <p>Manage your resume, track applications, and discover new opportunities.</p>
          </div>
          <Link to="/jobs" className="btn btn-primary" style={{ textDecoration: 'none' }}>Browse Jobs →</Link>
        </div>

        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <div className="grid grid-4" style={{ marginBottom: '2rem' }}>
          {[
            { label: 'Applications', value: applications.length, icon: '📋' },
            { label: 'Resumes', value: resumes.filter((r) => r.is_active).length, icon: '📄' },
            { label: 'Skills', value: parsedSkills.length, icon: '⚡' },
            { label: 'Notifications', value: unread, icon: '🔔' },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              className="card stat-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <span style={{ fontSize: '1.5rem' }}>{s.icon}</span>
              <h3>{s.value}</h3>
              <p>{s.label}</p>
            </motion.div>
          ))}
        </div>

        <div className="tabs">
          {['overview', 'resume', 'applications', 'profile'].map((t) => (
            <button key={t} type="button" className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="grid grid-2">
            <div className="card card-glow">
              <h2 style={{ marginBottom: '1rem' }}>Quick Upload</h2>
              <form onSubmit={handleUpload}>
                <FileDropzone onFileSelect={setFile} disabled={uploading} />
                <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', width: '100%' }} disabled={uploading || !file}>
                  {uploading ? 'Parsing with AI...' : 'Upload & Parse Resume'}
                </button>
              </form>
            </div>
            <div className="card">
              <h2 style={{ marginBottom: '1rem' }}>Recent Applications</h2>
              {applications.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>No applications yet. <Link to="/jobs">Apply now</Link></p>
              ) : (
                applications.slice(0, 3).map((a) => (
                  <div key={a.application_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderBottom: '1px solid var(--border)' }}>
                    <div>
                      <strong>{a.job_title}</strong>
                      <div><span className={`badge badge-${a.status}`}>{a.status}</span></div>
                    </div>
                    <ScoreDisplay score={a.overall_score} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'resume' && (
          <div className="card card-glow">
            <h2 style={{ marginBottom: '1rem' }}>My Resumes</h2>
            <form onSubmit={handleUpload} style={{ marginBottom: '2rem' }}>
              <FileDropzone onFileSelect={setFile} disabled={uploading} />
              <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }} disabled={uploading || !file}>
                {uploading ? 'Uploading...' : 'Upload New Resume'}
              </button>
            </form>
            {resumes.length === 0 ? (
              <div className="empty-state"><p>No resumes uploaded yet.</p></div>
            ) : (
              <StaggerList>
                {resumes.map((r) => {
                  const parsed = typeof r.parsed_content === 'string' ? JSON.parse(r.parsed_content) : r.parsed_content;
                  const parseMeta = parsed?.parsing_meta || {};
                  return (
                    <StaggerItem key={r.resume_id}>
                      <div style={{ padding: '1rem', background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', marginBottom: '0.75rem', border: r.is_active ? '1px solid var(--primary)' : '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                          <strong>{r.file_name}</strong>
                          {r.is_active && <span className="badge badge-shortlisted">Active</span>}
                        </div>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.35rem' }}>
                          {new Date(r.uploaded_at).toLocaleString()} · {(r.file_size / 1024).toFixed(1)} KB
                        </p>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.35rem' }}>
                          Parser: {parseMeta.source || 'unknown'} · Confidence: {parseMeta.confidence != null ? `${Math.round(Number(parseMeta.confidence) * 100)}%` : 'N/A'}
                        </p>
                        {parsed?.skills?.length > 0 && (
                          <div style={{ marginTop: '0.75rem' }}>
                            {parsed.skills.map((s) => <span key={s} className="skill-chip">{s}</span>)}
                          </div>
                        )}
                        {editingResumeId === r.resume_id ? (
                          <div style={{ marginTop: '0.9rem', borderTop: '1px solid var(--border)', paddingTop: '0.9rem' }}>
                            <div className="form-group" style={{ marginBottom: '0.6rem' }}>
                              <label>Skills (comma-separated)</label>
                              <input
                                className="input"
                                value={parsedEditor.skills}
                                onChange={(e) => setParsedEditor({ ...parsedEditor, skills: e.target.value })}
                              />
                            </div>
                            <div className="form-group">
                              <label>Raw Resume Text (optional)</label>
                              <textarea
                                className="textarea"
                                rows={5}
                                value={parsedEditor.raw_text}
                                onChange={(e) => setParsedEditor({ ...parsedEditor, raw_text: e.target.value })}
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                              <button type="button" className="btn btn-primary" disabled={savingParsed} onClick={() => handleSaveParsed(r.resume_id)}>
                                {savingParsed ? 'Saving...' : 'Save Parsed Data'}
                              </button>
                              <button type="button" className="btn btn-ghost" onClick={() => setEditingResumeId(null)}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ marginTop: '0.85rem' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <button type="button" className="btn btn-ghost" onClick={() => beginEditParsed(r)}>
                                Edit Parsed Data
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ color: '#ef4444', borderColor: '#ef4444' }}
                                disabled={deletingResumeId === r.resume_id}
                                onClick={() => handleDeleteResume(r.resume_id)}
                              >
                                {deletingResumeId === r.resume_id ? 'Removing...' : 'Remove Resume'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </StaggerItem>
                  );
                })}
              </StaggerList>
            )}
          </div>
        )}

        {tab === 'applications' && (
          <div className="card">
            <h2 style={{ marginBottom: '1rem' }}>Application History</h2>
            {applications.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📭</div>
                <p>You haven't applied to any jobs yet.</p>
                <Link to="/jobs" className="btn btn-primary" style={{ marginTop: '1rem', textDecoration: 'none' }}>Find Jobs</Link>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th>Job</th><th>Status</th><th>AI Score</th><th>Why This Score</th><th>Applied</th></tr>
                  </thead>
                  <tbody>
                    {applications.map((a) => (
                      <tr key={a.application_id}>
                        <td><strong>{a.job_title}</strong></td>
                        <td><span className={`badge badge-${a.status}`}>{a.status}</span></td>
                        <td><ScoreDisplay score={a.overall_score} /></td>
                        <td>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            Match: {a.skill_match_score != null ? `${Math.round(Number(a.skill_match_score))}%` : '—'}
                            {' · '}
                            Exp: {a.experience_score != null ? `${Math.round(Number(a.experience_score))}%` : '—'}
                            {' · '}
                            Edu: {a.education_score != null ? `${Math.round(Number(a.education_score))}%` : '—'}
                          </div>
                          {a.matched_skills?.length > 0 && (
                            <div style={{ marginTop: '0.3rem' }}>
                              {a.matched_skills.slice(0, 4).map((s) => <span key={`${a.application_id}-${s}`} className="skill-chip">{s}</span>)}
                            </div>
                          )}
                        </td>
                        <td>{new Date(a.applied_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div className="grid grid-2">
            <form className="card" onSubmit={handleSaveProfile}>
              <h2 style={{ marginBottom: '1rem' }}>Edit Profile</h2>
              <div className="form-group">
                <label>Full Name</label>
                <input className="input" value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input className="input" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Location</label>
                <input className="input" value={profileForm.location} onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Summary</label>
                <textarea className="textarea" rows={4} value={profileForm.summary} onChange={(e) => setProfileForm({ ...profileForm, summary: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>
            <div className="card">
              <h2 style={{ marginBottom: '1rem' }}>Your Skills</h2>
              {activeParsed?.parsing_meta && (
                <div style={{ marginBottom: '0.6rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  Last parsed: {activeParsed.parsing_meta.source || 'unknown'} · Confidence: {activeParsed.parsing_meta.confidence != null ? `${Math.round(Number(activeParsed.parsing_meta.confidence) * 100)}%` : 'N/A'}
                </div>
              )}
              {parsedSkills.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>Upload a resume to extract skills automatically.</p>
              ) : (
                parsedSkills.map((s) => (
                  <span key={s.skill_name || s} className="skill-chip">{s.skill_name || s}</span>
                ))
              )}
              {notifications.length > 0 && (
                <>
                  <h3 style={{ marginTop: '2rem', marginBottom: '0.75rem' }}>Notifications</h3>
                  {notifications.slice(0, 5).map((n) => (
                    <div key={n.notification_id} style={{ padding: '0.75rem', background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', marginBottom: '0.5rem', opacity: n.is_read ? 0.7 : 1 }}>
                      <strong>{n.title}</strong>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{n.message}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
            <div className="card card-glow">
              <h2 style={{ marginBottom: '1rem' }}>Resume Match Score</h2>
              {!resumeMatch ? (
                <p style={{ color: 'var(--text-muted)' }}>Upload a resume to see your match score and improvement hints.</p>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                    <ScoreDisplay score={resumeMatch.total} />
                    <div>
                      <strong>{resumeMatch.summary}</strong>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        Parser: {resumeMatch.meta.source || 'unknown'} · Confidence: {resumeMatch.meta.confidence != null ? `${Math.round(Number(resumeMatch.meta.confidence) * 100)}%` : 'N/A'}
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem', display: 'grid', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                        <span>Skill coverage</span>
                        <span>{resumeMatch.skillScore}/50</span>
                      </div>
                      <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 999 }}>
                        <div style={{ width: `${resumeMatch.skillScore * 2}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, var(--primary), var(--accent))' }} />
                      </div>
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                        <span>Resume structure</span>
                        <span>{resumeMatch.structureScore}/30</span>
                      </div>
                      <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 999 }}>
                        <div style={{ width: `${Math.round((resumeMatch.structureScore / 30) * 100)}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, #22d3ee, #34d399)' }} />
                      </div>
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                        <span>Parsing confidence</span>
                        <span>{resumeMatch.confidenceScore}/20</span>
                      </div>
                      <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 999 }}>
                        <div style={{ width: `${Math.round((resumeMatch.confidenceScore / 20) * 100)}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, #f59e0b, #fb7185)' }} />
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    Extracted skills: {resumeMatch.skills.length || 0} · Education items: {resumeMatch.education.length || 0} · Experience items: {resumeMatch.experience.length || 0}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
