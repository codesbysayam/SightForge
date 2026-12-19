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
        className="min-h-[320px] flex items-center justify-center p-6 bg-[#0F141E] text-[#F8FAFC]"
      >
        <div className="w-full max-w-md rounded-[12px] bg-[#171E2C] border border-[rgba(226,232,240,0.16)] p-6 text-center space-y-4 shadow-[0_10px_28px_-12px_rgba(2,6,23,0.55)]">
          <div className="mx-auto w-11 h-11 rounded-[8px] bg-[#F43F5E]/15 border border-[#F43F5E]/40 flex items-center justify-center text-[#FDA4AF]">
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#F8FAFC] tracking-[-0.02em]">
              {this.props.fallbackTitle || 'Something went wrong'}
            </h2>
            <p className="text-xs text-[#CBD5E1] leading-relaxed break-words">
              {this.state.message}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="sf-button sf-button--primary"
            >
              <RefreshCw size={14} />
              <span>Try again</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="sf-button sf-button--secondary"
            >
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
