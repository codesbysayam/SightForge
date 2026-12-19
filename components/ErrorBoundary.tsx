'use client';

import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isRateLimited: boolean;
  cooldownActive: boolean;
}

const RETRY_COOLDOWN_MS = 2000;
const loggedErrorSignatures = new Set<string>();

function detectRateLimit(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('rate exceeded') ||
    lower.includes('rate limit') ||
    lower.includes('429') ||
    lower.includes('quota')
  );
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  private lastActionAt = 0;
  private cooldownTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isRateLimited: false,
      cooldownActive: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const msg = error?.message || 'An unexpected application error occurred.';
    return {
      hasError: true,
      message: msg,
      isRateLimited: detectRateLimit(msg),
      cooldownActive: false,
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

  componentWillUnmount(): void {
    if (this.cooldownTimer) {
      clearTimeout(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  private triggerCooldown(): boolean {
    const now = Date.now();
    if (now - this.lastActionAt < RETRY_COOLDOWN_MS) {
      return false;
    }
    this.lastActionAt = now;
    this.setState({ cooldownActive: true });
    if (this.cooldownTimer) {
      clearTimeout(this.cooldownTimer);
    }
    this.cooldownTimer = setTimeout(() => {
      this.cooldownTimer = null;
      this.setState((prev) =>
        prev.cooldownActive ? { ...prev, cooldownActive: false } : prev
      );
    }, RETRY_COOLDOWN_MS);
    return true;
  }

  private handleReset = (): void => {
    if (!this.triggerCooldown()) return;
    this.setState({
      hasError: false,
      message: '',
      isRateLimited: false,
      cooldownActive: false,
    });
  };

  private handleReload = (): void => {
    if (!this.triggerCooldown()) return;
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-[320px] flex items-center justify-center p-6 bg-[#0F141E] text-[#F8FAFC] font-sans"
      >
        <div className="w-full max-w-md rounded-[12px] bg-[#171E2C] border border-[rgba(226,232,240,0.16)] p-6 text-center space-y-4 shadow-[0_10px_28px_-12px_rgba(2,6,23,0.55)]">
          <div className="mx-auto w-11 h-11 rounded-[10px] bg-[#F43F5E]/15 border border-[#F43F5E]/40 flex items-center justify-center text-[#FDA4AF]">
            <AlertTriangle size={20} />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#F8FAFC] tracking-[-0.02em]">
              {this.state.isRateLimited
                ? 'Request limit reached'
                : this.props.fallbackTitle || 'Something went wrong'}
            </h2>
            <p className="text-xs text-[#94A3B8] leading-relaxed break-words">
              {this.state.isRateLimited
                ? 'Too many requests were sent in a short window. Pause repeated retries for a moment, then try again or reload the page.'
                : this.state.message}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              disabled={this.state.cooldownActive}
              className="sf-button sf-button--primary px-4 py-2 text-xs"
            >
              <RefreshCw size={14} />
              <span>Try again</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              disabled={this.state.cooldownActive}
              className="sf-button sf-button--secondary px-4 py-2 text-xs"
            >
              <RotateCcw size={14} />
              <span>Reload page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
