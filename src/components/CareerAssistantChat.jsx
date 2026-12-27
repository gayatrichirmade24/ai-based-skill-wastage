import { useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";

const API_BASE = "http://127.0.0.1:8000";

const SUGGESTED_QUESTIONS = [
  "Why is my skill wastage score high?",
  "Which of my skills are underused?",
  "What skills am I missing?",
  "Which career role suits my profile?",
  "What should I learn next?",
  "How can I improve my resume?",
];

export default function CareerAssistantChat() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi, I am SkillNirva AI. Ask me about your skill wastage, missing skills, career direction, or resume improvements.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState(null);
  const inputRef = useRef(null);

  const canSend = useMemo(
    () => user?.uid && input.trim() && !loading,
    [input, loading, user?.uid],
  );

  const sendMessage = async (text = input) => {
    const message = text.trim();
    if (!message || loading) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    setInput("");
    setError("");
    setLoading(true);
    setMessages((items) => [...items, { role: "user", text: message }]);

    try {
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Firebase-Uid": user.uid,
        },
        body: JSON.stringify({
          message,
          conversation_id: conversationId,
        }),
        signal: controller.signal,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "The assistant could not respond.");
      }

      setConversationId(data.conversation_id);
      setMessages((items) => [
        ...items,
        { role: "assistant", text: data.reply || "I could not generate a response." },
      ]);
    } catch (err) {
      const message = err.name === "AbortError"
        ? "The AI Career Assistant took too long to respond. Please try again."
        : err.message || "Could not reach the AI Career Assistant.";
      setError(message);
      setMessages((items) => [
        ...items,
        {
          role: "assistant",
          text: message,
        },
      ]);
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  if (!user) return null;

  return (
    <>
      <style>{`
        .career-chat-fab {
          animation: career-chat-float 3.2s ease-in-out infinite;
        }
        .career-chat-fab::before {
          content: "";
          position: absolute;
          inset: -7px;
          border-radius: 999px;
          border: 1px solid rgba(45,212,191,.45);
          opacity: .75;
          animation: career-chat-ring 2.4s ease-out infinite;
        }
        .career-chat-fab::after {
          content: "AI Career Assistant";
          position: absolute;
          right: 70px;
          bottom: 9px;
          width: max-content;
          max-width: 190px;
          padding: 9px 12px;
          border: 1px solid #dbeafe;
          border-radius: 999px;
          background: #fff;
          color: #0f172a;
          box-shadow: 0 12px 28px rgba(15,23,42,.14);
          font-size: .78rem;
          font-weight: 800;
          opacity: 0;
          pointer-events: none;
          transform: translateX(8px);
          transition: opacity .18s ease, transform .18s ease;
        }
        .career-chat-fab:hover {
          transform: translateY(-4px) scale(1.04);
          box-shadow: 0 20px 42px rgba(37,99,235,.36) !important;
          animation-play-state: paused;
        }
        .career-chat-fab:hover::before { animation-play-state: paused; opacity: .45; }
        .career-chat-fab:hover::after { opacity: 1; transform: translateX(0); }
        .career-chat-fab:active { transform: translateY(-1px) scale(.96); }
        @keyframes career-chat-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes career-chat-ring {
          0% { transform: scale(.86); opacity: .7; }
          75%, 100% { transform: scale(1.28); opacity: 0; }
        }
        .career-chat-send:hover:not(:disabled) { background: #1d4ed8 !important; }
        .career-chat-chip:hover:not(:disabled) { border-color: #2563eb !important; color: #2563eb !important; background: #eff6ff !important; }
        @media(max-width:640px) {
          .career-chat-panel {
            right: 12px !important;
            left: 12px !important;
            bottom: 88px !important;
            width: auto !important;
            height: min(620px, calc(100vh - 110px)) !important;
          }
          .career-chat-fab { right: 14px !important; bottom: 14px !important; }
        }
      `}</style>

      {open && (
        <section
          className="career-chat-panel"
          aria-label="AI Career Assistant chat"
          style={{
            position: "fixed",
            right: 24,
            bottom: 92,
            width: 390,
            height: 590,
            zIndex: 500,
            background: "#fff",
            border: "1px solid #dbeafe",
            borderRadius: 18,
            boxShadow: "0 24px 70px rgba(15,23,42,.22)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            fontFamily: "'Plus Jakarta Sans', sans-serif",
          }}
        >
          <header style={{
            background: "linear-gradient(135deg,#071a55,#214eea 58%,#14b8a6)",
            color: "#fff",
            padding: "17px 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}>
            <div>
              <p style={{ margin: "0 0 3px", fontSize: ".72rem", opacity: .75, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase" }}>
                SkillNirva AI
              </p>
              <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                AI Career Assistant
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close AI Career Assistant"
              onClick={() => setOpen(false)}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,.25)",
                background: "rgba(255,255,255,.16)",
                color: "#fff",
                fontSize: "1.15rem",
                lineHeight: 1,
              }}
            >
              X
            </button>
          </header>

          <div style={{ padding: 14, borderBottom: "1px solid #eff6ff" }}>
            <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
              {SUGGESTED_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  className="career-chat-chip"
                  disabled={loading}
                  onClick={() => sendMessage(question)}
                  style={{
                    border: "1px solid #dbeafe",
                    background: "#f8faff",
                    color: "#475569",
                    borderRadius: 999,
                    padding: "6px 9px",
                    fontSize: ".69rem",
                    fontWeight: 700,
                    transition: "all .15s",
                  }}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>

          <div style={{
            flex: 1,
            overflowY: "auto",
            padding: 16,
            background: "#f6faff",
            display: "flex",
            flexDirection: "column",
            gap: 11,
          }}>
            {messages.map((message, index) => {
              const isUser = message.role === "user";
              return (
                <div
                  key={`${message.role}-${index}`}
                  style={{
                    alignSelf: isUser ? "flex-end" : "flex-start",
                    maxWidth: "86%",
                    borderRadius: isUser ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                    background: isUser ? "linear-gradient(135deg,#214eea,#14b8a6)" : "#fff",
                    color: isUser ? "#fff" : "#07111f",
                    border: isUser ? "none" : "1px solid #e2e8f0",
                    padding: "10px 12px",
                    boxShadow: isUser ? "0 6px 16px rgba(37,99,235,.18)" : "0 2px 8px rgba(15,23,42,.04)",
                    fontSize: ".82rem",
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {message.text}
                </div>
              );
            })}
            {loading && (
              <div style={{
                alignSelf: "flex-start",
                background: "#fff",
                border: "1px solid #e2e8f0",
                borderRadius: "16px 16px 16px 4px",
                padding: "10px 12px",
                color: "#334155",
                fontSize: ".82rem",
                fontWeight: 700,
              }}>
                Thinking...
              </div>
            )}
          </div>

          {error && (
            <div style={{
              margin: "10px 14px 0",
              border: "1px solid #fecdd3",
              background: "#fff1f2",
              color: "#be123c",
              borderRadius: 10,
              padding: "8px 10px",
              fontSize: ".76rem",
              fontWeight: 700,
            }}>
              {error}
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (canSend) sendMessage();
            }}
            style={{
              display: "flex",
              gap: 9,
              padding: 14,
              borderTop: "1px solid #e2e8f0",
              background: "#fff",
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about your skills, career or resume..."
              style={{
                flex: 1,
                minWidth: 0,
                border: "1px solid #dbeafe",
                borderRadius: 12,
                padding: "11px 12px",
                color: "#0f172a",
                fontSize: ".82rem",
                outline: "none",
              }}
            />
            <button
              type="submit"
              className="career-chat-send"
              disabled={!canSend}
              style={{
                border: "none",
                borderRadius: 12,
                background: canSend ? "linear-gradient(135deg,#214eea,#14b8a6)" : "#cbd5e1",
                color: "#fff",
                padding: "0 16px",
                fontWeight: 800,
              }}
            >
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="career-chat-fab"
        onClick={() => setOpen((value) => !value)}
        aria-label="Open AI Career Assistant"
        style={{
          position: "fixed",
          right: 24,
          bottom: 24,
          zIndex: 501,
          border: "none",
          borderRadius: 999,
          background: "linear-gradient(135deg,#214eea,#14b8a6)",
          color: "#fff",
          width: 58,
          height: 58,
          padding: 0,
          boxShadow: "0 14px 30px rgba(37,99,235,.28)",
          display: "grid",
          placeItems: "center",
          transition: "all .18s",
        }}
      >
        <svg
          aria-hidden="true"
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 8V4" />
          <path d="M8 4h8" />
          <rect x="5" y="8" width="14" height="11" rx="4" />
          <path d="M9 13h.01" />
          <path d="M15 13h.01" />
          <path d="M10 16h4" />
        </svg>
      </button>
    </>
  );
}
