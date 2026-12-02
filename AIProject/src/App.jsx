import { useEffect, useRef, useState } from "react";
import "./App.css";

const COUNCIL = [
  {
    id: "ada",
    name: "Ada Vale",
    role: "The practical one",
    color: "mint",
    voice: "Samantha",
    intro: "Has a spreadsheet for the spreadsheet.",
  },
  {
    id: "moss",
    name: "Moss Bramble",
    role: "The town naturalist",
    color: "peach",
    voice: "Daniel",
    intro: "Thinks every problem needs more trees.",
  },
  {
    id: "pip",
    name: "Pip Pockets",
    role: "People's representative",
    color: "lavender",
    voice: "Karen",
    intro: "Knows what the neighbors are actually saying.",
  },
];

const IDEAS = [
  "Turn the empty lot into a midnight garden",
  "Let food trucks park in the town square on Fridays",
  "Build a tiny library at the bus stop",
];

const VOTE_LABELS = {
  approve: "In favor",
  reject: "Against",
  amend: "Needs a tweak",
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const IS_GITHUB_PAGES = import.meta.env.VITE_GITHUB_PAGES === "true";

function getInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join("").toUpperCase();
  return parts.slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
}

function speak(text, voiceName, onDone) {
  if (!("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  utterance.voice =
    voices.find((voice) => voice.name === voiceName) ??
    voices.find((voice) => voice.lang.startsWith("en")) ??
    null;
  utterance.rate = 0.96;
  utterance.onend = onDone;
  utterance.onerror = onDone;
  window.speechSynthesis.speak(utterance);
  return true;
}

function App() {
  const [theme, setTheme] = useState(() =>
    window.localStorage.getItem("tiny-town-theme") === "dark" ? "dark" : "light",
  );
  const [councilNames, setCouncilNames] = useState(() =>
    Object.fromEntries(
      COUNCIL.map((member) => {
        const savedName = window.localStorage.getItem(`tiny-town-council-name-${member.id}`);
        return [member.id, savedName?.trim().slice(0, 32) || member.name];
      }),
    ),
  );
  const [editingNameId, setEditingNameId] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState("");
  const [motion, setMotion] = useState(IDEAS[0]);
  const [agents, setAgents] = useState([]);
  const [verdict, setVerdict] = useState(null);
  const [lastMotion, setLastMotion] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speakingId, setSpeakingId] = useState("");
  const resultsRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("tiny-town-theme", theme);
  }, [theme]);

  useEffect(() => {
    COUNCIL.forEach((member) => {
      window.localStorage.setItem(
        `tiny-town-council-name-${member.id}`,
        councilNames[member.id],
      );
    });
  }, [councilNames]);

  useEffect(
    () => () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [],
  );

  async function conveneCouncil(event) {
    event.preventDefault();
    const proposal = motion.trim();
    if (proposal.length < 8) {
      setError("Give the council a little more detail before they vote.");
      return;
    }

    setStatus("deliberating");
    setError("");
    setVerdict(null);
    setAgents([]);
    setVoiceEnabled(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();

    try {
      if (IS_GITHUB_PAGES && !API_BASE_URL) {
        throw new Error(
          "The AI backend is not configured. Set TINY_TOWN_API_URL in the GitHub repository Actions variables.",
        );
      }

      const response = await fetch(`${API_BASE_URL}/api/council`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motion: proposal, names: councilNames }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "The council could not be reached.");
      }

      setAgents(data.agents);
      setVerdict(data.verdict);
      setLastMotion(proposal);
      setStatus("complete");
      window.setTimeout(
        () => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        80,
      );
    } catch (requestError) {
      setStatus("error");
      setError(requestError.message || "Something went wrong. Please try again.");
    }
  }

  function startEditingName(member) {
    setEditingNameId(member.id);
    setNameDraft(councilNames[member.id]);
    setNameError("");
  }

  function saveCouncilName(event, member) {
    event.preventDefault();
    const nextName = nameDraft.trim();
    if (!nextName || nextName.length > 32) {
      setNameError("Enter a name between 1 and 32 characters.");
      return;
    }

    setCouncilNames((currentNames) => ({
      ...currentNames,
      [member.id]: nextName,
    }));
    setAgents((currentAgents) =>
      currentAgents.map((agent) =>
        agent.id === member.id ? { ...agent, name: nextName } : agent,
      ),
    );
    setEditingNameId("");
    setNameDraft("");
    setNameError("");
  }

  function playSpeech(id, text, voiceName) {
    setSpeakingId(id);
    setVoiceEnabled(false);
    if (!speak(text, voiceName, () => setSpeakingId(""))) {
      setError("Voice playback is not supported in this browser.");
      setSpeakingId("");
    }
  }

  function playFullSession() {
    if (!verdict) return;
    if (!("speechSynthesis" in window)) {
      setError("Voice playback is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const lines = [
      ...agents.map((agent) => `${agent.name}. ${agent.reason}`),
      `The mayor's ruling. ${verdict.summary}`,
    ];
    const voices = window.speechSynthesis.getVoices();
    lines.forEach((line, index) => {
      const utterance = new SpeechSynthesisUtterance(line);
      const preferred = COUNCIL[index]?.voice;
      utterance.voice =
        voices.find((voice) => voice.name === preferred) ??
        voices.find((voice) => voice.lang.startsWith("en")) ??
        null;
      utterance.rate = 0.96;
      if (index === lines.length - 1) {
        utterance.onend = () => setVoiceEnabled(false);
        utterance.onerror = () => setVoiceEnabled(false);
      }
      window.speechSynthesis.speak(utterance);
    });
  }

  const isWorking = status === "deliberating";

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Tiny Town Council home">
          <span className="brand-mark" aria-hidden="true">tt</span>
          <span>tiny town <strong>council</strong></span>
        </a>
        <div className="topbar-actions">
          <button
            className="theme-toggle"
            type="button"
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            aria-pressed={theme === "dark"}
            title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <span aria-hidden="true">{theme === "dark" ? "☼" : "☾"}</span>
          </button>
          <div className="session-indicator">
            <span className={`status-dot ${isWorking ? "is-thinking" : ""}`} />
            <span className="session-copy">
              {isWorking ? "Council is in session" : "Town hall is open"}
            </span>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="sunburst">✳</span> GOOD IDEAS, SMALL TOWN</p>
          <h1>A little town.<br /><span>A lot to decide.</span></h1>
          <p className="hero-description">
            Three very different neighbors. One big little decision.
            Put your motion to the council and hear what they think.
          </p>
          <div className="town-stats" aria-label="Council details">
            <span><strong>03</strong> councilors</span>
            <i />
            <span><strong>01</strong> tiny town</span>
            <i />
            <span><strong>∞</strong> opinions</span>
          </div>
        </div>
        <div className="town-art" aria-label="Illustration of the tiny town council building" role="img">
          <div className="art-sun" />
          <div className="art-cloud cloud-one" />
          <div className="art-cloud cloud-two" />
          <div className="hill hill-back" />
          <div className="hill hill-front" />
          <div className="town-hall">
            <div className="hall-roof" />
            <div className="hall-attic"><span>✳</span></div>
            <div className="hall-building">
              <span className="hall-window" />
              <span className="hall-window" />
              <span className="hall-door" />
              <span className="hall-window" />
              <span className="hall-window" />
            </div>
            <div className="hall-steps" />
          </div>
          <div className="art-tree tree-left"><span /><i /></div>
          <div className="art-tree tree-right"><span /><i /></div>
          <div className="art-flower flower-one">✿</div>
          <div className="art-flower flower-two">✿</div>
          <div className="art-flower flower-three">✿</div>
          <div className="art-sign">EST. whenever<br />you moved here</div>
        </div>
      </section>

      <section className="council-section" aria-labelledby="council-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR VERY LOCAL REPRESENTATIVES</p>
            <h2 id="council-heading">Meet the council</h2>
          </div>
          <span className="member-count">THREE SEATS FILLED</span>
        </div>

        <div className="council-grid">
          {COUNCIL.map((member) => {
            const result = agents.find((agent) => agent.id === member.id);
            const memberName = councilNames[member.id];
            return (
              <article className={`member-card ${member.color}`} key={member.id}>
                <div className="member-card-top">
                  <div className="avatar">{getInitials(memberName)}</div>
                  {result ? (
                    <span className={`vote-badge vote-${result.vote}`}>
                      <span className="vote-dot" />{VOTE_LABELS[result.vote]}
                    </span>
                  ) : (
                    <span className="seat-number">SEAT 0{COUNCIL.indexOf(member) + 1}</span>
                  )}
                </div>
                <div className="member-name-row">
                  {editingNameId === member.id ? (
                    <form
                      className="name-edit-form"
                      onSubmit={(event) => saveCouncilName(event, member)}
                    >
                      <label className="sr-only" htmlFor={`name-${member.id}`}>
                        Name for {memberName}
                      </label>
                      <input
                        id={`name-${member.id}`}
                        value={nameDraft}
                        onChange={(event) => setNameDraft(event.target.value)}
                        maxLength={32}
                        autoFocus
                        disabled={isWorking}
                      />
                      <button
                        className="name-action name-save"
                        type="submit"
                        aria-label={`Save ${memberName}'s name`}
                        disabled={isWorking}
                      >
                        ✓
                      </button>
                      <button
                        className="name-action"
                        type="button"
                        aria-label="Cancel name editing"
                        onClick={() => {
                          setEditingNameId("");
                          setNameError("");
                        }}
                        disabled={isWorking}
                      >
                        ×
                      </button>
                    </form>
                  ) : (
                    <>
                      <h3>{memberName}</h3>
                      <button
                        className="edit-name-button"
                        type="button"
                        aria-label={`Edit ${memberName}'s name`}
                        title="Edit name"
                        onClick={() => startEditingName(member)}
                        disabled={isWorking}
                      >
                        ✎
                      </button>
                    </>
                  )}
                </div>
                {editingNameId === member.id && nameError && (
                  <p className="name-error" role="alert">{nameError}</p>
                )}
                <p className="member-role">{member.role}</p>
                {result ? (
                  <div className="agent-result">
                    <p>{result.reason}</p>
                    <button
                      className="listen-button"
                      type="button"
                      onClick={() => playSpeech(member.id, `${memberName}. ${result.reason}`, member.voice)}
                      aria-label={`Hear ${memberName}'s opinion`}
                    >
                      <span aria-hidden="true">{speakingId === member.id ? "Ⅱ" : "▶"}</span>
                      {speakingId === member.id ? "Speaking..." : "Hear their take"}
                    </button>
                  </div>
                ) : (
                  <p className="member-intro">{member.intro}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="motion-section" aria-labelledby="motion-heading">
        <div className="motion-intro">
          <div className="motion-icon" aria-hidden="true">✎</div>
          <div>
            <p className="eyebrow">THE FLOOR IS YOURS</p>
            <h2 id="motion-heading">Bring a motion</h2>
            <p>What should the town do? The council is all ears.</p>
          </div>
        </div>
        <form className="motion-form" onSubmit={conveneCouncil}>
          <label className="sr-only" htmlFor="motion">Your proposal for the town</label>
          <textarea
            id="motion"
            value={motion}
            onChange={(event) => setMotion(event.target.value)}
            maxLength={500}
            placeholder="e.g. Should we turn the empty lot into a midnight garden?"
            disabled={isWorking}
          />
          <div className="form-footer">
            <span className="character-count">{motion.length}/500</span>
            <button className="convene-button" type="submit" disabled={isWorking}>
              {isWorking ? (
                <><span className="button-spinner" /> Calling the meeting...</>
              ) : (
                <>Convene the council <span aria-hidden="true">↗</span></>
              )}
            </button>
          </div>
        </form>
        <div className="idea-row">
          <span>NEED A SPARK?</span>
          {IDEAS.map((idea) => (
            <button
              type="button"
              className="idea-chip"
              key={idea}
              onClick={() => setMotion(idea)}
              disabled={isWorking}
            >
              {idea}
            </button>
          ))}
        </div>
        {error && <p className="error-message" role="alert">{error}</p>}
      </section>

      {status === "deliberating" && (
        <div className="deliberation-note" role="status">
          <span className="thinking-emoji" aria-hidden="true">💭</span>
          <span>The councilors are comparing notes. This could take a moment...</span>
        </div>
      )}

      {status === "complete" && verdict && (
        <section className="verdict-section" ref={resultsRef} aria-labelledby="verdict-heading">
          <div className="verdict-topline">
            <p className="eyebrow">THE MAYOR HAS THE FLOOR</p>
            <span className="verdict-stamp">OFFICIAL TOWN BUSINESS</span>
          </div>
          <h2 id="verdict-heading">{verdict.title}</h2>
          <p className="verdict-motion">“{lastMotion}”</p>
          <p className="verdict-summary">{verdict.summary}</p>
          <div className="vote-tally">
            <span className="tally-label">THE VOTE</span>
            {["approve", "amend", "reject"].map((vote) => (
              <span className={`tally-item tally-${vote}`} key={vote}>
                <i />{agents.filter((agent) => agent.vote === vote).length} {VOTE_LABELS[vote]}
              </span>
            ))}
          </div>
          <button
            type="button"
            className={`voice-toggle ${voiceEnabled ? "voice-on" : ""}`}
            onClick={() => {
              const nextValue = !voiceEnabled;
              setVoiceEnabled(nextValue);
              if (nextValue) playFullSession();
              else if ("speechSynthesis" in window) window.speechSynthesis.cancel();
            }}
          >
            <span aria-hidden="true">{voiceEnabled ? "◼" : "▶"}</span>
            {voiceEnabled ? "Stop the council's voices" : "Hear the whole meeting"}
            <span className="voice-caption">Uses your browser's built-in voices</span>
          </button>
        </section>
      )}

      <footer className="footer">
        <span>Made with neighborly spirit in Tiny Town</span>
        <span>All motions welcome. Most geese are not.</span>
      </footer>
    </main>
  );
}

export default App;
