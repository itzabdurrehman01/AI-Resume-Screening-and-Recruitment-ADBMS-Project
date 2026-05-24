import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import PageTransition from '../components/PageTransition';

export default function Register() {
  const [form, setForm] = useState({
    email: '', password: '', fullName: '', role: 'candidate', phone: '', location: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await register(form);
      navigate(user.role === 'candidate' ? '/candidate' : '/hr');
    } catch (err) {
      setError(err.userMessage || err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <PageTransition className="auth-card card card-glow" style={{ maxWidth: 480 }}>
        <h2>Create account</h2>
        <p className="subtitle">Join as a candidate or HR professional</p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Full Name</label>
            <input className="input" name="fullName" value={form.fullName} onChange={handleChange} required placeholder="Jane Doe" />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input className="input" type="email" name="email" value={form.email} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input className="input" type="password" name="password" value={form.password} onChange={handleChange} required minLength={6} placeholder="Min. 6 characters" />
          </div>
          <div className="form-group">
            <label>I am a</label>
            <select className="select" name="role" value={form.role} onChange={handleChange}>
              <option value="candidate">Job Seeker (Candidate)</option>
              <option value="hr">HR / Recruiter</option>
            </select>
          </div>
          {form.role === 'candidate' && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
              <div className="form-group">
                <label>Phone</label>
                <input className="input" name="phone" value={form.phone} onChange={handleChange} placeholder="Optional" />
              </div>
              <div className="form-group">
                <label>Location</label>
                <input className="input" name="location" value={form.location} onChange={handleChange} placeholder="City, Country" />
              </div>
            </motion.div>
          )}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
        <p style={{ marginTop: '1.5rem', color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center' }}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </PageTransition>
    </div>
  );
}
