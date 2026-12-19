import React from 'react';
import AppLayout from '../components/AppLayout';
import ErrorBoundary from '../components/ErrorBoundary';

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0F141E] text-[#F8FAFC] font-sans">
      <ErrorBoundary>
        <AppLayout />
      </ErrorBoundary>
    </main>
  );
}
