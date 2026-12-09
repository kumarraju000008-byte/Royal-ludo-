import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#1B120E] p-6 text-center text-[#FAF4E6]">
          <h2 style={{ fontFamily: 'var(--font-display)' }} className="text-xl font-bold">
            Connection Interrupted
          </h2>
          <p className="max-w-sm text-xs text-[#CBB99C]">
            Unable to sync online chat right now. Please try again.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="h-9 rounded-lg bg-[#E5B94C] px-4 text-xs font-bold text-[#1A110B]"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
