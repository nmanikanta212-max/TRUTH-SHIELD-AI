import React from 'react';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Safely highlights matched suspicious terms inside untrusted user input
 * using React elements only (no raw HTML injection).
 */
export function HighlightedText({
  text,
  terms,
}: {
  text: string;
  terms: string[];
}) {
  const uniqueTerms = Array.from(
    new Set(
      terms
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  ).sort((a, b) => b.length - a.length);

  if (uniqueTerms.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words font-mono">
        {text}
      </p>
    );
  }

  const pattern = new RegExp(`(${uniqueTerms.map(escapeRegex).join('|')})`, 'gi');
  const segments = text.split(pattern);

  return (
    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words font-mono">
      {segments.map((segment, index) => {
        const isMatch = uniqueTerms.some(
          (term) => term.toLowerCase() === segment.toLowerCase()
        );
        if (isMatch) {
          return (
            <mark
              key={index}
              className="rounded px-1 py-0.5 bg-red-500/20 dark:bg-red-500/30 text-red-900 dark:text-red-200 border border-red-500/40 font-semibold"
            >
              {segment}
            </mark>
          );
        }
        return <React.Fragment key={index}>{segment}</React.Fragment>;
      })}
    </p>
  );
}
