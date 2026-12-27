import Header from './Header';

const AESTHETIC_TAGS = ['Streetwear', 'Workwear', 'Minimalism', 'Grunge', 'Old money'];

export default function AuthLayout({ headline, description, rightNav, children }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to form
      </a>
      <Header rightAction={rightNav} />
      <main className="auth" id="main">
        <aside className="editorial" aria-hidden="true">
          <p className="editorial-eyebrow">Made in Nepal</p>
          <h2>{headline}</h2>
          <p>{description}</p>
          <div className="tag-row">
            {AESTHETIC_TAGS.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </aside>
        <div className="mobile-banner" aria-hidden="true">
          {headline}
        </div>
        <section className="panel">
          <div className="card">{children}</div>
        </section>
      </main>
    </>
  );
}
