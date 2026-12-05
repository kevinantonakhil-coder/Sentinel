import { CorrelationScenario, EnrichmentPipeline } from '../types/intelligence';

export const SYNTHETIC_PIPELINES: EnrichmentPipeline[] = [
  {
    id: 'PIPE-01',
    name: 'OCSF Schema Normalizer',
    stage: 'ingestion',
    description:
      'Maps heterogeneous AWS CloudTrail, Okta, Zeek, and EDR JSON fields into unified actor, target, and action attributes.',
    enabled: true,
    processedCount: 14820,
    matchRate: '99.4%',
    targetFields: ['actor.user', 'actor.sourceIp', 'target.host', 'normalizedFields'],
  },
  {
    id: 'PIPE-02',
    name: 'Threat Indicator Auto-Matcher',
    stage: 'enrichment',
    description:
      'Cross-references incoming IPs, domains, hashes, URLs, and user agents against the local Threat Intelligence repository.',
    enabled: true,
    processedCount: 14820,
    matchRate: '4.8%',
    targetFields: ['indicatorMatches', 'severity'],
  },
  {
    id: 'PIPE-03',
    name: 'ASN & Geolocation Context Resolver',
    stage: 'enrichment',
    description:
      'Appends autonomous system numbers, proxy exit indicators, and geographic coordinates to external source IP events.',
    enabled: true,
    processedCount: 6410,
    matchRate: '96.2%',
    targetFields: ['actor.geo', 'normalizedFields.asn'],
  },
  {
    id: 'PIPE-04',
    name: 'Cross-Source Attack Chain Correlator',
    stage: 'correlation',
    description:
      'Links multi-stage identity, endpoint, DNS, and cloud storage events sharing common principals, hosts, or IOCs.',
    enabled: true,
    processedCount: 312,
    matchRate: '2.9%',
    targetFields: ['investigationId', 'ruleId'],
  },
];

export const SYNTHETIC_CORRELATION_SCENARIOS: CorrelationScenario[] = [
  {
    id: 'CORR-01',
    name: 'Cloud Identity Compromise to Restricted Data Access',
    description:
      'Correlates impossible travel SSO authentication with unverified IAM role assumption and bulk cloud storage retrieval.',
    severity: 'critical',
    mitreTactics: ['TA0001 Initial Access', 'TA0004 Privilege Escalation', 'TA0010 Exfiltration'],
    requiredCategories: ['Authentication', 'Cloud IAM', 'Data Access'],
    minMatchedEvents: 2,
  },
  {
    id: 'CORR-02',
    name: 'Endpoint Macro Execution to DNS C2 & Lateral SMB Probe',
    description:
      'Chains encoded script execution on corporate workstations with periodic external DNS TXT queries and east-west SMB attempts.',
    severity: 'high',
    mitreTactics: ['TA0002 Execution', 'TA0011 Command & Control', 'TA0008 Lateral Movement'],
    requiredCategories: ['Endpoint', 'DNS', 'Network'],
    minMatchedEvents: 2,
  },
  {
    id: 'CORR-03',
    name: 'External Credential Spray & OAuth Consent Abuse',
    description:
      'Evaluates perimeter authentication bursts alongside suspicious unverified third-party OAuth permission grants.',
    severity: 'medium',
    mitreTactics: ['TA0006 Credential Access', 'TA0003 Persistence'],
    requiredCategories: ['Authentication', 'Cloud IAM'],
    minMatchedEvents: 2,
  },
];
