import React from 'react';
import AppLayout from '../components/AppLayout';
import { ErrorBoundary } from '../components/ErrorBoundary';

export default function Page() {
  return (
    <div className="min-h-screen antialiased bg-[#F6F7F3]">
      <ErrorBoundary fallbackTitle="SIGHTFORGE Workspace Error">
        <AppLayout />
      </ErrorBoundary>
    </div>
  );
}
