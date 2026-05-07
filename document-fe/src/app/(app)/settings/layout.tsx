/**
 * Wider, consistent content column for the settings area.
 */
export default function SettingsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className="mx-auto w-full max-w-5xl">{children}</div>;
}
