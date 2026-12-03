import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AGENT_GREETING, AGENT_QUICK_CHIPS } from '../lib/agent';
import { IconBolt, IconMic, IconVolume, IconVolumeOff } from '../components/Icons';
import { useAgentChat } from '../components/agentChat';

export default function AgentPage() {
  const chat = useAgentChat(false);
  const [unitsInput, setUnitsInput] = useState('');
  const [unitsCat, setUnitsCat] = useState<'protected' | 'unprotected'>('unprotected');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    chat.send();
  };

  const handleUnits = (e: FormEvent) => {
    e.preventDefault();
    const n = Math.round(Number(unitsInput) || 0);
    if (n <= 0) return;
    chat.sendUnits(n, unitsCat);
    setUnitsInput('');
  };

  return (
    <div className="bb-page bb-fade-in">
      <div className="bb-page-header">
        <h1>
          <IconBolt size={22} /> BijliBuddy Agent
        </h1>
        <p>{AGENT_GREETING}</p>
      </div>

      <section className="bb-card bb-agent-page">
        <div className="bb-agent-page-tools">
          {chat.voiceSupported && (
            <button
              type="button"
              className={`bb-agent-voice-toggle-page ${chat.voiceEnabled ? 'is-on' : ''}`}
              aria-label={chat.voiceEnabled ? 'Voice jawab band karein' : 'Voice jawab chalayein'}
              aria-pressed={chat.voiceEnabled}
              onClick={chat.toggleVoice}
            >
              {chat.voiceEnabled ? <IconVolume size={18} /> : <IconVolumeOff size={18} />}
              <span>Voice jawab: {chat.voiceEnabled ? 'ON' : 'OFF'}</span>
            </button>
          )}
          {chat.micSupported && (
            <span className="bb-agent-mic-hint">🎙️ Mic se bol kar bhi sawal pooch sakte hain</span>
          )}
        </div>

        <div className="bb-agent-messages bb-agent-messages-page">
          {chat.messages.length === 0 && (
            <div className="bb-agent-msg bb-agent-msg-agent">
              <p>
                Assalam-o-Alaikum! Main aap ka BijliBuddy agent hoon — bill ka hisab, slab ki
                wajah, qist, complaint aur solar — sab kuch yahin pooch sakte hain. Units daal
                kar foran hisab lein, ya bill ki photo upload karein.
              </p>
            </div>
          )}
          {chat.messages.map((m) => (
            <div
              key={m.id}
              className={`bb-agent-msg bb-agent-msg-${m.from === 'agent' ? 'agent' : 'user'}`}
            >
              <p>{m.text}</p>
              {m.source && <small>{m.source}</small>}
              {m.from === 'agent' && chat.voiceSupported && (
                <button
                  type="button"
                  className="bb-agent-speak"
                  onClick={() => (chat.speaking ? chat.stopSpeaking() : chat.speak(m.text))}
                >
                  {chat.speaking ? '⏹ Stop voice' : '🔊 Suniye (voice)'}
                </button>
              )}
              {m.suggestion && <Link to={m.suggestion} className="bb-agent-suggest">Open {m.suggestion} →</Link>}
            </div>
          ))}
        </div>

        <form onSubmit={handleUnits} className="bb-agent-units">
          <input
            type="number"
            min={1}
            max={5000}
            value={unitsInput}
            onChange={(e) => setUnitsInput(e.target.value)}
            placeholder="Units likhein, misal 250"
            aria-label="Units"
            className="bb-input"
          />
          <select
            value={unitsCat}
            onChange={(e) => setUnitsCat(e.target.value as 'protected' | 'unprotected')}
            className="bb-input"
            aria-label="Category"
          >
            <option value="unprotected">Unprotected</option>
            <option value="protected">Protected</option>
          </select>
          <button type="submit" className="bb-btn bb-btn-amber">
            Hisab Nikalein
          </button>
        </form>

        <div className="bb-agent-chips">
          {AGENT_QUICK_CHIPS.map((chip) => (
            <button key={chip} type="button" className="bb-chip-btn" onClick={() => chat.send(chip)}>
              {chip}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="bb-agent-input-row">
          <input
            type="text"
            value={chat.input}
            onChange={(e) => chat.setInput(e.target.value)}
            placeholder="Apna sawal likhein…"
            aria-label="Ask the agent"
            className="bb-input"
          />
          {chat.micSupported && (
            <button
              type="button"
              className={`bb-agent-mic ${chat.listening ? 'is-listening' : ''}`}
              aria-label={chat.listening ? 'Sunna band karein' : 'Bol kar sawal poochein'}
              aria-pressed={chat.listening}
              title={chat.listening ? 'Sun raha hoon… dobara dabayein to band karein' : 'Mic se bolein'}
              onClick={() => (chat.listening ? chat.stopListening() : chat.startListening())}
            >
              <IconMic size={18} />
            </button>
          )}
          <button type="submit" className="bb-btn bb-btn-primary">
            Bhejein
          </button>
        </form>

        <div className="bb-agent-foot">
          <Link to="/upload">📷 Bill photo upload karein</Link>
          <Link to="/ask">44 verified Q&As dekhein →</Link>
          <Link to="/calculators">Calculators →</Link>
        </div>
      </section>

      <section className="bb-card">
        <h2>Agent kya kar sakta hai?</h2>
        <ul>
          <li>Units batao → exact NEPRA hisab (bijli, FCA, QTA, surcharge, GST).</li>
          <li>Bill zyada kyun aaya → slab, protected loss, ya estimated reading ki wajah.</li>
          <li>Complaint, qist, meter test, solar — 44 verified jawab + 6 real WAPDA scenarios.</li>
          <li>Voice: jawab sunne ke liye 🔊 button dabayein.</li>
        </ul>
        <p className="bb-info-note">
          Agent kabhi andaze se figure nahi batata — jo jawab verified data mein nahi, woh saaf
          keh deta hai. Bill ki photo aap ke browser mein rehti hai, kahin upload nahi hoti.
        </p>
      </section>
    </div>
  );
}
