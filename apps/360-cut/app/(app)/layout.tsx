export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="topbar">
        <a href="/studio" className="brand">
          360<span>cut</span>
        </a>
        <a href="/client/new" className="btn small primary noprint">+ לקוח חדש</a>
      </header>
      <main className="wrap">{children}</main>
    </>
  );
}
