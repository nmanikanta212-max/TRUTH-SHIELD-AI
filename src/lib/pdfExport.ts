import { jsPDF } from 'jspdf';
import type { ScanResult } from '../types';

export function exportScanResultPdf(result: ScanResult): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 48;
    }
  };

  // Header bar
  doc.setFillColor(11, 17, 32);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setFontSize(13);
  doc.text('AI-POWERED SCAM AND FAKE NEWS DETECTION SYSTEM — Report', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated: ${new Date(result.created_at).toLocaleString()}   |   Module: ${result.scan_type.toUpperCase()}   |   Mode: ${
      result.is_illustrative
        ? 'Illustrative Example'
        : result.demo_mode
          ? 'Demo Mode (Rule-Based)'
          : 'Hybrid AI + Rules'
    }`,
    margin,
    60
  );

  y = 112;

  // Risk Score Summary Block
  const statusRgb: Record<string, [number, number, number]> = {
    GREEN: [22, 163, 74],
    YELLOW: [202, 138, 4],
    ORANGE: [234, 88, 12],
    RED: [220, 38, 38],
  };
  const [r, g, b] = statusRgb[result.status_color] ?? [37, 99, 235];

  const infoMaxWidth = maxWidth - 170;
  const catLines = doc.splitTextToSize(`Category: ${result.category}  |  Confidence: ${result.confidence}%`, infoMaxWidth);
  const descLines = doc.splitTextToSize(result.status_description, infoMaxWidth);
  const boxHeight = Math.max(76, 36 + catLines.length * 13 + descLines.length * 13 + 12);

  doc.setDrawColor(r, g, b);
  doc.setLineWidth(1.5);
  doc.roundedRect(margin, y, maxWidth, boxHeight, 6, 6, 'S');

  doc.setTextColor(r, g, b);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(`${result.risk_score}/100`, margin + 16, y + 34);
  doc.setFontSize(10);
  doc.text(`${result.risk_level} RISK (${result.status_color})`, margin + 16, y + 54);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text(`Verdict: ${result.verdict.replace('_', ' ')}`, margin + 155, y + 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(catLines, margin + 155, y + 44);
  doc.text(descLines, margin + 155, y + 44 + catLines.length * 13 + 4);

  y += boxHeight + 24;

  const writeSection = (title: string, body: string | string[]) => {
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);

    if (Array.isArray(body)) {
      if (body.length === 0) {
        doc.text('No specific red flags recorded.', margin, y);
        y += 18;
      } else {
        for (const item of body) {
          const lines = doc.splitTextToSize(`• ${item}`, maxWidth);
          ensureSpace(lines.length * 14 + 6);
          doc.text(lines, margin, y);
          y += lines.length * 14 + 4;
        }
      }
    } else {
      const lines = doc.splitTextToSize(body, maxWidth);
      ensureSpace(lines.length * 14 + 10);
      doc.text(lines, margin, y);
      y += lines.length * 14 + 10;
    }
    y += 8;
  };

  writeSection('Summary', result.summary);
  writeSection('Why This Was Flagged (Red Flags)', result.red_flags);
  writeSection('Plain-Language Explanation', result.explanation);
  writeSection('Recommended Action', result.recommended_action);
  writeSection('Analyzed Input', result.original_input.slice(0, 1200));

  if (
    result.web_verification &&
    (result.web_verification.link_authenticity !== 'NOT_APPLICABLE' ||
      (result.web_verification.news_verification_verdict &&
        result.web_verification.news_verification_verdict !== 'NOT_APPLICABLE'))
  ) {
    const wv = result.web_verification;
    const lines: string[] = [];
    if (wv.news_verification_verdict && wv.news_verification_verdict !== 'NOT_APPLICABLE') {
      lines.push(
        `Google News Verification: ${wv.news_verification_verdict.replace(/_/g, ' ')} (${wv.google_news_hits ?? 0} article(s), ${wv.trusted_outlet_hits ?? 0} trusted, ${wv.fact_check_hits ?? 0} fact-check)`
      );
    }
    if (wv.search_query) {
      lines.push(`Google Search Query: "${wv.search_query}"`);
    }
    if (wv.link_authenticity !== 'NOT_APPLICABLE') {
      lines.push(`Link Authenticity: ${wv.link_authenticity.replace(/_/g, ' ')}`);
      lines.push(
        `Organization: ${wv.claimed_entity ?? 'N/A'} | Official Domain: ${wv.official_domain ?? 'N/A'} | Submitted: ${wv.submitted_domain ?? 'N/A'}`
      );
    }
    lines.push(wv.summary);
    writeSection('Live Google Search, News & Official Verification', lines);
  }

  if (result.otp_forensics && result.otp_forensics.is_otp_or_bank_message) {
    writeSection('Bank OTP Forensic Inspection', [
      `Verdict: ${result.otp_forensics.authenticity_verdict.replace(/_/g, ' ')}`,
      `Sender Checked: ${result.otp_forensics.sender_id_checked ?? 'Not provided'}`,
      ...result.otp_forensics.detail_checks.map((c) => `[${c.status}] ${c.label}: ${c.detail}`),
    ]);
  }

  if (result.url_report) {
    writeSection('Server-Side URL Technical Details', [
      `Normalized URL: ${result.url_report.normalized_url}`,
      `Host: ${result.url_report.hostname} | HTTPS: ${result.url_report.uses_https ? 'Yes' : 'No'} | TLS Valid: ${result.url_report.tls_valid === true ? 'Yes' : result.url_report.tls_valid === false ? 'No' : 'Unknown'}`,
      `Lookalike Brand Check: ${result.url_report.lookalike_brand ?? 'None detected'}`,
      `Redirect Hops: ${result.url_report.redirect_chain.length}`,
    ]);
  }

  ensureSpace(60);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const disclaimerLines = doc.splitTextToSize(
    `${result.disclaimer} India Cyber Crime Helpline: 1930 | https://cybercrime.gov.in`,
    maxWidth
  );
  doc.text(disclaimerLines, margin, y);

  const safeSlug = result.scan_type + '-' + result.id.slice(0, 8);
  doc.save(`truth-shield-report-${safeSlug}.pdf`);
}
