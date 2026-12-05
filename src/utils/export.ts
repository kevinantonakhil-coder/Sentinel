import { Investigation, SecurityEvent } from '../types/sentinel';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportEventsToJson(events: SecurityEvent[], filename = 'sentinel-events.json') {
  triggerDownload(filename, JSON.stringify(events, null, 2), 'application/json');
}

export function exportEventsToCsv(events: SecurityEvent[], filename = 'sentinel-events.csv') {
  const headers = [
    'id',
    'timestamp',
    'severity',
    'category',
    'source',
    'action',
    'actor_user',
    'actor_ip',
    'target_host',
    'target_resource',
    'outcome',
    'summary',
  ];
  const rows = events.map((e) =>
    [
      e.id,
      e.timestamp,
      e.severity,
      e.category,
      e.source,
      e.action,
      e.actor.user,
      e.actor.sourceIp,
      e.target.host,
      e.target.resource,
      e.outcome,
      e.summary,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  triggerDownload(filename, [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
}

export function exportInvestigationReport(inv: Investigation) {
  const safeCase = inv.caseNumber.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
  triggerDownload(
    `sentinel-${safeCase}-report.json`,
    JSON.stringify(inv, null, 2),
    'application/json',
  );
}
