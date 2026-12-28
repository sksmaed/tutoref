import { api } from '@/lib/api';
import type { TermRow } from './review';

export interface TermSummary extends TermRow {
  next_label: string;
  exists: boolean;
  pending: boolean;
  standards: ('initial'|'final')[];
}

export interface StartTermInput {
  source_id: string;
  confirmation: string;
}

export async function fetchTermManagement(): Promise<TermSummary[]> {
  const { data } = await api.get<TermSummary[]>('/organization/term-management');
  return data;
}

export async function startTerm(input: StartTermInput): Promise<TermRow> {
  const { data } = await api.post<TermRow>('/organization/terms/start', input);
  return data;
}
