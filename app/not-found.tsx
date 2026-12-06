import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#F7F7F3] text-[#1B1D1A]">
      <div className="max-w-md w-full bg-white border border-[#D9DCD5] rounded-2xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-[#FFF9E8] border border-[#E7B900]/45 text-[#7A5B00] flex items-center justify-center mx-auto font-mono font-bold text-base">
          404
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-[#1B1D1A]">
            Workspace View Not Found
          </h1>
          <p className="text-sm text-[#555B55] leading-relaxed">
            The requested camera channel, telemetry route, or workspace page does not exist or
            has moved.
          </p>
        </div>
        <div className="pt-2">
          <Link href="/" className="sf-btn-primary">
            Return to Live Cameras
          </Link>
        </div>
      </div>
    </main>
  );
}
