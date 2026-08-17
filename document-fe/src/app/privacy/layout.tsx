import type { ReactNode } from "react";

export default function PrivacyLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="m-0 min-h-svh p-0">{children}</div>;
}
