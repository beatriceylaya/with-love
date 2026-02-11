import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Heart, Music, Send, Mail, X, Play, Pause } from 'lucide-react';
import { supabase } from './supabaseClient';

// Typography options with typewriter-style fonts
const FONT_OPTIONS = [
  { name: 'Classic Typewriter', value: '"Courier New", Courier, monospace', preview: 'TYPEWRITER' },
  { name: 'Elegant Script', value: '"Dancing Script", cursive', preview: 'Script' },
  { name: 'Vintage Serif', value: '"Playfair Display", serif', preview: 'Vintage' }
];

// Style/theme options
const STYLE_THEMES = [
  { 
    name: 'Classic Romance', 
    bg: '#FFFDD0', 
    text: '#C00000', 
    accent: '#FF3334',
    gradient: 'linear-gradient(135deg, #FFFDD0 0%, #FFF5E1 100%)'
  },
  { 
    name: 'Soft & Sweet', 
    bg: '#FFF5F7', 
    text: '#FF8896', 
    accent: '#FFDEE3',
    gradient: 'linear-gradient(135deg, #FFF5F7 0%, #FFDEE3 100%)'
  },
  { 
    name: 'Modern & Playful', 
    bg: '#F0F4FF', 
    text: '#FF1493', 
    accent: '#20B2AA',
    gradient: 'linear-gradient(135deg, #F0F4FF 0%, #E6F3FF 100%)'
  },
  { 
    name: 'Luxurious', 
    bg: '#FFF8F0', 
    text: '#8B0000', 
    accent: '#DAA520',
    gradient: 'linear-gradient(135deg, #FFF8F0 0%, #FFE4C4 100%)'
  },
  { 
    name: 'Cute & Minimal', 
    bg: '#FFFFFF', 
    text: '#FF69B4', 
    accent: '#B0E0E6',
    gradient: 'linear-gradient(135deg, #FFFFFF 0%, #F8F8FF 100%)'
  }
];

const getInitialIdFromUrl = () => {
  if (typeof window === "undefined") return null;
  const id = new URLSearchParams(window.location.search).get("id");
  return id && /^\d+$/.test(id) ? id : null;
};

const getSealMark = (name) => {
  const s = (name || '').trim();
  if (!s) return '♥';

  const parts = s.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] || '') : '';

  const mark = (first + last).toUpperCase();
  return mark || '♥';
};

