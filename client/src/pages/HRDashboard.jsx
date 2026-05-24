import { useEffect, useState, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, PieChart, Pie, Cell,
} from 'recharts';
import { motion } from 'framer-motion';
import { analyticsAPI, jobsAPI, searchAPI, applicationsAPI } from '../services/api';
import PageTransition, { StaggerItem, StaggerList } from '../components/PageTransition';
import LoadingSpinner from '../components/LoadingSpinner';
import ScoreDisplay from '../components/ScoreDisplay';

const CHART_COLORS = ['#6366f1', '#22d3ee', '#8b5cf6', '#34d399', '#fbbf24'];

export default function HRDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [rankings, setRankings] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchError, setSearchError] = useState('');
  const [newJob, setNewJob] = useState({ title: '', description: '', department: '', requiredSkills: '', location: 'Remote', minExperienceYears: 0 });
  const [selectedJob, setSelectedJob] = useState('');
  const [jobApps, setJobApps] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('analytics');
  const [searching, setSearching] = useState(false);
  const [posting, setPosting] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, rankRes, jobsRes] = await Promise.all([
        analyticsAPI.dashboard(),
        analyticsAPI.rankings(),
        jobsAPI.list({ status: 'all' }),
      ]);
      setDashboard(dashRes.data);
      setRankings(rankRes.data);
      setJobs(jobsRes.data);
    } catch (err) {
      setError(err.userMessage || 'Failed to load dashboard. Ensure API and database are running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  useEffect(() => {
    if (selectedJob) {
      applicationsAPI.byJob(selectedJob)
        .then((res) => setJobApps(res.data))
        .catch((err) => setError(err.userMessage));
    } else {
      setJobApps([]);
    }
  }, [selectedJob]);

  const refreshRankings = () => {
    if (selectedJob) {
      applicationsAPI.byJob(selectedJob).then((res) => setJobApps(res.data));
    } else {
      analyticsAPI.rankings().then((res) => setRankings(res.data));
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    setPosting(true);
    setMessage('');
    try {
      await jobsAPI.create({
        title: newJob.title,
        description: newJob.description,
        department: newJob.department,
        location: newJob.location,
        requiredSkills: newJob.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
        minExperienceYears: Number(newJob.minExperienceYears) || 0,
      });
      setMessage('Job posted successfully!');
      setNewJob({ title: '', description: '', department: '', requiredSkills: '', location: 'Remote', minExperienceYears: 0 });
      const jobsRes = await jobsAPI.list({ status: 'all' });
      setJobs(jobsRes.data);
      loadDashboard();
    } catch (err) {
      setMessage(err.userMessage || 'Failed to create job');
    } finally {
      setPosting(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchError('');
    try {
      const { data } = await searchAPI.resumes(searchQuery.trim());
      setSearchResults(data);
      if (!data.length) setSearchError('No resumes matched. Try keywords like "Python" or "React".');
    } catch (err) {
      setSearchError(err.userMessage || 'Search failed');
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleStatusUpdate = async (appId, status) => {
    try {
      await applicationsAPI.updateStatus(appId, status);
      refreshRankings();
      setMessage(`Status updated to ${status}`);
    } catch (err) {
      setError(err.userMessage || 'Failed to update status');
    }
  };

  const handleRecalculate = async (appId) => {
    try {
      await applicationsAPI.recalculate(appId);
      refreshRankings();
      setMessage('Score recalculated');
    } catch (err) {
      setError(err.userMessage || 'Recalculate failed');
    }
  };

  const stats = dashboard?.stats || {};
  const monthly = dashboard?.monthlyTrends || [];
  const topSkills = dashboard?.topSkills || [];
  const displayList = selectedJob ? jobApps : rankings;

  if (loading) return <div className="page"><LoadingSpinner label="Loading HR analytics..." /></div>;

  return (
    <PageTransition className="page">
      <div className="container">
        <div className="page-header">
          <h1>HR Command Center</h1>
          <p>Post jobs, search resumes with full-text search, and manage ranked candidates.</p>
        </div>

        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        <StaggerList className="grid grid-4" style={{ marginBottom: '2rem' }}>
          {[
            { label: 'Open Jobs', value: stats.open_jobs ?? 0, icon: '💼' },
            { label: 'Applications', value: stats.total_applications ?? 0, icon: '📥' },
            { label: 'Candidates', value: stats.total_candidates ?? 0, icon: '👥' },
            { label: 'Avg AI Score', value: stats.avg_candidate_score ? `${Number(stats.avg_candidate_score).toFixed(0)}%` : '—', icon: '🎯' },
          ].map((s, i) => (
            <StaggerItem key={s.label}>
              <motion.div className="card stat-card card-glow" whileHover={{ y: -3 }}>
                <span style={{ fontSize: '1.25rem' }}>{s.icon}</span>
                <h3>{s.value}</h3>
                <p>{s.label}</p>
              </motion.div>
            </StaggerItem>
          ))}
        </StaggerList>

        <div className="tabs">
          {['analytics', 'post-job', 'search', 'candidates'].map((t) => (
            <button key={t} type="button" className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t === 'post-job' ? 'Post Job' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'analytics' && (
          <div className="grid grid-2">
            <div className="card card-glow">
              <h2 style={{ marginBottom: '1.25rem' }}>Applications per Month</h2>
              {monthly.length === 0 ? (
                <div className="empty-state"><p>No application data yet</p></div>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={[...monthly].reverse()}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(99,120,160,0.2)" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={(v) => new Date(v).toLocaleDateString('en', { month: 'short' })}
                      stroke="#8b9cb8"
                      fontSize={12}
                    />
                    <YAxis stroke="#8b9cb8" fontSize={12} />
                    <Tooltip contentStyle={{ background: '#161c2a', border: '1px solid rgba(99,120,160,0.3)', borderRadius: 10 }} />
                    <Line type="monotone" dataKey="application_count" stroke="#6366f1" strokeWidth={3} dot={{ fill: '#6366f1' }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="card card-glow">
              <h2 style={{ marginBottom: '1.25rem' }}>Top Skills</h2>
              {topSkills.length === 0 ? (
                <div className="empty-state"><p>Upload resumes to see skill trends</p></div>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={topSkills.slice(0, 6)} layout="vertical">
                    <XAxis type="number" stroke="#8b9cb8" />
                    <YAxis type="category" dataKey="skill_name" width={90} stroke="#8b9cb8" fontSize={11} />
                    <Tooltip contentStyle={{ background: '#161c2a', border: '1px solid rgba(99,120,160,0.3)', borderRadius: 10 }} />
                    <Bar dataKey="candidate_count" fill="url(#skillGradient)" radius={[0, 6, 6, 0]} />
                    <defs>
                      <linearGradient id="skillGradient" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#6366f1" />
                        <stop offset="100%" stopColor="#22d3ee" />
                      </linearGradient>
                    </defs>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            {topSkills.length > 0 && (
              <div className="card" style={{ gridColumn: '1 / -1' }}>
                <h2 style={{ marginBottom: '1rem' }}>Skill Distribution</h2>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={topSkills.slice(0, 5)} dataKey="candidate_count" nameKey="skill_name" cx="50%" cy="50%" outerRadius={80} label>
                      {topSkills.slice(0, 5).map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#161c2a', border: '1px solid rgba(99,120,160,0.3)' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {tab === 'post-job' && (
          <div className="card card-glow" style={{ maxWidth: 640 }}>
            <h2 style={{ marginBottom: '1.5rem' }}>Post New Job</h2>
            <form onSubmit={handleCreateJob}>
              <div className="form-group">
                <label>Job Title</label>
                <input className="input" value={newJob.title} onChange={(e) => setNewJob({ ...newJob, title: e.target.value })} required placeholder="Senior Python Developer" />
              </div>
              <div className="grid grid-2">
                <div className="form-group">
                  <label>Department</label>
                  <input className="input" value={newJob.department} onChange={(e) => setNewJob({ ...newJob, department: e.target.value })} placeholder="Engineering" />
                </div>
                <div className="form-group">
                  <label>Location</label>
                  <input className="input" value={newJob.location} onChange={(e) => setNewJob({ ...newJob, location: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea className="textarea" rows={5} value={newJob.description} onChange={(e) => setNewJob({ ...newJob, description: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Required Skills (comma-separated)</label>
                <input className="input" value={newJob.requiredSkills} onChange={(e) => setNewJob({ ...newJob, requiredSkills: e.target.value })} placeholder="Python, React, PostgreSQL" />
              </div>
              <div className="form-group">
                <label>Min Experience (years)</label>
                <input className="input" type="number" min="0" step="0.5" value={newJob.minExperienceYears} onChange={(e) => setNewJob({ ...newJob, minExperienceYears: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={posting}>
                {posting ? 'Posting...' : 'Publish Job'}
              </button>
            </form>
          </div>
        )}

        {tab === 'search' && (
          <div className="card card-glow">
            <h2 style={{ marginBottom: '1rem' }}>Full-Text Resume Search</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.25rem', fontSize: '0.95rem' }}>
              Powered by PostgreSQL <code style={{ color: 'var(--accent)' }}>to_tsvector</code> / <code style={{ color: 'var(--accent)' }}>to_tsquery</code>
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <input
                className="input"
                placeholder='e.g. "Python React Developer"'
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                style={{ flex: 1, minWidth: 280 }}
              />
              <button className="btn btn-primary" onClick={handleSearch} disabled={searching}>
                {searching ? 'Searching...' : 'Search Resumes'}
              </button>
            </div>
            {searchError && <div className="alert alert-info" style={{ marginTop: '1rem' }}>{searchError}</div>}
            {searchResults.length > 0 && (
              <div style={{ marginTop: '1.5rem' }}>
                {searchResults.map((r, i) => (
                  <motion.div
                    key={r.resume_id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    style={{ padding: '1rem', background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', marginBottom: '0.75rem', border: '1px solid var(--border)' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{r.file_name}</strong>
                      <span className="job-tag">Rank: {r.rank?.toFixed(4)}</span>
                    </div>
                    {r.snippet && (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '0.5rem' }} dangerouslySetInnerHTML={{ __html: r.snippet }} />
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'candidates' && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
              <h2>Candidate Rankings</h2>
              <select className="select" value={selectedJob} onChange={(e) => setSelectedJob(e.target.value)} style={{ maxWidth: 320 }}>
                <option value="">All Jobs</option>
                {jobs.map((j) => <option key={j.job_id} value={j.job_id}>{j.title} ({j.status})</option>)}
              </select>
            </div>
            {displayList.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">👤</div>
                <p>No applications to rank yet.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Candidate</th>
                      <th>Job</th>
                      <th>AI Score</th>
                      <th>Explainability</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayList.map((r) => (
                      <tr key={r.application_id}>
                        <td><strong>#{r.rank_position || '—'}</strong></td>
                        <td>{r.candidate_name}<br /><span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{r.email}</span></td>
                        <td>{r.job_title}</td>
                        <td><ScoreDisplay score={r.overall_score} /></td>
                        <td>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            Match: {r.skill_match_score != null ? `${Math.round(Number(r.skill_match_score))}%` : '—'}
                            {' · '}
                            Exp: {r.experience_score != null ? `${Math.round(Number(r.experience_score))}%` : '—'}
                          </div>
                          {r.matched_skills?.length > 0 && (
                            <div style={{ marginTop: '0.3rem' }}>
                              {r.matched_skills.slice(0, 3).map((s) => (
                                <span key={`${r.application_id}-m-${s}`} className="skill-chip">+{s}</span>
                              ))}
                            </div>
                          )}
                          {r.missing_skills?.length > 0 && (
                            <div style={{ marginTop: '0.3rem' }}>
                              {r.missing_skills.slice(0, 2).map((s) => (
                                <span key={`${r.application_id}-x-${s}`} className="badge badge-rejected" style={{ marginRight: '0.35rem' }}>Missing: {s}</span>
                              ))}
                            </div>
                          )}
                          <div style={{ marginTop: '0.25rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Parser: {r.parsing_source || 'unknown'} · Confidence: {r.parsing_confidence != null ? `${Math.round(Number(r.parsing_confidence) * 100)}%` : 'N/A'}
                          </div>
                        </td>
                        <td><span className={`badge badge-${r.status}`}>{r.status}</span></td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <select
                              className="select"
                              style={{ width: 'auto', padding: '0.35rem 0.5rem', fontSize: '0.85rem' }}
                              value={r.status}
                              onChange={(e) => handleStatusUpdate(r.application_id, e.target.value)}
                            >
                              {['pending', 'reviewing', 'shortlisted', 'rejected', 'hired'].map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                            <button type="button" className="btn btn-ghost" style={{ fontSize: '0.8rem' }} onClick={() => handleRecalculate(r.application_id)}>
                              ↻ Score
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
