import React, { useState } from 'react';
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Globe2,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';

interface EsgFooterProps {
  onNotify: (msg: string) => void;
}

export const EsgFooter: React.FC<EsgFooterProps> = ({ onNotify }) => {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) {
      onNotify('Please enter a valid work email for the ESG Digest.');
      return;
    }
    setSubscribed(true);
    setNewsletterEmail('');
    onNotify('Subscribed to the SUSTAIN 360 Weekly CSRD & Net-Zero Intelligence Digest.');
  };

  return (
    <footer className="relative overflow-hidden border-t border-[#083024] bg-[#0A3C2D] text-emerald-50/85">
      <div className="pointer-events-none absolute -left-24 top-0 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl" />

      <div className="relative w-full px-6 pb-10 pt-14">
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
          {/* Contact Us Column */}
          <div className="max-w-md space-y-4">
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 sm:text-sm">
                Contact Us
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400 sm:text-sm">
                Connect with our ESG advisory and platform support team for onboarding, sustainability reporting, and enterprise partnerships.
              </p>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <a
                href="mailto:amanikandandev@gmail.com"
                className="flex items-center gap-2.5 text-slate-200 transition hover:text-emerald-300"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                  <Mail className="h-4 w-4" />
                </span>
                <span>amanikandandev@gmail.com</span>
              </a>

              <a
                href="tel:+918838756475"
                className="flex items-center gap-2.5 text-slate-200 transition hover:text-emerald-300"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
                  <Phone className="h-4 w-4" />
                </span>
                <span>+91 8838756475</span>
              </a>

              <div className="flex items-center gap-2.5 text-slate-200">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-teal-400/30 bg-teal-400/10 text-teal-300">
                  <MapPin className="h-4 w-4" />
                </span>
                <span>Chennai &amp; Bengaluru, India · Global ESG Desk</span>
              </div>

              <div className="flex items-center gap-2.5 text-slate-200">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-300/30 bg-emerald-300/10 text-emerald-200">
                  <Clock className="h-4 w-4" />
                </span>
                <span>Mon – Sat, 9:00 AM – 7:00 PM IST</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href="mailto:amanikandandev@gmail.com?subject=SUSTAIN%20360%20ESG%20Advisory%20Inquiry"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Email Advisory
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText('amanikandandev@gmail.com').catch(() => {});
                    onNotify('Contact copied: amanikandandev@gmail.com · 8838756475');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-white/40 hover:bg-white/15"
                >
                  <Globe2 className="h-3.5 w-3.5 text-emerald-300" />
                  Copy Contact Info
                </button>
              </div>
            </div>
          </div>

          {/* Newsletter & Global Presence */}
          <div className="w-full max-w-md">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white sm:text-sm">
              ESG Regulatory Digest
            </h4>
            <p className="mt-2.5 text-xs text-slate-400 sm:text-sm">
              Monthly executive briefings on CSRD timelines, Scope 3 decarbonization, and governance assurance.
            </p>

            {subscribed ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                You are subscribed to the SUSTAIN 360 Digest.
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="mt-4 flex gap-2">
                <div className="relative flex-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="sustainability@company.com"
                    className="w-full rounded-xl border border-white/20 bg-white/10 py-2.5 pl-9 pr-3 text-xs text-white placeholder-emerald-100/60 outline-none transition focus:border-emerald-400 sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 sm:text-sm"
                >
                  Subscribe
                </button>
              </form>
            )}

            <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>San Francisco · London · Bengaluru · Singapore</span>
            </div>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <div>
            © {new Date().getFullYear()} SUSTAIN 360 Inc. Committed to transparent climate and governance accountability.
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {['Privacy Policy', 'Terms of Service', 'Data Ethics Charter', 'Cookie Preferences'].map(
              (item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => onNotify(`${item}: Governed under SUSTAIN 360 ISO 27001 & GDPR standards.`)}
                  className="transition hover:text-slate-300"
                >
                  {item}
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};
