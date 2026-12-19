import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#282C20] text-[#F4F4ED]">
      <div className="max-w-md w-full bg-[#323728] border border-[rgba(244,244,237,0.16)] rounded-[9.87px] p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-[7.2px] bg-[#ECD06F]/16 border border-[#ECD06F]/45 text-[#ECD06F] flex items-center justify-center mx-auto font-mono font-bold text-base">
          404
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#F4F4ED]">
            Workspace View Not Found
          </h1>
          <p className="text-sm text-[#DDE1D2] leading-relaxed">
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
