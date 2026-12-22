import React, { useEffect, useState } from 'react';
import { Download, Smartphone, Link } from 'lucide-react';
import QRCode from 'qrcode';

export const PublicGrievanceQRPage: React.FC = () => {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(true);
  const [grievanceUrl, setGrievanceUrl] = useState<string>('');

  useEffect(() => {
    const generate = async () => {
      try {
        setGenerating(true);
        const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
        const url = `${origin}/public/grievance`;
        setGrievanceUrl(url);
        const dataUrl = await QRCode.toDataURL(url, {
          width: 400,
          margin: 2,
          color: {
            dark: '#063626',
            light: '#FFFFFF',
          },
        });
        setQrDataUrl(dataUrl);
      } catch {
        setQrDataUrl(null);
      } finally {
        setGenerating(false);
      }
    };
    generate();
  }, []);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.download = 'grievance-qr-code.png';
    link.href = qrDataUrl;
    link.click();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F4F6]">
      <header className="bg-[#063626] text-white px-4 py-3 shadow-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-[16px] font-bold leading-tight">Generate Grievance QR Code</h1>
              <p className="text-[12px] text-[#CBD5E1]">Scan with a mobile phone to open the grievance form.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              window.location.href = '/';
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
            title="Back to portal"
          >
            <Link className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
        <div className="bg-white border border-[#CBD5E1] rounded-xl p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="text-[15px] font-bold text-[#063626] mb-2">
              Grievance Form QR Code
            </h2>
            <p className="text-[13px] text-slate-600 mb-3">
              Scan this QR code with any mobile phone camera. It opens the grievance submission form directly &mdash; no login required.
            </p>
            <p className="text-[12px] font-semibold text-[#DC2626] mb-4">
              {`Scan panna form page varala. Login page varathu, form page varanum.`}
            </p>
            <div className="flex flex-col items-center justify-center gap-4">
              {generating ? (
                <div className="flex h-48 w-48 items-center justify-center rounded-xl border-2 border-[#E2E8F0] bg-[#F8FAFC]">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-3 border-[#063626]" />
                </div>
              ) : qrDataUrl ? (
                <div className="relative inline-block">
                  <img
                    src={qrDataUrl}
                    alt="Grievance QR Code"
                    className="w-64 h-64 rounded-xl border border-[#CBD5E1] bg-white shadow-sm"
                    decoding="async"
                  />
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#063626] text-white shadow-lg transition hover:bg-[#0A3C2D]"
                    title="Download QR Code"
                  >
                    <Download className="h-5 w-5" />
                  </button>
                </div>
              ) : (
                <div className="flex h-48 w-48 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-slate-500">
                  <span className="text-[13px]">Unable to generate QR code</span>
                </div>
              )}
              <p className="text-[12px] text-slate-500 font-mono truncate max-w-xs">
                {grievanceUrl}
              </p>
            </div>
          </div>

          <div className="bg-[#F3F8F5] border border-[#CBD5E1] rounded-lg p-4">
            <h3 className="text-[13px] font-bold text-[#063626] mb-2">How it works</h3>
            <ul className="text-[12px] text-slate-600 space-y-1 list-disc pl-5">
              <li>Open camera on any mobile phone.</li>
              <li>Point at the QR code above.</li>
              <li>Tap the link to open the grievance form.</li>
              <li>Fill and submit &mdash; no sign-in required.</li>
            </ul>
          </div>
        </div>
      </main>

      <footer className="bg-[#063626] text-white px-4 py-3">
        <div className="max-w-6xl mx-auto text-[12px] text-[#CBD5E1] text-center">
          SUSTAIN 360 ESG Social &bull; Public Grievance QR Code
        </div>
      </footer>
    </div>
  );
};

export default PublicGrievanceQRPage;
