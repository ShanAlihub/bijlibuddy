import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AGENT_QUICK_CHIPS } from '../lib/agent';
import { IconBolt, IconClose, IconMessage, IconMic, IconVolume, IconVolumeOff } from './Icons';
import { useAgentChat } from './agentChat';

export default function AgentWidget() {
  const [open, setOpen] = useState(false);
  const chat = useAgentChat(true);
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
    <div className="bb-agent-widget" aria-label="BijliBuddy agent">
      {open && (
        <section className="bb-agent-panel" role="dialog" aria-label="BijliBuddy agent chat">
          <header className="bb-agent-head">
            <span className="bb-agent-avatar" aria-hidden="true">
              <IconBolt size={22} />
            </span>
            <div>
              <strong>BijliBuddy Agent</strong>
              <small>6-agent crew · NEPRA hisab · Urdu / English</small>
            </div>
            {chat.voiceSupported && (
              <button
                type="button"
                className="bb-agent-voice-toggle"
                aria-label={chat.voiceEnabled ? 'Voice jawab band karein' : 'Voice jawab chalayein'}
                aria-pressed={chat.voiceEnabled}
                title={chat.voiceEnabled ? 'Voice jawab: ON' : 'Voice jawab: OFF'}
                onClick={chat.toggleVoice}
              >
                {chat.voiceEnabled ? <IconVolume size={18} /> : <IconVolumeOff size={18} />}
              </button>
            )}
            <button
              type="button"
              className="bb-agent-close"
              aria-label="Close agent chat"
              onClick={() => setOpen(false)}
            >
              <IconClose size={18} />
            </button>
          </header>

          <div className="bb-agent-messages">
            {chat.messages.length === 0 && (
              <div className="bb-agent-msg bb-agent-msg-agent">
                <p>
                  Assalam-o-Alaikum! Main BijliBuddy agent hoon. Apna masla likhein, ya neeche
                  units daal kar foran hisab lein.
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
                {m.suggestion && (
                  <Link to={m.suggestion} className="bb-agent-suggest" onClick={() => setOpen(false)}>
                    Open {m.suggestion} →
                  </Link>
                )}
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
            <button type="submit" className="bb-btn bb-btn-amber bb-btn-sm">
              Hisab
            </button>
          </form>

          <div className="bb-agent-chips">
            {AGENT_QUICK_CHIPS.slice(0, 3).map((chip) => (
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
            <button type="submit" className="bb-btn bb-btn-primary bb-btn-sm">
              Bhejein
            </button>
          </form>

          <div className="bb-agent-foot">
            <Link to="/upload" onClick={() => setOpen(false)}>
              📷 Bill photo upload karein
            </Link>
            <Link to="/agent" onClick={() => setOpen(false)}>
              Full agent page →
            </Link>
          </div>
        </section>
      )}

      <button
        type="button"
        className="bb-agent-fab"
        aria-label={open ? 'Close BijliBuddy agent' : 'Open BijliBuddy agent'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <IconClose size={24} /> : <IconMessage size={24} />}
        <span className="bb-agent-fab-label">Agent</span>
      </button>
    </div>
  );
}
