import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import PageTransition, { StaggerList, StaggerItem } from '../components/PageTransition';
import Logo from '../components/Logo';

const features = [
  { icon: '🤖', title: 'AI Resume Parsing', desc: 'Automatically extract skills, education, and experience from PDF and text resumes using NLP.' },
  { icon: '📊', title: 'Smart Ranking', desc: 'Objective scoring: 50% skill match, 30% experience, 20% education — stored in PostgreSQL.' },
  { icon: '🔍', title: 'Full-Text Search', desc: 'PostgreSQL tsvector search across resumes and jobs with ranked results.' },
  { icon: '⚡', title: 'Real-Time Analytics', desc: 'HR dashboards with charts, trends, and materialized views for fast insights.' },
  { icon: '🔐', title: 'Secure Access', desc: 'JWT authentication, role-based routes, audit logging, and transaction-safe applications.' },
  { icon: '🗄️', title: 'Advanced ADBMS', desc: 'Triggers, stored procedures, views, indexes, and JSONB for enterprise-grade data management.' },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <PageTransition className="page">
      <section className="hero container">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <p style={{
            display: 'inline-block',
            padding: '0.35rem 1rem',
            background: 'rgba(99, 102, 241, 0.15)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: 999,
            fontSize: '0.85rem',
            color: '#a5b4fc',
            marginBottom: '1.5rem',
          }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              <Logo size={22} showText={false} />
              AI-Powered Recruitment Platform
            </span>
          </p>
          <h1>
            Hire smarter with<br />intelligent resume screening
          </h1>
          <p className="hero-sub">
            Streamline hiring with automated parsing, candidate ranking,
            and PostgreSQL-powered search — built for modern HR teams.
          </p>
          <div className="hero-actions">
            <Link to="/jobs" className="btn btn-primary" style={{ textDecoration: 'none' }}>
              Browse Open Jobs →
            </Link>
            {!user && (
              <Link to="/register" className="btn btn-outline" style={{ textDecoration: 'none' }}>
                Create Account
              </Link>
            )}
            {user?.role === 'candidate' && (
              <Link to="/candidate" className="btn btn-outline" style={{ textDecoration: 'none' }}>My Dashboard</Link>
            )}
            {(user?.role === 'hr' || user?.role === 'admin') && (
              <Link to="/hr" className="btn btn-outline" style={{ textDecoration: 'none' }}>HR Dashboard</Link>
            )}
          </div>
        </motion.div>

        <motion.div
          className="animate-float"
          style={{
            marginTop: '4rem',
            display: 'flex',
            justifyContent: 'center',
            gap: '2rem',
            flexWrap: 'wrap',
            opacity: 0.9,
          }}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.6 }}
        >
          {[
            { label: 'Avg. Screen Time', value: '-70%' },
            { label: 'Match Accuracy', value: '92%' },
            { label: 'Applications', value: 'Live' },
          ].map((s) => (
            <div key={s.label} className="card" style={{ padding: '1.25rem 2rem', minWidth: 140, textAlign: 'center' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--accent)' }}>{s.value}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{s.label}</div>
            </div>
          ))}
        </motion.div>
      </section>

      <section className="container" style={{ paddingBottom: '4rem' }}>
        <div className="page-header" style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: 800 }}>Everything you need to hire</h2>
          <p style={{ margin: '0.5rem auto 0', maxWidth: 500 }}>From resume upload to ranked shortlists — one integrated platform.</p>
        </div>
        <StaggerList className="grid grid-3">
          {features.map((f) => (
            <StaggerItem key={f.title}>
              <div className="card card-hover card-glow">
                <div className="feature-icon">{f.icon}</div>
                <h3 style={{ marginBottom: '0.5rem', fontSize: '1.1rem' }}>{f.title}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            </StaggerItem>
          ))}
        </StaggerList>
      </section>
    </PageTransition>
  );
}
