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
  /** Spoken replies on/off (persisted, default ON). */
  voiceEnabled: boolean;
  toggleVoice: () => void;
  /** Speech-to-text (mic) support and state. */
  micSupported: boolean;
  listening: boolean;
  startListening: () => void;
  stopListening: () => void;
}

const GREETED_KEY = 'bb_agent_greeted';
const VOICE_KEY = 'bb_agent_voice';

/** Minimal structural types for the Web Speech API (no lib dependency). */
interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResultLike extends ArrayLike<SpeechRecognitionResultItem> {
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
    | SpeechRecognitionConstructor
    | undefined;
  return typeof ctor === 'function' ? ctor : null;
}

function readVoiceEnabled(): boolean {
  try {
    const v = localStorage.getItem(VOICE_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
}

/** Shared chat logic for the floating widget and the full /agent page. */
export function useAgentChat(autoGreet: boolean): AgentChat {
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(readVoiceEnabled);
  const [listening, setListening] = useState(false);
  const greetedRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalTextRef = useRef('');
  const lastErrorRef = useRef('');
  const triedEnRef = useRef(false);
  const sendRef = useRef<(text?: string) => void>(() => {});

  const voiceSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const micSupported = getSpeechRecognitionCtor() !== null;

  const speak = useCallback(
    (text: string) => {
      if (!voiceSupported) return;
      try {
        const synth = window.speechSynthesis;
        // Cancel anything currently playing so replies never overlap.
        synth.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const voices = synth.getVoices();
        // Prefer an Urdu voice, then Hindi (closest available), then English.
        const pick =
          voices.find((v) => v.lang.toLowerCase().startsWith('ur')) ??
          voices.find((v) => v.lang.toLowerCase() === 'hi-in') ??
          voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
          voices[0];
        if (pick) {
          u.voice = pick;
          u.lang = pick.lang;
        } else {
          u.lang = 'ur-PK';
        }
        u.rate = 1;
        u.onend = () => setSpeaking(false);
        u.onerror = () => setSpeaking(false);
        setSpeaking(true);
        synth.speak(u);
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

  const toggleVoice = useCallback(() => {
    const next = !voiceEnabled;
    try {
      localStorage.setItem(VOICE_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
    if (!next) stopSpeaking();
    setVoiceEnabled(next);
  }, [voiceEnabled, stopSpeaking]);

  const pushReply = useCallback(
    (reply: AgentReply) => {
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
      // Talk back out loud when voice is on — like talking to a brother.
      if (voiceEnabled && voiceSupported) speak(reply.text);
    },
    [voiceEnabled, voiceSupported, speak]
  );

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

  // Keep a ref to the latest send() so the recognition onend handler
  // (created once per listening session) never calls a stale closure.
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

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

  const startRecognition = useCallback((lang: string) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    recognitionRef.current = rec;
    finalTextRef.current = '';
    lastErrorRef.current = '';
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (event) => {
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const first = result[0];
        if (!first) continue;
        if (result.isFinal) finalTextRef.current += first.transcript;
        else interim += first.transcript;
      }
      const shown = (finalTextRef.current + interim).trim();
      if (shown) setInput(shown);
    };
    rec.onerror = (event) => {
      lastErrorRef.current = event?.error ?? '';
    };
    rec.onend = () => {
      recognitionRef.current = null;
      setListening(false);
      const text = finalTextRef.current.trim();
      if (text) {
        sendRef.current(text);
        return;
      }
      // ur-PK is not supported by every browser — retry once in en-US.
      if (
        lastErrorRef.current === 'language-not-supported' &&
        lang === 'ur-PK' &&
        !triedEnRef.current
      ) {
        triedEnRef.current = true;
        startRecognition('en-US');
      }
    };
    try {
      rec.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
    }
  }, []);

  const startListening = useCallback(() => {
    if (recognitionRef.current) return;
    triedEnRef.current = false;
    startRecognition('ur-PK');
  }, [startRecognition]);

  const stopListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      // ignore — onend still fires and cleans up
    }
  }, []);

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

  // Warm the speech-synthesis voice list so speak() can pick Urdu/Hindi
  // as soon as the user asks — getVoices() is empty until voiceschanged
  // fires in some browsers.
  useEffect(() => {
    if (!voiceSupported) return;
    try {
      window.speechSynthesis.getVoices();
      const warm = () => window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener('voiceschanged', warm);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', warm);
    } catch {
      return undefined;
    }
  }, [voiceSupported]);

  useEffect(
    () => () => {
      const rec = recognitionRef.current;
      if (rec) {
        try {
          rec.abort();
        } catch {
          // ignore
        }
      }
      stopSpeaking();
    },
    [stopSpeaking]
  );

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
    voiceEnabled,
    toggleVoice,
    micSupported,
    listening,
    startListening,
    stopListening,
  };
}
