import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ReelForge renderer error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-8 text-ink">
          <div className="panel max-w-md p-6">
            <span className="flex size-11 items-center justify-center rounded-xl border border-coral/25 bg-coral/10 text-coral">
              <AlertTriangle className="size-5" />
            </span>
            <p className="eyebrow mt-5">Recovery mode</p>
            <h1 className="mt-2 font-display text-xl font-semibold">Something needs a reset.</h1>
            <p className="mt-2 text-[12px] leading-5 text-muted">
              The interface encountered an unexpected error. Your locally saved project data
              remains on this device.
            </p>
            <button
              type="button"
              className="btn btn-primary mt-5"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="size-4" />
              Reload application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
