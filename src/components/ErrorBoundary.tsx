import { Component, type ErrorInfo, type ReactNode } from 'react';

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
    console.error('Wealth Created UI error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4] px-4">
          <div className="max-w-md rounded-sm border border-[#E5E5E0] bg-white p-8 text-center shadow-xs">
            <h1 className="font-serif text-2xl font-bold text-[#111111]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#5C5C58]">
              An unexpected error occurred while rendering the Wealth Created index.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center rounded-sm bg-[#111111] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#0B7A5C] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
