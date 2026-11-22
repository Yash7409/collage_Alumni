import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Handshake, UserCheck, Send, CheckCircle2, X } from 'lucide-react';

export default function MentorshipPage() {
  const { user, addToast } = useAuth();
  const [mentors, setMentors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [selectedMentor, setSelectedMentor] = useState(null);
  const [goal, setGoal] = useState('');
  const [requesting, setRequesting] = useState(false);

  const loadMentorship = async () => {
    setLoading(true);
    try {
      const [mentorList, myReqs] = await Promise.all([
        request('/mentorships/mentors'),
        request('/mentorships/my-requests')
      ]);
      setMentors(Array.isArray(mentorList) ? mentorList : []);
      setRequests(Array.isArray(myReqs) ? myReqs : []);
    } catch (e) {
      console.warn('Mentorship load notice:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMentorship();
  }, []);

  const handleSendRequest = async (e) => {
    e.preventDefault();
    if (!goal.trim() || !selectedMentor) return;
    setRequesting(true);
    try {
      await request('/mentorships/request', {
        method: 'POST',
        body: JSON.stringify({ mentor_id: selectedMentor.id, goal })
      });
      addToast(`Mentorship request sent to ${selectedMentor.name}!`, 'success');
      setSelectedMentor(null);
      setGoal('');
      loadMentorship();
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: '800', letterSpacing: '-0.02em' }}>Alumni Mentorship Program</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
          Connect 1:1 with industry mentors for mock interviews, career guidance, and resume insights.
        </p>
      </div>

      {/* Active Requests */}
      {requests.length > 0 && (
        <div style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '12px' }}>Your Mentorship Requests</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
            {requests.map(req => (
              <div key={req.id} className="card" style={{ padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <strong>Mentor: {req.mentor_name}</strong>
                  <span className="badge" style={{ background: req.status === 'accepted' ? 'var(--success-subtle)' : 'var(--warning-subtle)', color: req.status === 'accepted' ? 'var(--success)' : 'var(--warning)' }}>
                    {req.status}
                  </span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Goal: {req.goal}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mentors Grid */}
      <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '14px' }}>Available Verified Mentors</h3>
      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Loading mentors...</div>
      ) : mentors.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
          No mentors available right now. Check back soon!
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
          {mentors.map(m => (
            <div key={m.id} className="card card-hover" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                  <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800' }}>
                    {m.name?.charAt(0) || 'M'}
                  </div>
                  <div>
                    <h4 style={{ fontWeight: '700', fontSize: '0.95rem' }}>{m.name}</h4>
                    <div style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: '600' }}>
                      {m.current_role ? `${m.current_role} at ${m.current_company}` : 'Alumni Mentor'}
                    </div>
                  </div>
                </div>

                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.45', marginBottom: '12px' }}>
                  {m.bio || 'Open to guiding juniors on interview preparation and career trajectories.'}
                </p>

                {m.mentorship_areas?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '14px' }}>
                    {(Array.isArray(m.mentorship_areas) ? m.mentorship_areas : []).map(area => (
                      <span key={area} className="badge" style={{ background: 'var(--bg-subtle)' }}>{area}</span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => setSelectedMentor(m)}
                >
                  Request Guidance
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Request Modal */}
      {selectedMentor && (
        <div className="modal-backdrop" onClick={() => setSelectedMentor(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '800' }}>Request Mentorship with {selectedMentor.name}</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelectedMentor(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendRequest} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: '700', marginBottom: '6px' }}>
                  What is your primary mentorship goal?
                </label>
                <textarea
                  className="textarea"
                  rows="3"
                  placeholder="e.g. Seeking guidance for SDE summer internship interviews, reviewing resume projects, or system design basics..."
                  value={goal}
                  onChange={e => setGoal(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedMentor(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={requesting}>
                  {requesting ? 'Sending...' : 'Send Mentorship Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
