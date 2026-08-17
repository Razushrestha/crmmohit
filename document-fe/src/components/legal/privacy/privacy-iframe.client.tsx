"use client";

/**
 * Renders the full policy HTML (including the original <style> block) in an isolated frame
 * so global Next/Tailwind styles are not applied to this document.
 */
export function PrivacyIframe({ srcDoc, title = "Privacy Policy" }: { srcDoc: string; title?: string }) {
  return (
    <iframe
      title={title}
      className="bg-[#F8F9FB] h-[100dvh] w-full border-0"
      srcDoc={srcDoc}
    />
  );
}
