import React, { useState, useEffect, useRef } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { MessageSquare, Send, Circle } from 'lucide-react';

export default function MessagesPage() {
  const { user, addToast } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activePartner, setActivePartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef(null);

  const loadConversations = async () => {
    try {
      const data = await request('/messages/conversations');
      setConversations(Array.isArray(data) ? data : []);
      if (!activePartner && data?.length > 0) {
        setActivePartner(data[0]);
      }
    } catch (e) {
      console.warn('Could not load conversations:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (partnerId) => {
    if (!partnerId) return;
    try {
      const msgs = await request(`/messages/${partnerId}`);
      setMessages(Array.isArray(msgs) ? msgs : []);
    } catch (e) {
      console.warn('Could not load messages:', e);
    }
  };

  useEffect(() => {
    loadConversations();
    const interval = setInterval(loadConversations, 12000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (activePartner) {
      loadMessages(activePartner.user_id || activePartner.id);
      const interval = setInterval(() => loadMessages(activePartner.user_id || activePartner.id), 5000);
      return () => clearInterval(interval);
    }
  }, [activePartner]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !activePartner) return;
    const partnerId = activePartner.user_id || activePartner.id;
    try {
      const sent = await request('/messages', {
        method: 'POST',
        body: JSON.stringify({ receiver_id: partnerId, content: text.trim() })
      });
      setMessages(prev => [...prev, sent]);
      setText('');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', height: 'calc(100vh - 120px)', display: 'grid', gridTemplateColumns: '280px 1fr', gap: '16px' }}>
      {/* Left Column: Conversations */}
      <div className="card" style={{ padding: '0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', fontWeight: '700', fontSize: '0.95rem' }}>
          Conversations
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {conversations.length === 0 ? (
            <div style={{ padding: '30px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              No messages yet. Connect with alumni or students in the Directory to start chatting!
            </div>
          ) : (
            conversations.map(c => {
              const partnerId = c.user_id || c.id;
              const isActive = (activePartner?.user_id || activePartner?.id) === partnerId;

              return (
                <div
                  key={partnerId}
                  onClick={() => setActivePartner(c)}
                  style={{
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--border)',
                    background: isActive ? 'var(--primary-subtle)' : 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                  }}
                >
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.82rem' }}>
                    {c.user_name?.charAt(0) || 'U'}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: '700', fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.user_name}</span>
                      {c.unread_count > 0 && (
                        <span className="badge" style={{ background: '#ef4444', color: '#fff', fontSize: '0.65rem' }}>
                          {c.unread_count}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.last_message || 'Active contact'}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Column: Chat Window */}
      <div className="card" style={{ padding: '0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {activePartner ? (
          <>
            {/* Chat Header */}
            <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.82rem' }}>
                {activePartner.user_name?.charAt(0) || 'U'}
              </div>
              <div>
                <div style={{ fontWeight: '700', fontSize: '0.88rem' }}>{activePartner.user_name}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{activePartner.user_role || 'Connected'}</div>
              </div>
            </div>

            {/* Messages Body */}
            <div style={{ flex: 1, padding: '18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {messages.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Say hello! This is the start of your message thread.
                </div>
              ) : (
                messages.map(m => {
                  const isMine = m.sender_id === user?.id;

                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: isMine ? 'flex-end' : 'flex-start',
                        maxWidth: '70%',
                        background: isMine ? 'var(--primary)' : 'var(--bg-subtle)',
                        color: isMine ? '#ffffff' : 'var(--text)',
                        borderRadius: '12px',
                        padding: '9px 14px',
                        fontSize: '0.86rem',
                        lineHeight: '1.45'
                      }}
                    >
                      <div>{m.content}</div>
                      <div style={{ fontSize: '0.65rem', opacity: 0.7, textAlign: 'right', marginTop: '3px' }}>
                        {m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Composer */}
            <form onSubmit={handleSend} style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="input"
                placeholder="Type your message..."
                value={text}
                onChange={e => setText(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm" style={{ padding: '0 16px' }}>
                <Send size={15} />
              </button>
            </form>
          </>
        ) : (
          <div style={{ textAlign: 'center', margin: 'auto', color: 'var(--text-muted)' }}>
            <MessageSquare size={36} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
            <p>Select a conversation to start chatting</p>
          </div>
        )}
      </div>
    </div>
  );
}
