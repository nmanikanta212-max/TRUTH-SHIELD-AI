import React, { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Flag, MessageSquare, Send, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';

interface LocationState {
  reportContent?: string;
  reportType?: 'message' | 'url' | 'news' | 'other';
}

export function ContactPage() {
  const { t } = useApp();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const state = (location.state as LocationState | null) ?? null;

  const initialTab = searchParams.get('tab') === 'report' || state?.reportContent ? 'report' : 'feedback';
  const [activeTab, setActiveTab] = useState<'report' | 'feedback'>(initialTab);

  // Report Form State
  const [contentType, setContentType] = useState<'message' | 'url' | 'news' | 'other'>(
    state?.reportType || 'message'
  );
  const [reportContent, setReportContent] = useState(state?.reportContent || '');
  const [sourceChannel, setSourceChannel] = useState('WhatsApp / SMS');
  const [reason, setReason] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSuccess, setReportSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get('tab') === 'report' || state?.reportContent) {
      setActiveTab('report');
    }
    if (state?.reportContent) {
      setReportContent(state.reportContent);
    }
    if (state?.reportType) {
      setContentType(state.reportType);
    }
  }, [searchParams, state?.reportContent, state?.reportType]);

  // Feedback Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    setReportSuccess(null);
    if (reportContent.trim().length < 5) {
      setReportError('Please paste the suspicious message, link, or claim.');
      return;
    }
    if (reason.trim().length < 3) {
      setReportError('Please briefly explain why this content seems suspicious.');
      return;
    }
    setReportBusy(true);
    try {
      const res = await api.submitReport({
        content_type: contentType,
        content: reportContent,
        reason,
        source_channel: sourceChannel,
      });
      setReportSuccess(`${res.message} Reference ID: ${res.report_id.slice(0, 8)}`);
      setReportContent('');
      setReason('');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setReportBusy(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);
    if (name.trim().length < 2) {
      setFeedbackError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFeedbackError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 5) {
      setFeedbackError('Please write a short feedback message.');
      return;
    }
    setFeedbackBusy(true);
    try {
      const res = await api.submitFeedback({ name, email, rating, message });
      setFeedbackSuccess(`${res.message} Reference ID: ${res.feedback_id.slice(0, 8)}`);
      setName('');
      setEmail('');
      setRating(5);
      setMessage('');
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to save feedback.');
    } finally {
      setFeedbackBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t('contactTitle')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Submit suspicious scam patterns to help improve detection rules, or send product feedback directly to our database. Personal contact numbers and emails are automatically masked.
        </p>
      </div>

      {/* Segmented Tab Switcher */}
      <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('report')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'report'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Flag className="w-4 h-4 text-red-500" />
          <span>Report Suspicious Content</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('feedback')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'feedback'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-blue-500" />
          <span>Contact & Feedback</span>
        </button>
      </div>

      {activeTab === 'report' ? (
        <form
          onSubmit={handleReportSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="report-type" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Content Type
              </label>
              <select
                id="report-type"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as 'message' | 'url' | 'news' | 'other')}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="message">Scam SMS / WhatsApp Message</option>
                <option value="url">Phishing / Malicious URL</option>
                <option value="news">Fake News / Viral Rumor</option>
                <option value="other">Other Fraud Attempt</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="report-channel" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Where did you receive it?
              </label>
              <input
                id="report-channel"
                type="text"
                maxLength={120}
                value={sourceChannel}
                onChange={(e) => setSourceChannel(e.target.value)}
                placeholder="WhatsApp, SMS, Telegram, Email..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-content" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Suspicious Text, URL, or Claim
            </label>
            <textarea
              id="report-content"
              rows={4}
              maxLength={5000}
              value={reportContent}
              onChange={(e) => setReportContent(e.target.value)}
              placeholder="Paste the suspicious message or link here (phone numbers & account numbers will be masked automatically)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-3.5 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-reason" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Why is this suspicious?
            </label>
            <textarea
              id="report-reason"
              rows={3}
              maxLength={1500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Example: Impersonated SBI KYC department and asked for my OTP..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-3.5 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          {reportError && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {reportError}
            </p>
          )}

          {reportSuccess && (
            <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{reportSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={reportBusy}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 transition-colors"
          >
            <Flag className="w-4 h-4" />
            <span>{reportBusy ? 'Submitting...' : 'Submit Suspicious Content Report'}</span>
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleFeedbackSubmit}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="fb-name" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Your Name
              </label>
              <input
                id="fb-name"
                type="text"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Sharma"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="fb-email" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                id="fb-email"
                type="email"
                maxLength={180}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              How helpful was AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM?
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  aria-label={`Rate ${num} out of 5`}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Star
                    className={`w-5 h-5 ${
                      num <= rating
                        ? 'text-amber-500 fill-amber-500'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {rating} / 5
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fb-message" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Message or Feature Suggestion
            </label>
            <textarea
              id="fb-message"
              rows={4}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share your experience, false-positive feedback, or suggestions..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-3.5 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          {feedbackError && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
              {feedbackError}
            </p>
          )}

          {feedbackSuccess && (
            <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{feedbackSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={feedbackBusy}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{feedbackBusy ? 'Saving...' : 'Send Feedback'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
