import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { readUserJson, takeUserJson } from "../utils/userStorage";
import "./MockInterview.css";

const API_BASE = "http://127.0.0.1:8000";
const ROLES = ["Frontend Developer", "Backend Developer", "Data Scientist", "ML Engineer", "Data Analyst", "DevOps Engineer", "Cloud Engineer", "NLP Engineer"];
const LEVELS = ["Entry level", "Intermediate", "Experienced"];
const INTERVIEW_TYPES = ["Technical", "HR", "Behavioral", "Resume-based", "Mixed"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const COMPANIES = ["", "Deloitte", "Oracle", "Deutsche Bank", "Visa", "Barclays", "HSBC", "SAP", "Colgate", "Other"];
const SCORE_KEYS = ["technical", "communication", "relevance", "confidence", "clarity", "problem_solving"];

function profileSkills(uid) {
  return (readUserJson(uid, "userProfile", {}).skills || "").split(",").map((s) => s.trim()).filter(Boolean);
}
function formatTime(seconds) { return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`; }
function label(key) { return key.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()); }
function tone(value) { return value >= 80 ? "strong" : value >= 60 ? "steady" : "focus"; }
function scoreInfo(key) {
  const items = {
    technical: "Checks correctness, role knowledge, and use of technical terms.",
    communication: "Checks structure, professional tone, and how clearly you explain.",
    relevance: "Checks whether your answer directly matches the question.",
    confidence: "A delivery proxy based on completeness and decisiveness of the answer.",
    clarity: "Checks readability, flow, and lack of vague wording.",
    problem_solving: "Checks reasoning steps, examples, and solution approach.",
  };
  return items[key] || "Score is based on the quality signals found in your answer.";
}

function Icon({ name, size = 19 }) {
  const p = {
    mic: <><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"/></>,
    micOff: <><path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9V5a3 3 0 0 0-5.9-1M5 10v2a7 7 0 0 0 11.7 5.2M12 19v3M8 22h8M3 3l18 18"/></>,
    camera: <><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/></>,
    cameraOff: <><path d="m3 3 18 18M10 6h6a2 2 0 0 1 2 2v2l3-2v10l-5-3H8a2 2 0 0 1-2-2V8a2 2 0 0 1 1-1.7"/></>,
    speaker: <><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M17 8a5 5 0 0 1 0 8M19.5 5.5a8.5 8.5 0 0 1 0 13"/></>,
    speakerOff: <><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="m18 9 3 3m0-3-3 3"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    alert: <><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5M12 17h.01"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    play: <path d="m9 6 10 6-10 6V6Z"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p[name]}</svg>;
}

export default function MockInterview() {
  const { user } = useAuth();
  const skills = useMemo(() => profileSkills(user?.uid), [user?.uid]);
  const videoRef = useRef(null), streamRef = useRef(null), recognitionRef = useRef(null), answerRef = useRef(null), timerRef = useRef(null), keepListeningRef = useRef(false), baseAnswerRef = useRef(""), shouldSpeakRef = useRef(true);
  const [interviewType, setInterviewType] = useState("Mixed");
  const [role, setRole] = useState(ROLES[0]);
  const [level, setLevel] = useState(LEVELS[0]);
  const [difficulty, setDifficulty] = useState("Medium");
  const [targetCompany, setTargetCompany] = useState("");
  const [count, setCount] = useState(5);
  const [resumeFile, setResumeFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [step, setStep] = useState("setup");
  const [session, setSession] = useState(null);
  const [answer, setAnswer] = useState("");
  const [transcript, setTranscript] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [deviceCheck, setDeviceCheck] = useState({ camera: "idle", mic: "idle", speaker: "idle" });
  const [listening, setListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAnswerFeedback, setShowAnswerFeedback] = useState(false);

  const requestJson = async (url, options) => {
    try {
      const response = await fetch(url, options);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "The server could not complete this request.");
      return data;
    } catch (err) {
      if (err instanceof TypeError && /fetch/i.test(err.message)) throw new Error("Cannot connect to the backend. Start it with: cd backend; python -m uvicorn main:app --reload");
      throw err;
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  };
  const startCamera = async (silent = false) => {
    if (!navigator.mediaDevices?.getUserMedia) { setDeviceCheck((s) => ({ ...s, camera: "failed" })); if (!silent) setError("Camera access is unavailable. Use Chrome or Edge on localhost/HTTPS."); return false; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } });
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true); setDeviceCheck((s) => ({ ...s, camera: "ready" })); setError(""); return true;
    } catch (err) {
      setDeviceCheck((s) => ({ ...s, camera: "failed" }));
      if (!silent) setError(err?.name === "NotAllowedError" ? "Camera permission is blocked. Allow camera access in browser settings." : "Camera could not be started. Check your webcam.");
      return false;
    }
  };
  const checkMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setDeviceCheck((s) => ({ ...s, mic: "ready" })); setError(""); return true;
    } catch (err) {
      setDeviceCheck((s) => ({ ...s, mic: "failed" })); setError(err?.name === "NotAllowedError" ? "Microphone permission is blocked. Allow microphone access in browser settings." : "Microphone access failed. Check your microphone."); return false;
    }
  };
  const checkSpeaker = () => { setDeviceCheck((s) => ({ ...s, speaker: "ready" })); return true; };
  const openDeviceCheck = async () => { setStep("device"); setError(""); await Promise.all([startCamera(true), checkMic(), checkSpeaker()]); };

  const speak = (text) => {
    if (!text) return;
    if (!speakerOn || !window.speechSynthesis || !shouldSpeakRef.current) { setSession((s) => s ? { ...s, aiState: "Listening" } : s); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = .95; utterance.pitch = 1;
    utterance.onstart = () => setSession((s) => s ? { ...s, aiState: "Speaking" } : s);
    utterance.onend = () => setSession((s) => s ? { ...s, aiState: "Listening" } : s);
    window.speechSynthesis.speak(utterance);
  };

  const startInterview = async () => {
    setLoading(true); setError(""); setReport(null); setFeedback(null);
    try {
      let resumeText = "";
      if (resumeFile) {
        const form = new FormData(); form.append("firebase_uid", user?.uid || "demo-user"); form.append("file", resumeFile);
        const upload = await requestJson(`${API_BASE}/upload-resume`, { method: "POST", body: form });
        resumeText = upload.extracted_text || "";
      }
      const data = await requestJson(`${API_BASE}/interviews/start`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firebase_uid: user?.uid || "demo-user", role, experience_level: level, skills, question_count: count, resume_text: resumeText, job_description: jobDescription, interview_type: interviewType, difficulty, target_company: targetCompany }) });
      setSession({ ...data, index: 1, aiState: "Speaking" }); setAnswer(""); setTranscript([]); setElapsed(0); setStep("interview");
      timerRef.current = window.setInterval(() => setElapsed((v) => v + 1), 1000);
      window.setTimeout(() => speak(data.question), 200);
    } catch (err) { setError(err.message || "Could not start the mock interview."); }
    finally { setLoading(false); }
  };

  const submit = async () => {
    if (!answer.trim() || !session || loading) return;
    const submitted = answer.trim(); setLoading(true); setTranscript((items) => [...items, { question: session.question, answer: submitted }]); setError(""); setSession((s) => s ? { ...s, aiState: "Thinking" } : s);
    try {
      const data = await requestJson(`${API_BASE}/interviews/${session.interview_id}/answer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer: submitted }) });
      setFeedback(data.feedback); setShowAnswerFeedback(true); setAnswer("");
      if (data.is_complete) setSession((s) => ({ ...s, question: null, complete: true, total_questions: data.total_questions, index: data.total_questions, aiState: "Complete" }));
      else { setSession((s) => ({ ...s, question: data.next_question, index: s.index + 1, total_questions: data.total_questions, aiState: "Speaking" })); window.setTimeout(() => speak(data.next_question), 200); }
    } catch (err) { setSession((s) => s ? { ...s, aiState: "Listening" } : s); setError(err.message || "Could not submit answer."); }
    finally { setLoading(false); answerRef.current?.focus(); }
  };

  const finish = async () => {
    if (!session) return; setLoading(true); setError("");
    try {
      const data = await requestJson(`${API_BASE}/interviews/${session.interview_id}/finish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ firebase_uid: user?.uid || "demo-user" }) });
      clearInterval(timerRef.current); setReport(data); setSession(null); setFeedback(null); setStep("report"); stopCamera();
    } catch (err) { setError(err.message || "Could not create report."); }
    finally { setLoading(false); }
  };

  const dictate = async () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setError("Voice recognition is not available here. Use Chrome or Edge."); return; }
    if (!micOn) { setError("Turn your microphone on before using voice input."); return; }
    try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); stream.getTracks().forEach((t) => t.stop()); }
    catch (err) { setError(err?.name === "NotAllowedError" ? "Microphone permission is blocked." : "Microphone access failed."); return; }
    setError(""); setVoiceStatus("Listening — speak naturally...");
    const recognition = new SR(); recognition.lang = "en-IN"; recognition.continuous = true; recognition.interimResults = true; recognition.maxAlternatives = 1;
    recognition.onstart = () => { baseAnswerRef.current = answer.trim(); keepListeningRef.current = true; setListening(true); setSession((s) => s ? { ...s, aiState: "Listening" } : s); };
    recognition.onresult = (event) => { const text = Array.from(event.results).map((r) => r[0].transcript).join(" "); setAnswer(`${baseAnswerRef.current}${baseAnswerRef.current && text ? " " : ""}${text}`.trim()); };
    recognition.onerror = (event) => { if (event.error !== "no-speech") { keepListeningRef.current = false; setListening(false); setError(`Voice recognition error: ${event.error}.`); } };
    recognition.onend = () => { recognitionRef.current = null; if (keepListeningRef.current) window.setTimeout(() => { if (keepListeningRef.current) dictate(); }, 180); else { setListening(false); setVoiceStatus("Speech capture stopped. You can edit your answer."); } };
    recognitionRef.current = recognition; keepListeningRef.current = true;
    try { recognition.start(); } catch { setVoiceStatus("Voice input is starting..."); }
  };
  const stopDictation = () => { keepListeningRef.current = false; recognitionRef.current?.stop(); setListening(false); setVoiceStatus("Speech capture stopped. You can edit your answer."); };
  const leaveInterview = () => { keepListeningRef.current = false; recognitionRef.current?.stop(); window.speechSynthesis?.cancel(); clearInterval(timerRef.current); stopCamera(); setSession(null); setStep("setup"); setFeedback(null); setAnswer(""); };

  useEffect(() => {
    if (videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [step, cameraOn]);

  useEffect(() => {
    const saved = takeUserJson(user?.uid, "mockInterviewReport");
    if (saved) { setReport(saved); setStep("report"); }
  }, [user?.uid]);
  useEffect(() => () => { keepListeningRef.current = false; recognitionRef.current?.stop(); window.speechSynthesis?.cancel(); clearInterval(timerRef.current); streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  const current = session ? Math.min(session.index, session.total_questions) : 0;
  const scores = report?.scores || {};
  const overall = report?.overall_score ?? 0;
  const deviceReady = Object.values(deviceCheck).every((v) => v === "ready");

  return <div className="mock-shell">
    <header className="mock-topbar"><div className="mock-topbar-inner"><div className="mock-brand"><span className="mock-brand-mark">AI</span><div><strong>Mock Interview</strong><span>Placement practice studio</span></div></div><div className="mock-flow">{["Setup", "Device check", "Interview", "Report"].map((x, i) => <span key={x} className={step === ["setup", "device", "interview", "report"][i] ? "active" : ""}>{i + 1}. {x}</span>)}</div>{step === "interview" && <div className="live-pill"><i/> LIVE</div>}</div></header>
    {error && <div className="mock-alert"><Icon name="alert" size={18}/><span>{error}</span><button onClick={() => setError("")}>×</button></div>}

    {step === "setup" && <main className="setup-page">
      <section className="setup-hero"><div><span className="eyebrow">PERSONALIZED AI INTERVIEW</span><h1>Practice like the real interview. <em>Improve with every round.</em></h1><p>Build a role-specific session from your resume, skills and job description. Gemini evaluates each answer and adapts the next question.</p></div><div className="hero-stat"><strong>Adaptive</strong><span>Questions change based on your previous answer</span></div></section>
      <section className="setup-card"><div className="section-heading"><div><span className="step-number">01</span><h2>Choose your interview</h2><p>Set the context before entering the room.</p></div><span className="secure-note">API key stays on backend</span></div>
        <div className="type-grid">{INTERVIEW_TYPES.map((type) => <button key={type} className={`type-card ${interviewType === type ? "selected" : ""}`} onClick={() => setInterviewType(type)}><span className="type-icon">{type === "Technical" ? "⌘" : type === "HR" ? "◎" : type === "Behavioral" ? "◌" : type === "Resume-based" ? "▤" : "✦"}</span><strong>{type}</strong><small>{type === "Technical" ? "CS, coding & problem solving" : type === "HR" ? "Communication & motivation" : type === "Behavioral" ? "Situations & STAR answers" : type === "Resume-based" ? "Projects & experience" : "Balanced placement round"}</small></button>)}</div>
        <div className="form-grid"><label>Job role<select value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((x) => <option key={x}>{x}</option>)}</select></label><label>Experience level<select value={level} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map((x) => <option key={x}>{x}</option>)}</select></label><label>Difficulty<select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>{DIFFICULTIES.map((x) => <option key={x}>{x}</option>)}</select></label><label>Questions<select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[3, 5, 7].map((x) => <option value={x} key={x}>{x} main questions</option>)}</select></label></div>
        <div className="company-row"><label>Target company <select value={targetCompany} onChange={(e) => setTargetCompany(e.target.value)}>{COMPANIES.map((x) => <option value={x} key={x}>{x || "General practice"}</option>)}</select></label><p>Company context helps personalize practice; it does not claim to reproduce confidential interview questions.</p></div>
        <div className="context-grid"><div className="context-card"><div className="context-title"><span>Resume & projects</span><small>Recommended</small></div><label className="upload-box"><input type="file" accept="application/pdf,.pdf" onChange={(e) => { const f = e.target.files?.[0] || null; if (f && f.type !== "application/pdf") { setError("Please choose a PDF resume."); return; } setResumeFile(f); setError(""); }}/><span className="upload-icon">↑</span><strong>{resumeFile ? resumeFile.name : "Upload your resume"}</strong><small>PDF only · used for personalized questions</small></label><div className="skills-preview">{skills.length ? skills.slice(0, 8).map((s) => <span key={s}>{s}</span>) : <span>No saved skills yet</span>}</div></div><div className="context-card"><div className="context-title"><span>Job description</span><small>Recommended</small></div><textarea value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder="Paste responsibilities, required skills and expectations..."/></div></div>
        <div className="setup-footer"><div className="footer-note"><Icon name="check" size={17}/><span>Next: camera, microphone and speaker check.</span></div><button className="primary-cta" onClick={openDeviceCheck} disabled={loading}>Continue to device check <Icon name="chevron" size={18}/></button></div>
      </section>
    </main>}

    {step === "device" && <main className="device-page"><section className="device-card"><div className="device-header"><span className="eyebrow">STEP 02 · DEVICE CHECK</span><h1>Let's make sure your room is ready.</h1><p>Nothing is recorded by this module. Camera and microphone are used for the live browser session and speech input.</p></div><div className="device-grid"><div className="device-preview"><video ref={videoRef} autoPlay muted playsInline className={cameraOn ? "camera-video" : "camera-video hidden"}/>{!cameraOn && <div className="camera-placeholder"><strong>Camera preview</strong><span>Allow access to see yourself here.</span></div>}<div className="device-overlay"><i className={`status-dot ${cameraOn ? "ready" : ""}`}/>{cameraOn ? "Camera ready" : "Camera unavailable"}</div></div><div className="device-checks">{[["camera", "camera", "Camera", "Live candidate preview"], ["mic", "mic", "Microphone", "Speech-to-text voice answers"], ["speaker", "speaker", "Speaker", "AI interviewer voice"]].map(([key, icon, title, desc]) => <div className="device-row" key={key}><div className="device-row-icon"><Icon name={icon}/></div><div><strong>{title}</strong><p>{desc}</p></div><span className={`check-state ${deviceCheck[key]}`}>{deviceCheck[key] === "ready" ? "Ready" : deviceCheck[key] === "failed" ? "Blocked" : "Checking"}</span><button className="ghost-button" onClick={key === "camera" ? () => startCamera(false) : key === "mic" ? checkMic : checkSpeaker}>Test</button></div>)}</div></div><div className="device-ready-note"><div><strong>{deviceReady ? "All devices ready" : "Complete the checks before starting"}</strong><span>{deviceReady ? "You can enter the interview room." : "You can retest any item above."}</span></div><span className="device-progress">{Object.values(deviceCheck).filter((v) => v === "ready").length}/3 ready</span></div><div className="device-actions"><button className="text-button" onClick={() => { stopCamera(); setStep("setup"); }}>Back</button><button className="primary-cta" onClick={async () => { const checks = await Promise.all([deviceCheck.camera === "ready" ? true : startCamera(true), deviceCheck.mic === "ready" ? true : checkMic(), true]); if (checks.every(Boolean)) startInterview(); }} disabled={loading}>{loading ? "Preparing room..." : "Enter interview room"}<Icon name="chevron" size={18}/></button></div></section></main>}

    {step === "interview" && session && <main className="room-page"><div className="room-toolbar"><div><span className="eyebrow">{interviewType.toUpperCase()} · {difficulty.toUpperCase()}{targetCompany ? ` · ${targetCompany.toUpperCase()}` : ""}</span><h1>{role}</h1></div><div className="room-meta"><div><Icon name="clock" size={17}/><strong>{formatTime(elapsed)}</strong></div><span className="ai-mode">{session.ai_mode === "Gemini" ? "Gemini AI" : "Local fallback"}</span></div></div>
      <div className="interview-progress"><div><span>Question {Math.min(current, session.total_questions)} of {session.total_questions}</span><b>{Math.round((Math.min(current, session.total_questions) / session.total_questions) * 100)}%</b></div><i><em style={{ width: `${Math.min(100, (current / session.total_questions) * 100)}%` }}/></i></div>
      <section className="room-layout"><div className="video-stage"><div className="ai-video"><div className={`avatar-ring ${session.aiState?.toLowerCase()}`}><div className="ai-avatar">AI</div></div><div className="ai-name"><strong>AI Interviewer</strong><span>{session.aiState === "Thinking" ? "Reviewing your answer" : session.aiState === "Speaking" ? "Speaking" : session.aiState === "Complete" ? "Interview complete" : "Listening to you"}</span></div><div className="waveform">{[1,2,3,4,5,6,7].map((n) => <i key={n} style={{ animationDelay: `${n * .08}s` }}/>)}</div></div><div className="candidate-video"><video ref={videoRef} autoPlay muted playsInline className={cameraOn ? "camera-video" : "camera-video hidden"}/>{!cameraOn && <div className="candidate-placeholder">YOU</div>}<div className="camera-label"><i className={`status-dot ${cameraOn ? "ready" : ""}`}/>{cameraOn ? "You" : "Camera off"}</div></div><div className="stage-caption"><span>● Private browser session</span><span>Confidence score = answer-delivery proxy, not camera emotion analysis</span></div></div>
        <aside className="question-panel"><div className="question-top"><span>AI QUESTION</span><span className={`state-chip ${session.aiState?.toLowerCase()}`}><i/> {session.aiState}</span></div>{session.question ? <><h2>{session.question}</h2><div className="answer-area"><textarea ref={answerRef} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type your answer or use voice input..." disabled={loading}/></div><div className="answer-tools"><button className={`round-control ${listening ? "active" : ""}`} onClick={listening ? stopDictation : dictate} disabled={loading}><Icon name={listening ? "micOff" : "mic"} size={20}/></button><span>{listening ? "Listening..." : voiceStatus || "Voice input available"}</span><button className="submit-answer" onClick={submit} disabled={!answer.trim() || loading}>{loading ? "Evaluating..." : "Submit answer"}<Icon name="chevron" size={17}/></button></div>{feedback && <div className={`inline-feedback ${tone(feedback.overall)}`}><div><span>Latest answer</span><strong>{feedback.overall}/100</strong></div><p>{feedback.tips?.[0] || "Keep your answer specific and evidence-based."}</p><button onClick={() => setShowAnswerFeedback((v) => !v)}>{showAnswerFeedback ? "Hide" : "View"} feedback</button>{showAnswerFeedback && <div className="feedback-detail">{Object.entries(feedback.scores || {}).map(([k,v]) => <span key={k}>{label(k)} <b>{v}</b></span>)}</div>}</div>}</> : <div className="complete-box"><strong>All questions answered.</strong><p>Your report is ready with question-level scoring and practice recommendations.</p><button className="primary-cta full" onClick={finish} disabled={loading}>{loading ? "Creating report..." : "Finish & view report"}</button></div>}<div className="panel-footer"><button className="link-button" onClick={() => setTranscriptOpen((v) => !v)}>{transcriptOpen ? "Hide" : "Show"} transcript</button><button className="icon-link" onClick={() => setSettingsOpen((v) => !v)}><Icon name="speaker" size={16}/> Audio & camera</button></div>{settingsOpen && <div className="settings-pop"><button onClick={() => { const next = !speakerOn; setSpeakerOn(next); shouldSpeakRef.current = next; if (!next) window.speechSynthesis?.cancel(); }}>{speakerOn ? "Mute AI voice" : "Enable AI voice"}</button><button onClick={() => cameraOn ? stopCamera() : startCamera(false)}>{cameraOn ? "Turn camera off" : "Turn camera on"}</button></div>}</aside></section>
      {transcriptOpen && <section className="transcript-card"><div className="transcript-heading"><div><span className="eyebrow">LIVE TRANSCRIPT</span><strong>Answer review</strong></div><span>{transcript.length} submitted</span></div><div className="transcript-body">{transcript.length ? transcript.map((item, i) => <article key={i}><span>Q{i + 1}</span><div><strong>{item.question}</strong><p>{item.answer}</p></div></article>) : <p className="empty-transcript">Your completed questions will appear here during the session.</p>}</div></section>}
      <div className="room-controls"><button className={`control ${micOn ? "" : "off"}`} onClick={() => { setMicOn((v) => !v); if (listening) stopDictation(); }}><Icon name={micOn ? "mic" : "micOff"}/><span>{micOn ? "Mic" : "Mic off"}</span></button><button className={`control ${cameraOn ? "" : "off"}`} onClick={() => cameraOn ? stopCamera() : startCamera(false)}><Icon name={cameraOn ? "camera" : "cameraOff"}/><span>{cameraOn ? "Camera" : "Camera off"}</span></button><button className={`control ${speakerOn ? "" : "off"}`} onClick={() => { const next = !speakerOn; setSpeakerOn(next); shouldSpeakRef.current = next; if (!next) window.speechSynthesis?.cancel(); }}><Icon name={speakerOn ? "speaker" : "speakerOff"}/><span>Speaker</span></button><button className="control end" onClick={leaveInterview}>Leave</button></div>
    </main>}

    {step === "report" && report && <main className="report-page"><section className="report-header"><div><span className="eyebrow">INTERVIEW COMPLETE</span><h1>Here's your interview review.</h1><p>{report.role} · {report.interview_type || "Mixed"} · {report.answered} answers{report.target_company ? ` · ${report.target_company}` : ""}</p></div><div className={`overall-score ${tone(overall)}`}><span>Overall</span><strong>{overall}</strong><small>/ 100</small><p>Average of technical, communication, relevance, confidence, clarity, and problem-solving scores.</p></div></section>
      <section className="report-grid">{SCORE_KEYS.map((key) => <div className="report-score" key={key}><div className="score-label"><span>{label(key)}</span><strong>{scores[key] ?? 0}</strong></div><p>{scoreInfo(key)}</p><div className="score-bar"><i className={tone(scores[key] ?? 0)} style={{ width: `${scores[key] ?? 0}%` }}/></div></div>)}</section>
      <section className="report-columns"><div className="report-panel"><div className="panel-title"><span className="good-mark">✓</span><div><h2>What went well</h2><p>Patterns the evaluator found in your answers.</p></div></div><ul>{(report.strengths || []).map((x) => <li key={x}>{x}</li>)}</ul></div><div className="report-panel"><div className="panel-title"><span className="focus-mark">↗</span><div><h2>Improve next</h2><p>Focus areas for your next practice round.</p></div></div><ul>{(report.improvement_areas || []).map((x) => <li key={x}>{x}</li>)}</ul></div></section>
      <section className="report-panel"><div className="panel-title"><div><h2>Question-by-question review</h2><p>See the answer, scores and practical feedback for every response.</p></div></div><div className="feedback-list">{(report.answers || []).map((item, i) => <article key={`${item.question}-${i}`}><div className="feedback-q"><span>Q{i + 1}</span><strong>{item.question}</strong><em>{item.feedback?.overall ?? 0}/100</em></div><p className="answer-copy">{item.answer}</p><div className="mini-scores">{SCORE_KEYS.map((k) => <span key={k}>{label(k)} <b>{item.feedback?.scores?.[k] ?? 0}</b></span>)}</div><div className="tips-box">{(item.feedback?.tips || []).map((tip) => <p key={tip}>Tip · {tip}</p>)}</div></article>)}</div></section>
      <section className="report-panel topics-panel"><div className="panel-title"><div><h2>Recommended practice</h2><p>Turn your weaker areas into the agenda for your next session.</p></div></div><div className="topic-chips">{(report.recommended_topics || []).map((x) => <span key={x}>{x}</span>)}</div></section>
      <div className="report-actions"><button className="text-button" onClick={() => { setReport(null); setStep("setup"); }}>Back to setup</button><button className="primary-cta" onClick={() => { setReport(null); setStep("setup"); }}>Start another interview <Icon name="chevron" size={18}/></button></div>
    </main>}
  </div>;
}
