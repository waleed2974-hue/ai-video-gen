import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export function NotFoundPage() {
  return (
    <div className="animate-enter" data-testid="not-found-page">
      <PageHeader
        eyebrow="Navigation"
        title="Page not found"
        description="The requested workspace page does not exist."
        actions={
          <Link to="/dashboard" className="btn btn-secondary">
            <ArrowLeft className="size-4" />
            Back to dashboard
          </Link>
        }
      />
      <EmptyState
        icon={Compass}
        title="This route is outside the studio"
        description="Use the sidebar to return to the dashboard, create a project, or browse the local library."
        action={
          <Link to="/dashboard" className="btn btn-primary h-9 text-[12px]">
            Open dashboard
          </Link>
        }
      />
    </div>
  );
}
