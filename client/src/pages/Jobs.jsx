import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { jobsAPI, searchAPI } from '../services/api';
import PageTransition, { StaggerList, StaggerItem } from '../components/PageTransition';
import LoadingSpinner from '../components/LoadingSpinner';

function parseSkills(skills) {
  if (Array.isArray(skills)) return skills;
  if (typeof skills === 'string') {
    try { return JSON.parse(skills); } catch { return []; }
  }
  return [];
}

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searching, setSearching] = useState(false);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await jobsAPI.list({ status: 'open' });
      setJobs(res.data);
    } catch (err) {
      setError(err.userMessage || 'Failed to load jobs. Is the API server running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadJobs(); }, [loadJobs]);

  const handleSearch = async () => {
    if (!search.trim()) {
      loadJobs();
      return;
    }
    setSearching(true);
    setError('');
    try {
      const res = await searchAPI.jobs(search.trim());
      if (res.data?.length) {
        const ids = new Set(res.data.map((j) => j.job_id));
        const full = await jobsAPI.list({ status: 'open' });
        setJobs(full.data.filter((j) => ids.has(j.job_id)));
      } else {
        setJobs([]);
      }
    } catch {
      const q = search.toLowerCase();
      const res = await jobsAPI.list({ status: 'open' });
      setJobs(res.data.filter((j) =>
        j.title?.toLowerCase().includes(q) || j.description?.toLowerCase().includes(q)
      ));
    } finally {
      setSearching(false);
    }
  };

  return (
    <PageTransition className="page">
      <div className="container">
        <div className="page-header">
          <h1>Open Positions</h1>
          <p>Discover roles matched to your skills — apply in one click after uploading your resume.</p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
          <input
            className="input"
            placeholder="Search jobs (e.g. Python Developer)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            style={{ flex: 1, minWidth: 240, maxWidth: 480 }}
          />
          <button className="btn btn-primary" onClick={handleSearch} disabled={searching}>
            {searching ? 'Searching...' : 'Search'}
          </button>
          {search && (
            <button className="btn btn-outline" onClick={() => { setSearch(''); loadJobs(); }}>Clear</button>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <LoadingSpinner label="Loading positions..." />
        ) : jobs.length === 0 ? (
          <div className="card empty-state">
            <div className="empty-state-icon">💼</div>
            <h3>No open positions</h3>
            <p>Check back soon or register as HR to post jobs.</p>
          </div>
        ) : (
          <StaggerList className="grid grid-2">
            {jobs.map((job) => {
              const skills = parseSkills(job.required_skills);
              return (
                <StaggerItem key={job.job_id}>
                  <motion.div className="card card-hover card-glow" whileHover={{ y: -4 }}>
                    <h3 style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>{job.title}</h3>
                    <div className="job-card-meta">
                      {job.department && <span className="job-tag">{job.department}</span>}
                      <span className="job-tag">{job.location || 'Remote'}</span>
                      <span className="job-tag">{job.employment_type || 'full-time'}</span>
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginBottom: '1rem', lineHeight: 1.6 }}>
                      {job.description?.slice(0, 160)}{(job.description?.length || 0) > 160 ? '...' : ''}
                    </p>
                    {skills.length > 0 && (
                      <div style={{ marginBottom: '1.25rem' }}>
                        {skills.slice(0, 4).map((s) => <span key={s} className="skill-chip">{s}</span>)}
                      </div>
                    )}
                    <Link to={`/jobs/${job.job_id}`} className="btn btn-primary" style={{ textDecoration: 'none' }}>
                      View & Apply →
                    </Link>
                  </motion.div>
                </StaggerItem>
              );
            })}
          </StaggerList>
        )}
      </div>
    </PageTransition>
  );
}
