import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Sparkles, Shield, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function AuthPage({ onAuthSuccess }) {
  const { login, register, addToast } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('final');
  const [branch, setBranch] = useState('Computer Science Engineering');
  const [batchYear, setBatchYear] = useState('2025');
  const [skills, setSkills] = useState('React, Node.js, Python, DSA');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (isRegister) {
        const skillsArray = skills.split(',').map(s => s.trim()).filter(Boolean);
        const result = await register({
          name,
          email,
          password,
          role,
          branch,
          batch_year: parseInt(batchYear),
          skills: skillsArray
        });
        if (result?.pending) return;
      } else {
        await login(email, password);
      }
      onAuthSuccess?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Quick Demo Logins
  const quickLogin = async (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setSubmitting(true);
    try {
      await login(demoEmail, demoPassword);
      onAuthSuccess?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '1fr 1.2fr', background: 'var(--bg)' }}>
      {/* Left Column: Brand Hero */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1e1b4b, #312e81, #0f172a)',
          color: '#ffffff',
          padding: '48px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.8rem' }}>🎓</span>
            <span style={{ fontSize: '1.4rem', fontWeight: '800', letterSpacing: '-0.02em' }}>CampusConnect</span>
          </div>
          <div style={{ fontSize: '0.85rem', opacity: 0.75, marginTop: '2px' }}>
            College Student & Alumni Career Network
          </div>
        </div>

        <div style={{ margin: '40px 0' }}>
          <h2 style={{ fontSize: '2rem', fontWeight: '800', lineHeight: '1.25', marginBottom: '16px' }}>
            Connect with college alumni, build your career, and track placements.
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.9rem', opacity: 0.9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} color="#10b981" />
              <span>Live Career Hub with genuine jobs from RemoteOK & Arbeitnow APIs</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} color="#10b981" />
              <span>Interactive ATS Resume Builder with Alumni Scorecard reviews</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} color="#10b981" />
              <span>Kanban Job Tracker with 1-click apply sync</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} color="#10b981" />
              <span>Branch and graduating batch community groups</span>
            </div>
          </div>
        </div>

        {/* Demo Fast Logins */}
        <div style={{ background: 'rgba(255, 255, 255, 0.08)', borderRadius: 'var(--radius)', padding: '16px', backdropFilter: 'blur(10px)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', opacity: '0.8', marginBottom: '8px' }}>
            ⚡ 1-Click Demo Evaluation Accounts:
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              className="btn btn-sm"
              onClick={() => quickLogin('test@college.edu', 'test1234')}
              style={{ background: 'rgba(255, 255, 255, 0.15)', color: '#fff', fontSize: '0.75rem' }}
            >
              Student (Yash)
            </button>
            <button
              className="btn btn-sm"
              onClick={() => quickLogin('priya@gmail.com', 'test1234')}
              style={{ background: 'rgba(255, 255, 255, 0.15)', color: '#fff', fontSize: '0.75rem' }}
            >
              Alumni (Priya - Google)
            </button>
            <button
              className="btn btn-sm"
              onClick={() => quickLogin('admin@college.edu', 'adminpassword123')}
              style={{ background: 'rgba(255, 255, 255, 0.15)', color: '#fff', fontSize: '0.75rem' }}
            >
              Admin
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Auth Form */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
        <div style={{ width: '100%', maxWidth: '440px' }}>
          <div style={{ marginBottom: '24px' }}>
            <h1 style={{ fontSize: '1.6rem', fontWeight: '800' }}>
              {isRegister ? 'Create Your Account' : 'Welcome Back'}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
              {isRegister ? 'Join your university networking platform' : 'Enter your college email to access your network'}
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {isRegister && (
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Full Name *</label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Yash Sharma"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Email Address *</label>
              <input
                type="email"
                className="input"
                placeholder="e.g. test@college.edu"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Password *</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            {isRegister && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Role</label>
                    <select className="select" value={role} onChange={e => setRole(e.target.value)}>
                      <option value="final">Final Year Student</option>
                      <option value="pre_final">Pre-Final Year</option>
                      <option value="alumni">Alumni</option>
                      <option value="recent_grad">Recent Graduate</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Batch Year</label>
                    <select className="select" value={batchYear} onChange={e => setBatchYear(e.target.value)}>
                      <option value="2024">2024</option>
                      <option value="2025">2025</option>
                      <option value="2026">2026</option>
                      <option value="2027">2027</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Branch / Department</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. Computer Science Engineering"
                    value={branch}
                    onChange={e => setBranch(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: '700', marginBottom: '4px' }}>Technical Skills (comma-separated)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. React, Node.js, Python, DSA"
                    value={skills}
                    onChange={e => setSkills(e.target.value)}
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ padding: '10px', marginTop: '6px' }}>
              {submitting ? 'Please wait...' : (isRegister ? 'Complete Registration' : 'Sign In')}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {isRegister ? 'Already have an account? ' : "Don't have an account yet? "}
            <button
              onClick={() => setIsRegister(prev => !prev)}
              style={{ background: 'transparent', border: 'none', color: 'var(--primary)', fontWeight: '700', cursor: 'pointer' }}
            >
              {isRegister ? 'Sign In' : 'Sign Up Free'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