export default function ValentinesLetterApp() {
  const initialId = useMemo(() => getInitialIdFromUrl(), []);
  const initialMode = initialId ? "view" : "create";

  const [mode, setMode] = useState(initialMode); // 'create' or 'view'
  const [letterId, setLetterId] = useState(initialId);
  
  // Letter data
  const [headline, setHeadline] = useState("Happy Valentine's Day");
  const [message, setMessage] = useState("For my favorite person...");
  const [font, setFont] = useState(FONT_OPTIONS[0].value);
  const [theme, setTheme] = useState(STYLE_THEMES[0]);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [senderName, setSenderName] = useState('');
  
  // View mode states
  const [isBootingView, setIsBootingView] = useState(!!initialId);
  const [isEnvelopeOpen, setIsEnvelopeOpen] = useState(false);
  const [showLetter, setShowLetter] = useState(false);
  const [typedHeadline, setTypedHeadline] = useState('');
  const [typedMessage, setTypedMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  
  // Modal states
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  
  // YouTube IFrame API player (for background music)
  const ytPlayerRef = useRef(null);
  const ytContainerIdRef = useRef(`yt-player-${Math.random().toString(36).slice(2)}`);

  const sealMark = useMemo(() => getSealMark(senderName), [senderName]);

  // Load letter from URL if viewing
  useEffect(() => {
    if (!initialId) return;

    const run = async () => {
      try {
        // NOTE: supabase must exist in your app (same as before).
        const { data, error } = await supabase
          .from("letters")
          .select("*")
          .eq("id", initialId)
          .single();

        if (error) throw error;

        setHeadline(data.headline);
        setMessage(data.message);
        setFont(data.font);
        setTheme(STYLE_THEMES.find((t) => t.name === data.theme) || STYLE_THEMES[0]);
        setYoutubeUrl(data.youtube_url || "");
        setSenderName(data.sender_name || "");
        setLetterId(initialId);
        setMode("view");
      } catch (e) {
        console.error("Failed to load letter:", e);
        alert("Failed to load letter. The link may be invalid or expired.");
        setMode("create");
      } finally {
        setIsBootingView(false);
      }
    };
    
    run();
  }, []);

  // Typewriter effect
  useEffect(() => {
    if (!isTyping || !showLetter) return;
    
    let headlineIndex = 0;
    let messageIndex = 0;
    
    const typeHeadline = setInterval(() => {
      if (headlineIndex < headline.length) {
        setTypedHeadline(headline.slice(0, headlineIndex + 1));
        headlineIndex++;
      } else {
        clearInterval(typeHeadline);
        
        // Start typing message after headline
        const typeMessage = setInterval(() => {
          if (messageIndex < message.length) {
            setTypedMessage(message.slice(0, messageIndex + 1));
            messageIndex++;
          } else {
            clearInterval(typeMessage);
            setIsTyping(false);
            
            // Start music after typing completes
            if (youtubeUrl && ytPlayerRef.current?.playVideo) {
              ytPlayerRef.current.playVideo();
              setMusicPlaying(true);
            }
          }
        }, 50);
      }
    }, 100);
    
    return () => {
      clearInterval(typeHeadline);
    };
  }, [isTyping, showLetter, headline, message, youtubeUrl]);

  const getYoutubeVideoId = (url) => {
    if (!url) return '';
    return url.match(
      /(?:youtu\.be\/|youtube\.com(?:\/embed\/|\/v\/|\/watch\?v=|\/watch\?.+&v=))([\w-]{11})/
    )?.[1] || '';
  };

  // Load YouTube IFrame API + create player (view mode only)
  useEffect(() => {
    if (mode !== 'view') return;
    if (!youtubeUrl) return;
    if (!showLetter) return; // don't initialize until the letter is visible

    const videoId = getYoutubeVideoId(youtubeUrl);
    if (!videoId) return;

    const ensureYouTubeIframeApi = () => {
      if (window.YT && window.YT.Player) return Promise.resolve();

      return new Promise((resolve) => {
        const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
        if (existing) {
          // If the script tag exists, poll until YT is ready.
          const poll = setInterval(() => {
            if (window.YT && window.YT.Player) {
              clearInterval(poll);
              resolve();
            }
          }, 50);
          return;
        }

        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);

        // The API calls this global when it's ready.
        const previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (typeof previous === 'function') previous();
          resolve();
        };
      });
    };

    let disposed = false;

    ensureYouTubeIframeApi().then(() => {
      if (disposed) return;

      const containerId = ytContainerIdRef.current;
      const el = document.getElementById(containerId);
      if (!el) return;

      // If we already have a player, just load the new video.
      if (ytPlayerRef.current?.loadVideoById) {
        ytPlayerRef.current.cueVideoById(videoId);
        return;
      }

      ytPlayerRef.current = new window.YT.Player(containerId, {
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1
        },
        events: {
          onReady: () => {
            ytPlayerRef.current.playVideo();
            setMusicPlaying(true);
          }
        }
      });
    });

    return () => {
      disposed = true;
      // If leaving view or unmounting, tear down the player.
      if (ytPlayerRef.current?.destroy) {
        ytPlayerRef.current.destroy();
      }
      ytPlayerRef.current = null;
      setMusicPlaying(false);
    };
  }, [mode, youtubeUrl, showLetter]);

  const saveLetter = async () => {
    const letterData = {
      headline: headline,
      message: message,
      font: font,
      theme: theme.name,
      youtube_url: youtubeUrl,
      sender_name: senderName
    };
    
    try {
      console.log('Saving letter to Supabase:', letterData);
      
      const { data, error } = await supabase
        .from('letters')
        .insert(letterData)
        .select('id')
        .single();
      
      if (error) {
        console.error('Supabase error:', error);
        alert('Failed to save letter. Please check your internet connection and try again.');
        return null;
      }
      
      console.log('Letter saved successfully:', data);
      const newId = data?.id;
      if (newId === null || newId === undefined) {
        alert('Saved, but could not retrieve the new letter ID. Please try again.');
        return null;
      }
      setLetterId(newId);
      return String(newId);
    } catch (error) {
      console.error('Failed to save letter:', error);
      alert('Failed to save letter. Please try again.');
      return null;
    }
  };

  const generateShareLink = async () => {
    const id = await saveLetter();
    if (id) {
      const url = `${window.location.origin}${window.location.pathname}?id=${id}`;
      setShareUrl(url);
      setShowShareModal(true);
    }
  };

  const copyToClipboard = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl)
        .then(() => {
          // Visual feedback - you could add a "Copied!" message here
          const button = document.getElementById('copy-button');
          if (button) {
            const originalText = button.textContent;
            button.textContent = 'Copied! ✓';
            setTimeout(() => {
              button.textContent = originalText;
            }, 2000);
          }
        })
        .catch(() => {
          promptCopyManually(shareUrl);
        });
    } else {
      promptCopyManually(shareUrl);
    }
  };

  const promptCopyManually = (url) => {
    const textArea = document.createElement('textarea');
    textArea.value = url;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    document.body.appendChild(textArea);
    textArea.select();
    
    try {
      document.execCommand('copy');
    } catch (err) {
      console.error('Copy failed:', err);
    }
    
    document.body.removeChild(textArea);
  };

  const openEnvelope = () => {
    setIsEnvelopeOpen(true);
    setTimeout(() => {
      setShowLetter(true);
      setIsTyping(true);
    }, 650);
  };

  const toggleMusic = () => {
    if (ytPlayerRef.current) {
      if (musicPlaying) {
        ytPlayerRef.current.pauseVideo?.();
      } else {
        ytPlayerRef.current.playVideo?.();
      }
      setMusicPlaying(!musicPlaying);
    }
  };

  if (isBootingView) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: STYLE_THEMES[0].gradient,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
        }}
      >
        <div
          style={{
            width: 420,
            maxWidth: "92vw",
            padding: "18px 20px",
            borderRadius: 16,
            background: "rgba(255,255,255,0.78)",
            boxShadow: "0 12px 40px rgba(0,0,0,0.12)",
            textAlign: "center",
            fontFamily: "system-ui, -apple-system, sans-serif",
          }}
        >
          Loading your letter… 💌
        </div>
      </div>
    );
  }

  // Create Mode - Letter Editor
  if (mode === 'create') {
    return (
      <div style={{
        minHeight: '100vh',
        background: theme.gradient,
        padding: '2rem',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        position: 'relative'
      }}>
        {/* Share Link Modal */}
        {showShareModal && (
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: '1rem',
              backdropFilter: 'blur(4px)',
              animation: 'fadeIn 0.3s ease-out'
            }}
            onClick={() => setShowShareModal(false)}
          >
            <div 
              style={{
                background: 'white',
                borderRadius: '20px',
                padding: '2.5rem',
                maxWidth: '500px',
                width: '100%',
                boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                position: 'relative',
                animation: 'slideUp 0.3s ease-out'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close button */}
              <button
                onClick={() => setShowShareModal(false)}
                style={{
                  position: 'absolute',
                  top: '1rem',
                  right: '1rem',
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  border: 'none',
                  background: '#f0f0f0',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.background = '#e0e0e0'}
                onMouseLeave={(e) => e.target.style.background = '#f0f0f0'}
              >
                <X size={18} color="#666" />
              </button>

              {/* Modal content */}
              <div style={{ textAlign: 'center' }}>
                <div style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  background: theme.gradient,
                  margin: '0 auto 1.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Heart size={40} color={theme.text} fill={theme.text} />
                </div>

                <h2 style={{
                  fontSize: '1.75rem',
                  fontWeight: 700,
                  color: theme.text,
                  marginBottom: '0.5rem'
                }}>
                  Your Letter is Ready! 💌
                </h2>

                <p style={{
                  fontSize: '1rem',
                  color: '#666',
                  marginBottom: '2rem',
                  lineHeight: 1.6
                }}>
                  Share this link with your valentine to reveal your heartfelt message
                </p>

                {/* URL Display */}
                <div style={{
                  background: '#f8f8f8',
                  borderRadius: '12px',
                  padding: '1rem',
                  marginBottom: '1.5rem',
                  border: `2px solid ${theme.accent}`,
                  wordBreak: 'break-all',
                  fontSize: '0.875rem',
                  fontFamily: 'monospace',
                  color: '#333'
                }}>
                  {shareUrl}
                </div>

                {/* Action buttons */}
                <div style={{
                  display: 'flex',
                  gap: '1rem',
                  flexDirection: 'column'
                }}>
                  <button
                    id="copy-button"
                    onClick={copyToClipboard}
                    style={{
                      width: '100%',
                      padding: '1rem',
                      background: `linear-gradient(135deg, ${theme.text} 0%, ${theme.accent} 100%)`,
                      color: 'white',
                      border: 'none',
                      borderRadius: '12px',
                      fontSize: '1rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'transform 0.2s, box-shadow 0.2s',
                      boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.transform = 'translateY(-2px)';
                      e.target.style.boxShadow = '0 6px 20px rgba(0,0,0,0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.transform = 'translateY(0)';
                      e.target.style.boxShadow = '0 4px 15px rgba(0,0,0,0.2)';
                    }}
                  >
                    <Mail size={20} />
                    Copy Link
                  </button>

                  <button
                    onClick={() => setShowShareModal(false)}
                    style={{
                      width: '100%',
                      padding: '1rem',
                      background: 'transparent',
                      color: '#666',
                      border: '2px solid #e0e0e0',
                      borderRadius: '12px',
                      fontSize: '1rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      e.target.style.borderColor = theme.text;
                      e.target.style.color = theme.text;
                    }}
                    onMouseLeave={(e) => {
                      e.target.style.borderColor = '#e0e0e0';
                      e.target.style.color = '#666';
                    }}
                  >
                    Close
                  </button>
                </div>
              </div>

              <style>
                {`
                  @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                  }
                  
                  @keyframes slideUp {
                    from { transform: translateY(30px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                  }
                `}
              </style>
            </div>
          </div>
        )}

        <div style={{
          maxWidth: '1400px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: '1fr 400px',
          gap: '2rem',
          alignItems: 'start'
        }}>
          {/* Preview Pane */}
          <div style={{
            background: 'white',
            borderRadius: '20px',
            padding: '3rem',
            boxShadow: '0 20px 60px rgba(0,0,0,0.1)',
            minHeight: '600px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            position: 'relative',
            overflow: 'hidden'
          }}>
            {/* Paper texture overlay */}
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: `
                repeating-linear-gradient(
                  0deg,
                  transparent,
                  transparent 2px,
                  rgba(0,0,0,0.01) 2px,
                  rgba(0,0,0,0.01) 4px
                )
              `,
              pointerEvents: 'none'
            }} />
            
            {/* Letter Content Preview */}
            <div style={{
              width: '100%',
              maxWidth: '600px',
              textAlign: 'center',
              position: 'relative',
              zIndex: 1
            }}>
              <div style={{
                marginBottom: '2rem',
                opacity: 0.3
              }}>
                <Heart size={40} color={theme.text} fill={theme.text} />
              </div>
              
              <h1 style={{
                fontFamily: font,
                fontSize: '3rem',
                color: theme.text,
                marginBottom: '2rem',
                lineHeight: 1.2,
                fontWeight: font.includes('Script') ? 400 : 700
              }}>
                {headline || "Your Headline Here"}
              </h1>
              
              <p style={{
                fontFamily: font,
                fontSize: '1.5rem',
                color: theme.text,
                lineHeight: 1.8,
                whiteSpace: 'pre-wrap',
                opacity: 0.9
              }}>
                {message || "Your message will appear here..."}
              </p>
              
              {senderName && (
                <p style={{
                  fontFamily: font,
                  fontSize: '1.2rem',
                  color: theme.accent,
                  marginTop: '3rem',
                  fontStyle: 'italic'
                }}>
                  - {senderName}
                </p>
              )}
            </div>
          </div>

          {/* Customizer Pane */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.95)',
            borderRadius: '20px',
            padding: '2rem',
            boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
            position: 'sticky',
            top: '2rem'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '2rem'
            }}>
              <Heart size={24} color="#FF1493" fill="#FF1493" />
              <h2 style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: '#1a1a1a',
                margin: 0
              }}>Customize Your Letter</h2>
            </div>

            {/* Headline Input */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.5rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>Headline</label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Happy Valentine's Day"
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '1rem',
                  border: '2px solid #e0e0e0',
                  borderRadius: '10px',
                  outline: 'none',
                  transition: 'border 0.2s',
                  fontFamily: 'inherit'
                }}
                onFocus={(e) => e.target.style.borderColor = theme.text}
                onBlur={(e) => e.target.style.borderColor = '#e0e0e0'}
              />
            </div>

            {/* Message Input */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.5rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your heartfelt message..."
                rows={6}
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '1rem',
                  border: '2px solid #e0e0e0',
                  borderRadius: '10px',
                  outline: 'none',
                  transition: 'border 0.2s',
                  fontFamily: 'inherit',
                  resize: 'vertical'
                }}
                onFocus={(e) => e.target.style.borderColor = theme.text}
                onBlur={(e) => e.target.style.borderColor = '#e0e0e0'}
              />
            </div>

            {/* Sender Name */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.5rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>Your Name (optional)</label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Anonymous"
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '1rem',
                  border: '2px solid #e0e0e0',
                  borderRadius: '10px',
                  outline: 'none',
                  transition: 'border 0.2s',
                  fontFamily: 'inherit'
                }}
                onFocus={(e) => e.target.style.borderColor = theme.text}
                onBlur={(e) => e.target.style.borderColor = '#e0e0e0'}
              />
            </div>

            {/* Font Selection */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.5rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>Typography</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setFont(f.value)}
                    style={{
                      padding: '0.75rem',
                      border: font === f.value ? `2px solid ${theme.text}` : '2px solid #e0e0e0',
                      borderRadius: '10px',
                      background: font === f.value ? theme.bg : 'white',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      textAlign: 'left',
                      fontFamily: f.value,
                      fontSize: '1rem'
                    }}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Theme Selection */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                display: 'block',
                fontSize: '0.875rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.5rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>Color Theme</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {STYLE_THEMES.map((t) => (
                  <button
                    key={t.name}
                    onClick={() => setTheme(t)}
                    style={{
                      padding: '0.75rem',
                      border: theme.name === t.name ? `2px solid ${t.text}` : '2px solid #e0e0e0',
                      borderRadius: '10px',
                      background: t.bg,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      textAlign: 'left',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <span style={{ color: t.text, fontWeight: 600 }}>{t.name}</span>
                    <div style={{ display: 'flex', gap: '0.25rem' }}>
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: t.text,
                        border: '2px solid white'
                      }} />
                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: t.accent,
                        border: '2px solid white'
                      }} />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* YouTube Music URL */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{
                fontSize: '0.875rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.5rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <Music size={16} />
                Background Music (YouTube URL)
              </label>
              <input
                type="text"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  fontSize: '0.875rem',
                  border: '2px solid #e0e0e0',
                  borderRadius: '10px',
                  outline: 'none',
                  transition: 'border 0.2s',
                  fontFamily: 'inherit'
                }}
                onFocus={(e) => e.target.style.borderColor = theme.text}
                onBlur={(e) => e.target.style.borderColor = '#e0e0e0'}
              />
            </div>

            {/* Generate Link Button */}
            <button
              onClick={generateShareLink}
              style={{
                width: '100%',
                padding: '1rem',
                background: `linear-gradient(135deg, ${theme.text} 0%, ${theme.accent} 100%)`,
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                fontSize: '1rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'transform 0.2s, box-shadow 0.2s',
                boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem'
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = '0 6px 20px rgba(0,0,0,0.3)';
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = '0 4px 15px rgba(0,0,0,0.2)';
              }}
            >
              <Send size={20} />
              Generate Share Link
            </button>

            <p style={{
              fontSize: '0.75rem',
              color: '#999',
              textAlign: 'center',
              marginTop: '1rem',
              lineHeight: 1.5
            }}>
              Click to copy a unique link to share with your valentine 💌
            </p>
          </div>
        </div>

        {/* Credits */}
        <div style={{
          marginTop: '2rem',
          textAlign: 'center',
          fontSize: '0.75rem',
          color: '#666'
        }}>
          made with love by{' '}
          <a
            href="https://instagram.com/beatriceylaya"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: '#FF1493',
              textDecoration: 'none',
              fontWeight: 600
            }}
          >
            beezus
          </a>
        </div>
      </div>
    );
  }

  // View Mode - Envelope and Letter Display
  return (
    <div
      style={{
        minHeight: "100vh",
        background: theme.gradient,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Floating hearts */}
      {[...Array(15)].map((_, i) => (
        <Heart
          key={i}
          size={Math.random() * 30 + 20}
          style={{
            position: "absolute",
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            opacity: 0.1,
            color: theme.text,
            fill: theme.text,
            animation: `float ${Math.random() * 10 + 10}s ease-in-out infinite`,
            animationDelay: `${Math.random() * 5}s`,
          }}
        />
      ))}

      <style>
        {`
          @keyframes float {
            0%, 100% { transform: translateY(0) rotate(0deg); }
            50% { transform: translateY(-20px) rotate(5deg); }
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
          }
          @keyframes slideUp {
            from { transform: translateY(100%); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }
          @keyframes blink {
            0%, 50% { opacity: 1; }
            51%, 100% { opacity: 0; }
          }

          /* Envelope premium styling */
          .env {
            position: relative;
            width: 460px;
            height: 320px;
            border-radius: 18px;
            background:
              radial-gradient(1200px 400px at 50% 0%, rgba(0,0,0,0.06), transparent 50%),
              linear-gradient(135deg, #f7f1e6 0%, #efe6d6 100%);
            box-shadow: 0 22px 70px rgba(0,0,0,0.18);
            overflow: hidden;
            border: 1px solid rgba(0,0,0,0.06);
          }
          .paperNoise {
            position:absolute; inset:0;
            background:
              repeating-linear-gradient(0deg, rgba(0,0,0,0.018), rgba(0,0,0,0.018) 1px, transparent 1px, transparent 4px);
            opacity: .55;
            pointer-events:none;
            mix-blend-mode: multiply;
          }
          .flapLines:before, .flapLines:after {
            content:'';
            position:absolute;
            top: 34px;
            width: 140%;
            height: 2px;
            background: rgba(0,0,0,0.06);
            left: -20%;
            transform-origin: center;
          }
          .flapLines:before { transform: rotate(33deg); }
          .flapLines:after  { transform: rotate(-33deg); }

          .envInner {
            position:absolute; inset:0;
            display:flex;
            align-items:center;
            justify-content:center;
            flex-direction:column;
            padding: 34px;
            gap: 12px;
          }
          .envTitle {
            font-family: "Dancing Script", cursive;
            font-size: 28px;
            color: rgba(120, 70, 30, 0.92);
            letter-spacing: .2px;
            margin: 0;
            text-shadow: 0 1px 0 rgba(255,255,255,0.55);
            text-align: center;
          }
          .envHint {
            font-family: system-ui, -apple-system, sans-serif;
            font-size: 12px;
            color: rgba(0,0,0,0.45);
            margin: 0;
          }

          .seal {
            width: 92px;
            height: 92px;
            border-radius: 50%;
            position: relative;
            margin-top: 6px;
            background:
              radial-gradient(26px 26px at 30% 28%, rgba(255,255,255,0.30), transparent 55%),
              radial-gradient(80px 80px at 50% 55%, rgba(0,0,0,0.20), transparent 60%),
              linear-gradient(135deg, #7a0014 0%, #c6152f 55%, #8d0018 100%);
            box-shadow:
              0 14px 28px rgba(0,0,0,0.22),
              inset 0 3px 10px rgba(255,255,255,0.22);
            transform: translateZ(0);
            transition: transform .25s ease;
          }
          .seal:hover { transform: scale(1.04); }

          .seal:before {
            content:'';
            position:absolute; inset: -6px;
            border-radius: 50%;
            background:
              radial-gradient(circle at 20% 30%, rgba(255,255,255,0.12), transparent 40%),
              radial-gradient(circle at 70% 70%, rgba(0,0,0,0.18), transparent 45%);
            filter: blur(1px);
            opacity: .55;
          }

          .sealStamp {
            position:absolute; inset: 18px;
            border-radius: 50%;
            background:
              radial-gradient(circle at 30% 30%, rgba(255,255,255,0.20), transparent 55%),
              linear-gradient(180deg, rgba(0,0,0,0.10), rgba(255,255,255,0.06));
            border: 1px solid rgba(255,255,255,0.22);
            box-shadow: inset 0 2px 8px rgba(0,0,0,0.20);
            display:flex;
            align-items:center;
            justify-content:center;
          }

          .sealMark {
            font-family: "Playfair Display", serif;
            font-size: 30px;
            font-weight: 700;
            color: rgba(255,255,255,0.85);
            text-shadow:
              0 1px 0 rgba(0,0,0,0.25),
              0 -1px 0 rgba(255,255,255,0.18);
            letter-spacing: 1px;
            transform: translateY(-1px);
            user-select: none;
          }

          @import url('https://fonts.googleapis.com/css2?family=Dancing+Script:wght@400;700&family=Playfair+Display:wght@400;700&display=swap');
        `}
      </style>

      {/* YouTube "audio" player container (hidden). The IFrame API attaches here. */}
      {youtubeUrl && (
        <div
          id={ytContainerIdRef.current}
          style={{
            position: "absolute",
            top: "-9999px",
            left: "-9999px",
            width: "1px",
            height: "1px",
            overflow: "hidden",
          }}
        />
      )}

      {/* Music Button */}
      {youtubeUrl && showLetter && (
        <button
          onClick={toggleMusic}
          style={{
            position: "fixed",
            bottom: "2rem",
            right: "2rem",
            width: "60px",
            height: "60px",
            borderRadius: "50%",
            background: theme.text,
            border: "none",
            color: "white",
            cursor: "pointer",
            boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "transform 0.2s",
            zIndex: 1000,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.1)")}
          onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
        >
          {musicPlaying ? <Pause size={24} /> : <Play size={24} />}
        </button>
      )}

      {!isEnvelopeOpen ? (
        // Envelope view
        <div
          onClick={openEnvelope}
          style={{
            cursor: "pointer",
            animation: "fadeIn 1s ease-out",
            zIndex: 10,
          }}
        >
          <div className="env">
            <div className="paperNoise" />
            <div className="flapLines" />
            <div className="envInner">
              <p className="envTitle">With love, </p>

              <div className="seal">
                <div className="sealStamp">
                  <div className="sealMark">{sealMark}</div>
                </div>
              </div>

              <p className="envHint">Click the seal to open</p>
            </div>
          </div>
        </div>
      ) : (
        // Letter view
        showLetter && (
          <div
            style={{
              background: "white",
              borderRadius: "20px",
              padding: "4rem 3rem",
              maxWidth: "700px",
              width: "100%",
              boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
              animation: "slideUp 1s ease-out",
              position: "relative",
              zIndex: 10,
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                borderRadius: "20px",
                background: `
                  repeating-linear-gradient(
                    0deg,
                    transparent,
                    transparent 2px,
                    rgba(0,0,0,0.01) 2px,
                    rgba(0,0,0,0.01) 4px
                  )
                `,
                pointerEvents: "none",
              }}
            />

            <div style={{ position: "relative", zIndex: 1 }}>
              <div style={{ textAlign: "center", marginBottom: "2rem", opacity: 0.4 }}>
                <Heart size={40} color={theme.text} fill={theme.text} />
              </div>

              <h1
                style={{
                  fontFamily: font,
                  fontSize: "3rem",
                  color: theme.text,
                  textAlign: "center",
                  marginBottom: "2rem",
                  lineHeight: 1.2,
                  fontWeight: font.includes("Script") ? 400 : 700,
                  minHeight: "3.6rem",
                }}
              >
                {typedHeadline}
                {isTyping && typedHeadline.length < headline.length && (
                  <span style={{ animation: "blink 1s step-end infinite", marginLeft: "2px" }}>|</span>
                )}
              </h1>

              <p
                style={{
                  fontFamily: font,
                  fontSize: "1.5rem",
                  color: theme.text,
                  textAlign: "center",
                  lineHeight: 1.8,
                  whiteSpace: "pre-wrap",
                  opacity: 0.9,
                  minHeight: "8rem",
                }}
              >
                {typedMessage}
                {isTyping &&
                  typedMessage.length < message.length &&
                  typedHeadline.length === headline.length && (
                    <span style={{ animation: "blink 1s step-end infinite", marginLeft: "2px" }}>|</span>
                  )}
              </p>

              {senderName && !isTyping && (
                <p
                  style={{
                    fontFamily: font,
                    fontSize: "1.2rem",
                    color: theme.accent,
                    textAlign: "center",
                    marginTop: "3rem",
                    fontStyle: "italic",
                    animation: "fadeIn 1s ease-out",
                  }}
                >
                  - {senderName}
                </p>
              )}
            </div>
          </div>
        )
      )}

      {/* Credits (only once the letter is visible) */}
      {showLetter && (
        <div
          style={{
            position: "fixed",
            bottom: "1.5rem",
            left: "50%",
            transform: "translateX(-50%)",
            textAlign: "center",
            fontSize: "0.75rem",
            color: "#666",
            width: "100%",
            pointerEvents: "none",
          }}
        >
          made with love by{' '}
          <a
            href="https://instagram.com/beatriceylaya"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: '#FF1493',
              textDecoration: 'none',
              fontWeight: 600,
              pointerEvents: "auto",
            }}
          >
            beezus
          </a>
        </div>
      )}
    </div>
  );
}