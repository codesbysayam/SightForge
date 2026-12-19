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
        className="min-h-[320px] flex items-center justify-center p-6 bg-[#282C20] text-[#F4F4ED]"
      >
        <div className="w-full max-w-md rounded-[9.87px] bg-[#323728] border border-[rgba(244,244,237,0.16)] p-6 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-[7.2px] bg-[#DF6C4F]/20 border border-[#DF6C4F]/45 flex items-center justify-center text-[#FF9B82]">
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#F4F4ED] tracking-[-0.02em]">
              {this.props.fallbackTitle || 'Something went wrong'}
            </h2>
            <p className="text-xs text-[#DDE1D2] leading-relaxed break-words">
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
