import React from 'react';
import AppLayout from '../components/AppLayout';
import { ErrorBoundary } from '../components/ErrorBoundary';

export default function Page() {
  return (
    <div className="min-h-screen antialiased bg-[#282C20] text-[#F4F4ED]">
      <ErrorBoundary fallbackTitle="SIGHTFORGE Workspace Error">
        <AppLayout />
      </ErrorBoundary>
    </div>
  );
}
