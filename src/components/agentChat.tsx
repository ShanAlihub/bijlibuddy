import { useCallback, useEffect, useRef, useState } from 'react';
import { AGENT_AUTO_PROMPT, getAgentReply, type AgentReply } from '../lib/agent';
import { loadStore } from '../lib/store';

export interface AgentMessage {
  id: string;
  from: 'agent' | 'user';
  text: string;
  source?: string;
  suggestion?: string;
}

export interface AgentChat {
  messages: AgentMessage[];
  input: string;
  setInput: (v: string) => void;
  send: (text?: string) => void;
  sendUnits: (units: number, category: 'protected' | 'unprotected') => void;
  speaking: boolean;
  speak: (text: string) => void;
  stopSpeaking: () => void;
  voiceSupported: boolean;
}

const GREETED_KEY = 'bb_agent_greeted';

/** Shared chat logic for the floating widget and the full /agent page. */
export function useAgentChat(autoGreet: boolean): AgentChat {
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const greetedRef = useRef(false);

  const voiceSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const speak = useCallback(
    (text: string) => {
      if (!voiceSupported) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ur-PK';
        u.onend = () => setSpeaking(false);
        u.onerror = () => setSpeaking(false);
        setSpeaking(true);
        window.speechSynthesis.speak(u);
      } catch {
        setSpeaking(false);
      }
    },
    [voiceSupported]
  );

  const stopSpeaking = useCallback(() => {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    setSpeaking(false);
  }, []);

  const pushReply = useCallback((reply: AgentReply) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}-${prev.length}`,
        from: 'agent',
        text: reply.text,
        source: reply.source,
        suggestion: reply.suggestion,
      },
    ]);
  }, []);

  const send = useCallback(
    (text?: string) => {
      const value = (text ?? input).trim();
      if (!value) return;
      setInput('');
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}-${prev.length}`, from: 'user', text: value },
      ]);
      pushReply(getAgentReply(value, loadStore()));
    },
    [input, pushReply]
  );

  const sendUnits = useCallback(
    (units: number, category: 'protected' | 'unprotected') => {
      const label = `Mera bill ${units} units ka kitna hoga? (${category})`;
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}-${prev.length}`, from: 'user', text: label },
      ]);
      pushReply(
        getAgentReply(`Mera bill ${units} units ka kitna hoga?`, loadStore())
      );
    },
    [pushReply]
  );

  useEffect(() => {
    if (!autoGreet || greetedRef.current) return;
    greetedRef.current = true;
    let seen = false;
    try {
      seen = sessionStorage.getItem(GREETED_KEY) === '1';
    } catch {
      seen = false;
    }
    const delay = seen ? 800 : 5000;
    const t = window.setTimeout(() => {
      setMessages((prev) =>
        prev.length === 0
          ? [{ id: 'greet', from: 'agent', text: AGENT_AUTO_PROMPT, source: 'BijliBuddy Agent' }]
          : prev
      );
      try {
        sessionStorage.setItem(GREETED_KEY, '1');
      } catch {
        // ignore
      }
    }, delay);
    return () => window.clearTimeout(t);
  }, [autoGreet]);

  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  return {
    messages,
    input,
    setInput,
    send,
    sendUnits,
    speaking,
    speak,
    stopSpeaking,
    voiceSupported,
  };
}
