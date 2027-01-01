const capabilities = [
  ["Research", "Find, compare, and explain information with sources."],
  ["Create", "Prepare documents, presentations, images, and media."],
  ["Build", "Plan, write, test, and ship software in controlled workspaces."],
  ["Operate", "Coordinate approved tasks across connected tools."],
];

export default function HomePage() {
  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/" aria-label="ALPHA AI home"><span className="brand-mark">A</span> ALPHA<span className="brand-muted">AI</span></a>
        <span className="status"><i /> FOUNDATION BUILD</span>
      </nav>
      <section className="hero">
        <p className="eyebrow">ONE INTELLIGENCE. MANY CAPABILITIES.</p>
        <h1>Your work,<br /><em>amplified.</em></h1>
        <p className="intro">A unified AI workspace for thinking, creating, building, and getting meaningful work done.</p>
        <div className="notice"><span className="pulse" /> The platform foundation is being assembled. AI model connections are not enabled yet.</div>
      </section>
      <section className="capabilities" aria-label="Planned capabilities">
        {capabilities.map(([name, description], index) => (
          <article className="capability" key={name}>
            <span className="number">0{index + 1}</span>
            <h2>{name}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>
      <footer><span>ALPHA AI</span><span>Built for people who build the future.</span></footer>
    </main>
  );
}
