import React, { useState, useEffect } from 'react';
import { request } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  MessageSquare,
  Heart,
  Share2,
  Send,
  HelpCircle,
  Megaphone,
  BookOpen,
  Sparkles,
  ChevronDown
} from 'lucide-react';

export default function FeedPage() {
  const { user, addToast } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);

  // Composer state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [postType, setPostType] = useState('general');
  const [posting, setPosting] = useState(false);

  // Active comment box
  const [activeCommentPostId, setActiveCommentPostId] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [commentsMap, setCommentsMap] = useState({});

  const loadFeed = async (cursor = null) => {
    if (cursor) setLoadingMore(true);
    else setLoading(true);

    try {
      const url = cursor ? `/posts?cursor=${encodeURIComponent(cursor)}&limit=10` : `/posts?limit=10`;
      const data = await request(url);
      const newPosts = data.posts || (Array.isArray(data) ? data : []);

      if (cursor) {
        setPosts(prev => [...prev, ...newPosts]);
      } else {
        setPosts(newPosts);
      }

      setHasMore(Boolean(data.has_more));
      setNextCursor(data.next_cursor || null);
    } catch (e) {
      console.warn('Could not load feed:', e);
      addToast(e.message, 'error');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, []);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      addToast('Please provide both title and content.', 'error');
      return;
    }
    setPosting(true);
    try {
      const created = await request('/posts', {
        method: 'POST',
        body: JSON.stringify({ title, content, type: postType })
      });
      setPosts(prev => [created, ...prev]);
      setTitle('');
      setContent('');
      setPostType('general');
      addToast('Post published to campus feed!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId) => {
    try {
      const res = await request(`/posts/${postId}/like`, { method: 'POST' });
      setPosts(prev => prev.map(p => {
        if (p.id === postId) {
          return {
            ...p,
            likes_count: res.liked ? (p.likes_count || 0) + 1 : Math.max(0, (p.likes_count || 1) - 1),
            user_liked: res.liked
          };
        }
        return p;
      }));
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  const loadComments = async (postId) => {
    if (activeCommentPostId === postId) {
      setActiveCommentPostId(null);
      return;
    }
    setActiveCommentPostId(postId);
    try {
      const data = await request(`/posts/${postId}/comments`);
      setCommentsMap(prev => ({ ...prev, [postId]: data || [] }));
    } catch (e) {
      console.warn('Could not load comments:', e);
    }
  };

  const handleAddComment = async (postId) => {
    if (!commentText.trim()) return;
    try {
      const newComment = await request(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: commentText.trim() })
      });
      setCommentsMap(prev => ({
        ...prev,
        [postId]: [...(prev[postId] || []), newComment]
      }));
      setCommentText('');
      addToast('Comment added!', 'success');
    } catch (e) {
      addToast(e.message, 'error');
    }
  };

  return (
    <div style={{ maxWidth: '780px', margin: '0 auto' }}>
      {/* Post Composer */}
      <div className="card" style={{ padding: '18px 20px', marginBottom: '20px' }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: '700', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={16} color="var(--primary)" /> Share with Campus Community
        </h3>

        <form onSubmit={handleCreatePost} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <input
            type="text"
            className="input"
            placeholder="Post Title / Headline (e.g. Cleared Google SDE Interview Round 1, Here are notes)"
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
          />

          <textarea
            className="textarea"
            rows="3"
            placeholder="What's on your mind? Share an interview tip, referral alert, campus question, or project update..."
            value={content}
            onChange={e => setContent(e.target.value)}
            required
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '6px' }}>
            {/* Category selection */}
            <div style={{ display: 'flex', gap: '6px' }}>
              {[
                { id: 'general', label: 'General' },
                { id: 'ask', label: 'Ask' },
                { id: 'experience', label: 'Interview' },
                { id: 'resource', label: 'Resource' }
              ].map(cat => (
                <button
                  type="button"
                  key={cat.id}
                  className={`chip ${postType === cat.id ? 'active' : ''}`}
                  onClick={() => setPostType(cat.id)}
                  style={{ fontSize: '0.75rem', padding: '2px 10px' }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <button type="submit" className="btn btn-primary btn-sm" disabled={posting} style={{ gap: '6px' }}>
              <Send size={13} /> {posting ? 'Posting...' : 'Publish Post'}
            </button>
          </div>
        </form>
      </div>

      {/* Feed List */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
          Loading feed...
        </div>
      ) : posts.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
          No posts in the feed yet. Be the first to share an update!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {posts.map(post => (
            <div key={post.id} className="card" style={{ padding: '18px 20px' }}>
              {/* Post Author Info */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '0.85rem' }}>
                  {post.author_avatar ? (
                    <img src={post.author_avatar} alt={post.author_name} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    post.author_name?.charAt(0) || 'U'
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontWeight: '700', fontSize: '0.9rem' }}>{post.author_name}</span>
                    <span className="badge" style={{ background: 'var(--primary-subtle)', color: 'var(--primary)', fontSize: '0.68rem' }}>
                      {post.author_role || 'Student'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {post.created_at ? new Date(post.created_at).toLocaleDateString() : 'Recent'} · {post.type}
                  </div>
                </div>
              </div>

              {/* Title & Content */}
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', marginBottom: '8px', color: 'var(--text)' }}>
                {post.title}
              </h3>
              <p style={{ fontSize: '0.88rem', lineHeight: '1.6', color: 'var(--text)', whiteSpace: 'pre-line', marginBottom: '14px' }}>
                {post.content}
              </p>

              {/* Action buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', borderTop: '1px solid var(--border)', paddingTop: '10px' }}>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleLike(post.id)}
                  style={{ gap: '6px', color: post.user_liked ? '#ef4444' : 'var(--text-muted)' }}
                >
                  <Heart size={15} fill={post.user_liked ? '#ef4444' : 'none'} />
                  <span>{post.likes_count || 0}</span>
                </button>

                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => loadComments(post.id)}
                  style={{ gap: '6px' }}
                >
                  <MessageSquare size={15} />
                  <span>Comments</span>
                </button>
              </div>

              {/* Comments Accordion */}
              {activeCommentPostId === post.id && (
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px dashed var(--border)' }}>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="Write a comment..."
                      value={commentText}
                      onChange={e => setCommentText(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleAddComment(post.id)}
                      style={{ fontSize: '0.82rem', padding: '6px 10px' }}
                    />
                    <button className="btn btn-primary btn-sm" onClick={() => handleAddComment(post.id)}>
                      Send
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(commentsMap[post.id] || []).length === 0 ? (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', padding: '8px 0' }}>
                        No comments yet. Start the conversation!
                      </div>
                    ) : (
                      commentsMap[post.id].map(c => (
                        <div key={c.id} style={{ background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', padding: '8px 12px', fontSize: '0.82rem' }}>
                          <strong style={{ color: 'var(--text)' }}>{c.author_name}: </strong>
                          <span style={{ color: 'var(--text)' }}>{c.content}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Load More Button */}
          {hasMore && (
            <div style={{ textAlign: 'center', marginTop: '12px' }}>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => loadFeed(nextCursor)}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading older posts...' : 'Load More Posts'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
