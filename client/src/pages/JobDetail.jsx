import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { jobsAPI, applicationsAPI, resumesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageTransition from '../components/PageTransition';
import LoadingSpinner from '../components/LoadingSpinner';
import ScoreDisplay from '../components/ScoreDisplay';

function parseSkills(skills) {
  if (Array.isArray(skills)) return skills;
  if (typeof skills === 'string') {
    try { return JSON.parse(skills); } catch { return []; }
  }
  return [];
}

export default function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [lastScore, setLastScore] = useState(null);

  useEffect(() => {
    setLoading(true);
    jobsAPI.get(id)
      .then((res) => setJob(res.data))
      .catch((err) => setError(err.userMessage || 'Job not found'))
      .finally(() => setLoading(false));

    if (user?.role === 'candidate') {
      resumesAPI.my()
        .then((res) => {
          const active = res.data.filter((r) => r.is_active);
          setResumes(active);
          if (active[0]) setSelectedResume(active[0].resume_id);
        })
        .catch(() => {});
    }
  }, [id, user]);

  const handleApply = async () => {
    if (!selectedResume) {
      setError('Please upload a resume on your dashboard first.');
      return;
    }
    setApplying(true);
    setError('');
    setMessage('');
    try {
      const { data } = await applicationsAPI.apply({ jobId: id, resumeId: selectedResume });
      setMessage('Application submitted successfully!');
      setLastScore(data.score);
    } catch (err) {
      setError(err.userMessage || err.response?.data?.error || 'Application failed');
    } finally {
      setApplying(false);
    }
  };

  if (loading) return <div className="page"><LoadingSpinner /></div>;
  if (!job) {
    return (
      <div className="page container">
        <div className="alert alert-error">{error || 'Job not found'}</div>
        <Link to="/jobs" className="btn btn-outline">← Back to jobs</Link>
      </div>
    );
  }

  const skills = parseSkills(job.required_skills);

  return (
    <PageTransition className="page">
      <div className="container" style={{ maxWidth: 860 }}>
        <Link to="/jobs" style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem', display: 'inline-block' }}>
          ← Back to jobs
        </Link>

        <motion.div className="card card-glow" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.75rem' }}>{job.title}</h1>
          <div className="job-card-meta">
            {job.department && <span className="job-tag">{job.department}</span>}
            <span className="job-tag">{job.location || 'Remote'}</span>
            <span className="job-tag">{job.employment_type}</span>
            {job.min_experience_years > 0 && (
              <span className="job-tag">{job.min_experience_years}+ yrs exp</span>
            )}
          </div>

          <h3 style={{ margin: '1.5rem 0 0.75rem', fontSize: '1rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Description</h3>
          <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>{job.description}</p>

          {skills.length > 0 && (
            <>
              <h3 style={{ margin: '1.5rem 0 0.75rem', fontSize: '1rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Required Skills</h3>
              <div>{skills.map((s) => <span key={s} className="skill-chip">{s}</span>)}</div>
            </>
          )}

          {user?.role === 'candidate' && (
            <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
              {message && <div className="alert alert-success">{message}</div>}
              {error && <div className="alert alert-error">{error}</div>}
              {lastScore && (
                <div className="alert alert-info" style={{ alignItems: 'center' }}>
                  <span>Your AI match score:</span>
                  <ScoreDisplay score={lastScore.overall_score} />
                </div>
              )}
              {resumes.length > 0 ? (
                <>
                  <div className="form-group">
                    <label>Select Resume</label>
                    <select className="select" value={selectedResume} onChange={(e) => setSelectedResume(e.target.value)}>
                      {resumes.map((r) => (
                        <option key={r.resume_id} value={r.resume_id}>{r.file_name}</option>
                      ))}
                    </select>
                  </div>
                  <motion.button
                    className="btn btn-primary"
                    onClick={handleApply}
                    disabled={applying}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    {applying ? 'Submitting...' : 'Apply Now'}
                  </motion.button>
                </>
              ) : (
                <div>
                  <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>Upload a resume before applying.</p>
                  <button className="btn btn-primary" onClick={() => navigate('/candidate')}>Go to Dashboard →</button>
                </div>
              )}
            </div>
          )}
          {!user && (
            <div style={{ marginTop: '2rem' }}>
              <Link to="/login" className="btn btn-primary" style={{ textDecoration: 'none' }}>Login to Apply</Link>
            </div>
          )}
        </motion.div>
      </div>
    </PageTransition>
  );
}
