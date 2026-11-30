import { api } from '@/lib/api';
import type { TermRow } from './review';

export interface TermSummary extends TermRow {
  plan_count: number;
  member_count: number;
}

export interface StartTermInput {
  academic_year: string;
  semester_period: '冬' | '夏';
  confirmation: string;
}

export async function fetchTermManagement(): Promise<TermSummary[]> {
  const { data } = await api.get<TermSummary[]>('/organization/term-management');
  return data;
}

export async function startTerm(input: StartTermInput): Promise<TermSummary> {
  const { data } = await api.post<TermSummary>('/organization/terms/start', input);
  return data;
}
