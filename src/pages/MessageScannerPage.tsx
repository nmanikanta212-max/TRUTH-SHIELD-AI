import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, MessageSquareWarning, Mic, MicOff, Shield, Trash2 } from 'lucide-react';
import { ScanningOverlay } from '../components/ScanningOverlay';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

interface SampleItem {
  label: string;
  tag: string;
  senderId?: string;
  text: string;
}

const SAMPLE_MESSAGES: SampleItem[] = [
  {
    label: 'Genuine Bank Server OTP (SBI)',
    tag: 'Official DLT',
    senderId: 'AX-SBIINB-S',
    text: 'Dear Customer, 482910 is your OTP for UPI transaction of Rs. 1,250.00 on A/c XX4821. Valid for 10 mins. Do not share this OTP with anyone. - SBI',
  },
  {
    label: 'Fake Bank OTP Scam (Mobile #)',
    tag: 'Fake / Spam',
    senderId: '+91 9876543210',
    text: 'URGENT: Your SBI KYC is suspended! Your account will be blocked in 2 hours. Click http://sbi-kyc-update.xyz immediately and share your OTP or call 9876543210 to cancel.',
  },
  {
    label: 'Bank KYC Alert (తెలుగు)',
    tag: 'Telugu Scam',
    senderId: '+91 9123456789',
    text: 'అత్యవసరం! మీ బ్యాంక్ ఖాతా కేవైసీ గడువు ముగిసింది. 2 గంటల్లో మీ ఖాతా బ్లాక్ అవుతుంది. వెంటనే ఈ లింక్ ఓపెన్ చేసి మీ ఓటీపీ మరియు పిన్ నంబర్ అప్‌డేట్ చేయండి: http://sbi-kyc-update.xyz',
  },
  {
    label: 'Lottery OTP Scam (EN)',
    tag: 'High Risk',
    text: 'Congratulations! You won ₹25,00,000 in the National Lucky Draw. Click http://claim-prize-now.xyz immediately and share your bank OTP to release your prize within 30 minutes!',
  },
  {
    label: 'Fake Part-Time Job',
    tag: 'Task Fraud',
    text: 'Dear User, Work from home and earn ₹4,500 daily just by liking YouTube videos on Telegram! No experience needed. Pay ₹500 registration fee to unlock VIP task earnings immediately.',
  },
  {
    label: 'Benign Everyday Message',
    tag: 'Low Risk',
    text: 'Hey, are we still meeting at 5 PM near the library coffee shop to review our presentation slides?',
  },
];

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function MessageScannerPage() {
  const { t, lang, saveHistoryConsent, setSaveHistoryConsent, setLastResult } = useApp();
  const navigate = useNavigate();

  const [text, setText] = useState('');
  const [senderId, setSenderId] = useState('');
  const [voiceLang, setVoiceLang] = useState<'en-IN' | 'te-IN'>(lang === 'te' ? 'te-IN' : 'en-IN');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setVoiceLang(lang === 'te' ? 'te-IN' : 'en-IN');
  }, [lang]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors on unmount
      }
    };
  }, []);

  const toggleVoice = () => {
    setVoiceError(null);
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!SpeechCtor) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome or Edge, or paste your message directly.');
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = voiceLang;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript ?? '';
      }
      if (transcript.trim()) {
        setText((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
      }
    };
    recognition.onerror = () => {
      setVoiceError('Could not capture audio. Check microphone permission and try again.');
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2) {
      setError('Please enter or dictate a message to analyze.');
      return;
    }
    setError(null);
    setScanning(true);
    try {
      const result = await api.analyzeMessage(text, saveHistoryConsent, senderId);
      setLastResult(result);
      navigate('/results');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete analysis.');
      setScanning(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2.5 text-blue-600 dark:text-blue-400 text-sm font-semibold">
          <MessageSquareWarning className="w-5 h-5" />
          <span>Module A · Message & Bank OTP Forensic Protection</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t('messageScannerTitle')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t('messageScannerSubtitle')} Includes microscopic Bank OTP authenticity checks (TRAI DLT sender headers, embedded links, callback numbers, and live web verification).
        </p>
      </div>

      {scanning ? (
        <ScanningOverlay scanType="message" title={t('scanningTitle')} />
      ) : (
        <form
          onSubmit={handleScan}
          className="rounded-2xl border border-blue-500/30 bg-white dark:bg-[#0B1120] p-5 sm:p-6 space-y-5"
        >
          {/* Optional SMS Sender ID / DLT Header Input for Bank OTP Verification */}
          <div className="space-y-1.5">
            <label
              htmlFor="sender-id-input"
              className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2"
            >
              <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>SMS Sender ID / Phone Number (Optional — for Direct Bank OTP Verification)</span>
            </label>
            <input
              id="sender-id-input"
              type="text"
              maxLength={40}
              value={senderId}
              onChange={(e) => setSenderId(e.target.value)}
              placeholder="e.g. AX-SBIINB-S, VM-HDFCBK, or +91 9876543210"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-4 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Genuine bank server OTPs use regulated 6-character TRAI DLT headers (like <span className="font-mono">AX-SBIINB-S</span> or <span className="font-mono">VM-HDFCBK</span>) — never a 10-digit personal mobile number.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="message-input" className="text-sm font-semibold text-slate-900 dark:text-white">
              Message / OTP SMS Content
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Voice input language"
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as 'en-IN' | 'te-IN')}
                className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 text-slate-700 dark:text-slate-200"
              >
                <option value="en-IN">Voice: English (IN)</option>
                <option value="te-IN">Voice: తెలుగు (Telugu)</option>
              </select>

              <button
                type="button"
                onClick={toggleVoice}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  listening
                    ? 'border-red-500 bg-red-600 text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{listening ? t('voiceStop') : t('voiceStart')}</span>
              </button>

              {(text || senderId) && (
                <button
                  type="button"
                  onClick={() => {
                    setText('');
                    setSenderId('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <textarea
            id="message-input"
            rows={6}
            maxLength={6000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste bank OTP SMS, WhatsApp forward, UPI request, job offer, or Telugu message here..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveHistoryConsent}
                onChange={(e) => setSaveHistoryConsent(e.target.checked)}
                className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
              />
              <span>Save this scan to History (phone numbers, emails, and IDs masked automatically)</span>
            </label>
            <span className="font-mono tabular-nums">{text.length} / 6,000</span>
          </div>

          {voiceError && (
            <p role="alert" className="text-xs text-amber-600 dark:text-amber-400 font-medium">
              {voiceError}
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {error}
            </p>
          )}

          <div className="pt-1 flex flex-wrap items-center justify-between gap-4">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Shield className="w-4 h-4" />
              <span>{t('scanButton')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Sample Test Messages */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
          {t('sampleHeader')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SAMPLE_MESSAGES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setText(sample.text);
                setSenderId(sample.senderId ?? '');
                setError(null);
              }}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] hover:border-blue-500/60 p-4 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">{sample.label}</span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {sample.senderId ? sample.senderId : sample.tag}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {sample.text}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
