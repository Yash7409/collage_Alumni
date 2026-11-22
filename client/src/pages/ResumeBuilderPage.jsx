import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  FileText,
  Printer,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Star,
  ExternalLink,
  ChevronDown
} from 'lucide-react';

export default function ResumeBuilderPage() {
  const { user, addToast } = useAuth();
  const [template, setTemplate] = useState('modern_ats');
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'reviews'

  // Resume form state
  const [resumeData, setResumeData] = useState({
    personal: {
      full_name: user?.name || '',
      email: user?.email || '',
      phone: '+91 98765 43210',
      location: 'Delhi, India',
      linkedin: 'linkedin.com/in/student',
      github: 'github.com/student',
      summary: 'Passionate computer science student with strong foundations in data structures, algorithms, and full-stack software development.'
    },
    education: [
      {
        institution: 'University Institute of Engineering & Technology',
        degree: 'Bachelor of Technology',
        field: user?.branch || 'Computer Science Engineering',
        start_year: '2021',
        end_year: user?.batch_year?.toString() || '2025',
        grade: '8.8 CGPA'
      }
    ],
    experience: [],
    projects: [],
    skills: {
      technical: ['C++', 'Python', 'JavaScript', 'TypeScript', 'SQL'],
      frameworks: ['React', 'Node.js', 'Express', 'TailwindCSS'],
      tools: ['Git', 'Docker', 'Postman', 'Linux', 'MongoDB']
    }
  });

  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    // Pre-fill from existing resume if saved
    request('/resumes/default')
      .then(res => {
        if (res && res.data) {
          setResumeData(res.data);
          if (res.template) setTemplate(res.template);
        }
      })
      .catch(() => {});
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const handleSave = async () => {
    try {
      await request('/resumes', {
        method: 'POST',
        body: JSON.stringify({
          title: `${user?.name || 'My'} Resume`,
          data: resumeData,
          template
        })
      });
      addToast('Resume saved successfully!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const addEducation = () => {
    setResumeData(prev => ({
      ...prev,
      education: [
        ...prev.education,
        { institution: '', degree: 'B.Tech', field: '', start_year: '2021', end_year: '2025', grade: '' }
      ]
    }));
  };

  const addExperience = () => {
    setResumeData(prev => ({
      ...prev,
      experience: [
        ...prev.experience,
        { company: '', role: '', location: '', start_date: '', end_date: '', bullets: ['Implemented core REST APIs using Express and Node.js'] }
      ]
    }));
  };

  const addProject = () => {
    setResumeData(prev => ({
      ...prev,
      projects: [
        ...prev.projects,
        { title: '', tech_stack: ['React', 'Node.js'], link: '', bullets: ['Developed responsive web app with 99.9% uptime'] }
      ]
    }));
  };

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
      {/* Header & Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>ATS Resume Builder</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
            Live reactive A4 preview, clean ATS compliance, and zero-dependency vector PDF printing.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <select
            className="select"
            value={template}
            onChange={e => setTemplate(e.target.value)}
            style={{ width: 'auto', fontSize: '0.82rem' }}
          >
            <option value="modern_ats">Template: Modern ATS</option>
            <option value="minimal_clean">Template: Minimal Clean</option>
            <option value="classic_serif">Template: Classic Academic</option>
          </select>

          <button className="btn btn-secondary btn-sm" onClick={handleSave}>
            Save Cloud Copy
          </button>

          <button className="btn btn-primary btn-sm" onClick={handlePrint} style={{ gap: '6px' }}>
            <Printer size={15} /> Print / Export PDF
          </button>
        </div>
      </div>

      {/* Editor & Live Preview Split Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: '24px', alignItems: 'flex-start' }}>
        {/* Left Column: Form Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* 1. Personal Details */}
          <div className="card" style={{ padding: '16px 18px' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: '700', marginBottom: '10px' }}>1. Contact & Links</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <input
                className="input"
                placeholder="Full Name"
                value={resumeData.personal.full_name}
                onChange={e => setResumeData({ ...resumeData, personal: { ...resumeData.personal, full_name: e.target.value } })}
              />
              <input
                className="input"
                placeholder="Email Address"
                value={resumeData.personal.email}
                onChange={e => setResumeData({ ...resumeData, personal: { ...resumeData.personal, email: e.target.value } })}
              />
              <input
                className="input"
                placeholder="Phone Number"
                value={resumeData.personal.phone}
                onChange={e => setResumeData({ ...resumeData, personal: { ...resumeData.personal, phone: e.target.value } })}
              />
              <input
                className="input"
                placeholder="Location"
                value={resumeData.personal.location}
                onChange={e => setResumeData({ ...resumeData, personal: { ...resumeData.personal, location: e.target.value } })}
              />
              <input
                className="input"
                placeholder="LinkedIn"
                value={resumeData.personal.linkedin}
                onChange={e => setResumeData({ ...resumeData, personal: { ...resumeData.personal, linkedin: e.target.value } })}
              />
              <input
                className="input"
                placeholder="GitHub"
                value={resumeData.personal.github}
                onChange={e => setResumeData({ ...resumeData, personal: { ...resumeData.personal, github: e.target.value } })}
              />
            </div>
            <textarea
              className="textarea"
              rows="2"
              placeholder="Professional Summary..."
              value={resumeData.personal.summary}
              onChange={e => setResumeData({ ...resumeData, personal: { ...resumeData.personal, summary: e.target.value } })}
              style={{ marginTop: '10px' }}
            />
          </div>

          {/* 2. Education */}
          <div className="card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ fontSize: '0.9rem', fontWeight: '700' }}>2. Education</h3>
              <button className="btn btn-ghost btn-sm" onClick={addEducation}>+ Add</button>
            </div>
            {resumeData.education.map((edu, idx) => (
              <div key={idx} style={{ marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid var(--border)' }}>
                <input
                  className="input"
                  placeholder="Institution / College"
                  value={edu.institution}
                  onChange={e => {
                    const list = [...resumeData.education];
                    list[idx].institution = e.target.value;
                    setResumeData({ ...resumeData, education: list });
                  }}
                  style={{ marginBottom: '6px' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <input
                    className="input"
                    placeholder="Degree & Branch"
                    value={edu.degree}
                    onChange={e => {
                      const list = [...resumeData.education];
                      list[idx].degree = e.target.value;
                      setResumeData({ ...resumeData, education: list });
                    }}
                  />
                  <input
                    className="input"
                    placeholder="CGPA / Percentage"
                    value={edu.grade}
                    onChange={e => {
                      const list = [...resumeData.education];
                      list[idx].grade = e.target.value;
                      setResumeData({ ...resumeData, education: list });
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* 3. Experience */}
          <div className="card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ fontSize: '0.9rem', fontWeight: '700' }}>3. Work Experience / Internships</h3>
              <button className="btn btn-ghost btn-sm" onClick={addExperience}>+ Add</button>
            </div>
            {resumeData.experience.length === 0 ? (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No experience added. Click + Add to include internships or roles.</div>
            ) : (
              resumeData.experience.map((exp, idx) => (
                <div key={idx} style={{ marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '6px' }}>
                    <input
                      className="input"
                      placeholder="Company"
                      value={exp.company}
                      onChange={e => {
                        const list = [...resumeData.experience];
                        list[idx].company = e.target.value;
                        setResumeData({ ...resumeData, experience: list });
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Role"
                      value={exp.role}
                      onChange={e => {
                        const list = [...resumeData.experience];
                        list[idx].role = e.target.value;
                        setResumeData({ ...resumeData, experience: list });
                      }}
                    />
                  </div>
                  <input
                    className="input"
                    placeholder="Key impact bullets (comma separated)"
                    value={exp.bullets?.join('; ') || ''}
                    onChange={e => {
                      const list = [...resumeData.experience];
                      list[idx].bullets = e.target.value.split(';').map(s => s.trim());
                      setResumeData({ ...resumeData, experience: list });
                    }}
                  />
                </div>
              ))
            )}
          </div>

          {/* 4. Projects */}
          <div className="card" style={{ padding: '16px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ fontSize: '0.9rem', fontWeight: '700' }}>4. Key Technical Projects</h3>
              <button className="btn btn-ghost btn-sm" onClick={addProject}>+ Add</button>
            </div>
            {resumeData.projects.length === 0 ? (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No projects added yet. Click + Add to showcase your code.</div>
            ) : (
              resumeData.projects.map((proj, idx) => (
                <div key={idx} style={{ marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '6px' }}>
                    <input
                      className="input"
                      placeholder="Project Title"
                      value={proj.title}
                      onChange={e => {
                        const list = [...resumeData.projects];
                        list[idx].title = e.target.value;
                        setResumeData({ ...resumeData, projects: list });
                      }}
                    />
                    <input
                      className="input"
                      placeholder="Tech Stack (e.g. React, Node.js)"
                      value={proj.tech_stack?.join(', ') || ''}
                      onChange={e => {
                        const list = [...resumeData.projects];
                        list[idx].tech_stack = e.target.value.split(',').map(s => s.trim());
                        setResumeData({ ...resumeData, projects: list });
                      }}
                    />
                  </div>
                  <input
                    className="input"
                    placeholder="Key features (semicolon separated)"
                    value={proj.bullets?.join('; ') || ''}
                    onChange={e => {
                      const list = [...resumeData.projects];
                      list[idx].bullets = e.target.value.split(';').map(s => s.trim());
                      setResumeData({ ...resumeData, projects: list });
                    }}
                  />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Live Printable Sheet Preview */}
        <div style={{ position: 'sticky', top: '24px' }}>
          <div
            id="resume-printable-sheet"
            style={{
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
              padding: '40px 44px',
              minHeight: '680px',
              fontFamily: template === 'classic_serif' ? 'Georgia, serif' : 'system-ui, sans-serif',
              fontSize: '11px',
              lineHeight: '1.45'
            }}
          >
            {/* Resume Header */}
            <div style={{ textAlign: 'center', borderBottom: '1.5px solid #0f172a', paddingBottom: '10px', marginBottom: '14px' }}>
              <h1 style={{ fontSize: '20px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 4px 0' }}>
                {resumeData.personal.full_name || 'YOUR FULL NAME'}
              </h1>
              <div style={{ fontSize: '10px', color: '#475569', display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {resumeData.personal.email && <span>{resumeData.personal.email}</span>}
                {resumeData.personal.phone && <span>· {resumeData.personal.phone}</span>}
                {resumeData.personal.location && <span>· {resumeData.personal.location}</span>}
                {resumeData.personal.linkedin && <span>· {resumeData.personal.linkedin}</span>}
                {resumeData.personal.github && <span>· {resumeData.personal.github}</span>}
              </div>
            </div>

            {/* Summary */}
            {resumeData.personal.summary && (
              <div style={{ marginBottom: '12px' }}>
                <p style={{ color: '#334155' }}>{resumeData.personal.summary}</p>
              </div>
            )}

            {/* Education */}
            {resumeData.education.length > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <div style={{ fontWeight: '800', fontSize: '11px', textTransform: 'uppercase', borderBottom: '1px solid #cbd5e1', paddingBottom: '2px', marginBottom: '6px' }}>
                  Education
                </div>
                {resumeData.education.map((edu, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <div>
                      <strong>{edu.institution || 'College Name'}</strong> — {edu.degree} in {edu.field} ({edu.grade})
                    </div>
                    <div style={{ color: '#64748b' }}>{edu.start_year} - {edu.end_year}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Experience */}
            {resumeData.experience.length > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <div style={{ fontWeight: '800', fontSize: '11px', textTransform: 'uppercase', borderBottom: '1px solid #cbd5e1', paddingBottom: '2px', marginBottom: '6px' }}>
                  Professional Experience
                </div>
                {resumeData.experience.map((exp, idx) => (
                  <div key={idx} style={{ marginBottom: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '700' }}>
                      <span>{exp.role} — {exp.company}</span>
                      <span style={{ color: '#64748b', fontWeight: '400' }}>{exp.location}</span>
                    </div>
                    {exp.bullets?.length > 0 && (
                      <ul style={{ paddingLeft: '16px', marginTop: '3px' }}>
                        {exp.bullets.map((b, bIdx) => <li key={bIdx}>{b}</li>)}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Projects */}
            {resumeData.projects.length > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <div style={{ fontWeight: '800', fontSize: '11px', textTransform: 'uppercase', borderBottom: '1px solid #cbd5e1', paddingBottom: '2px', marginBottom: '6px' }}>
                  Key Technical Projects
                </div>
                {resumeData.projects.map((proj, idx) => (
                  <div key={idx} style={{ marginBottom: '8px' }}>
                    <div style={{ fontWeight: '700' }}>
                      {proj.title} <span style={{ fontWeight: '400', color: '#64748b' }}>| {proj.tech_stack?.join(', ')}</span>
                    </div>
                    {proj.bullets?.length > 0 && (
                      <ul style={{ paddingLeft: '16px', marginTop: '3px' }}>
                        {proj.bullets.map((b, bIdx) => <li key={bIdx}>{b}</li>)}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Skills */}
            <div>
              <div style={{ fontWeight: '800', fontSize: '11px', textTransform: 'uppercase', borderBottom: '1px solid #cbd5e1', paddingBottom: '2px', marginBottom: '6px' }}>
                Technical Skills
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <div><strong>Languages:</strong> {resumeData.skills?.technical?.join(', ')}</div>
                <div><strong>Frameworks:</strong> {resumeData.skills?.frameworks?.join(', ')}</div>
                <div><strong>Tools & Databases:</strong> {resumeData.skills?.tools?.join(', ')}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
