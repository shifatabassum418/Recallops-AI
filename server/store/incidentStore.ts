import { INITIAL_INCIDENTS } from '../../src/data/incidents.ts';
import type {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
} from '../../src/types/incident.ts';

/**
 * In-memory incident store initialized with the existing synthetic dataset.
 * Serves as the backend incident ledger while live confirmed incidents are appended.
 */
class IncidentStore {
  private incidents: Incident[] = structuredClone(INITIAL_INCIDENTS);

  list(filters?: {
    severity?: IncidentSeverity;
    status?: IncidentStatus;
    category?: IncidentCategory;
    service?: string;
    q?: string;
  }): Incident[] {
    if (!filters) return this.incidents;
    const query = filters.q?.trim().toLowerCase();
    return this.incidents.filter((inc) => {
      if (filters.severity && inc.severity !== filters.severity) return false;
      if (filters.status && inc.status !== filters.status) return false;
      if (filters.category && inc.category !== filters.category) return false;
      if (filters.service && inc.service !== filters.service) return false;
      if (query) {
        const hay = `${inc.id} ${inc.title} ${inc.description} ${inc.service} ${inc.category} ${inc.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  getById(id: string): Incident | undefined {
    return this.incidents.find((inc) => inc.id === id);
  }

  nextId(): string {
    const numericIds = this.incidents
      .map((i) => Number.parseInt(i.id.replace('INC-', ''), 10))
      .filter((n) => !Number.isNaN(n));
    const maxId = numericIds.length ? Math.max(...numericIds) : 2418;
    return `INC-${maxId + 1}`;
  }

  addConfirmedIncident(incident: Incident): Incident {
    this.incidents = [incident, ...this.incidents];
    return incident;
  }

  updateStatus(id: string, status: IncidentStatus): Incident | null {
    const idx = this.incidents.findIndex((i) => i.id === id);
    if (idx === -1) return null;

    const current = this.incidents[idx];
    const nowIso = new Date().toISOString();
    const isResolved = status === 'Resolved';

    const updated: Incident = {
      ...current,
      status,
      resolvedAt: isResolved ? nowIso : null,
      resolutionMinutes: isResolved
        ? current.resolutionMinutes ??
          (Math.max(12, Math.round((Date.now() - Date.parse(current.createdAt)) / 60000) % 75) ||
            24)
        : null,
      timeline: [
        ...current.timeline,
        {
          timestamp: nowIso,
          actor: 'On-Call SRE',
          action: `Status Changed → ${status}`,
          detail: `Incident transitioned to ${status} via backend API.`,
        },
      ],
    };

    this.incidents[idx] = updated;
    return updated;
  }
}

export const incidentStore = new IncidentStore();
