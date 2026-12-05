import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('SolPool ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[#F7F9F8] p-6 text-[#111C18] dark:bg-[#0A110E] dark:text-[#EDF3F0]">
          <div className="max-w-md rounded-xl border border-[#DCE3DF] bg-white p-6 text-center dark:border-[#1F3029] dark:bg-[#101A16]">
            <h1 className="font-display text-lg font-bold">Something went wrong</h1>
            <p className="mt-2 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
              Please reload the page to continue using SolPool.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
            >
              Reload SolPool
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
