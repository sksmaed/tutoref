'use client';
import { use } from 'react';
import WorkflowWorkspace from '@/features/review-tasks/WorkflowWorkspace';
export default function ReviewWorkspacePage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = use(params);
  return <WorkflowWorkspace jobId={jobId} />;
}
