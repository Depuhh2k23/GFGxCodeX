import Link from 'next/link';

export default function Home() {
  return (
    <section className="hero">
      <div className="mark" aria-hidden="true">✦</div>
      <h1>One idea.<br/><em>Every platform.</em></h1>
      <p>A creative workspace for brands and independent creators.</p>
      <Link className="button" href="/workspace">Open workspace</Link>
    </section>
  );
}
