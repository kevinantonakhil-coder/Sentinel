export interface EnrichmentPipeline {
  id: string;
  name: string;
  stage: 'ingestion' | 'enrichment' | 'correlation';
  description: string;
  enabled: boolean;
  processedCount: number;
  matchRate: string;
  targetFields: string[];
}

export interface CorrelationScenario {
  id: string;
  name: string;
  description: string;
  severity: 'critical' | 'high' | 'medium';
  mitreTactics: string[];
  requiredCategories: string[];
  minMatchedEvents: number;
}

export interface CorrelationFinding {
  id: string;
  scenarioId: string;
  scenarioName: string;
  severity: 'critical' | 'high' | 'medium';
  confidence: 'high' | 'medium';
  matchedEventIds: string[];
  matchedIndicatorIds: string[];
  sharedActors: string[];
  sharedHosts: string[];
  summary: string;
  detectedAt: string;
}
