'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const loggedErrorSignatures = new Set<string>();

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const signature = `${error.name}:${error.message}`;
    if (
      process.env.NODE_ENV === 'development' &&
      !loggedErrorSignatures.has(signature)
    ) {
      loggedErrorSignatures.add(signature);
      console.error('[SIGHTFORGE ErrorBoundary]', error.message, info.componentStack);
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-[320px] flex items-center justify-center p-6 bg-[#F7F7F3] text-[#1B1D1A]"
      >
        <div className="w-full max-w-md rounded-xl bg-white border border-[#D9DCD5] shadow-sm p-6 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-full bg-[#FFF0F3] border border-[#FDA4AF] flex items-center justify-center text-[#9F1239]">
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#1B1D1A]">
              {this.props.fallbackTitle || 'Something went wrong'}
            </h2>
            <p className="text-xs text-[#555B55] leading-relaxed break-words">
              {this.state.message}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E7B900] hover:bg-[#D4A800] text-[#111310] font-semibold text-xs transition-colors cursor-pointer"
            >
              <RefreshCw size={14} />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#F2F3EF] hover:bg-[#E5E8E2] text-[#1B1D1A] font-medium text-xs border border-[#D9DCD5] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
