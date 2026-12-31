// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { Route, Routes, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { AdminApp } from './admin/AdminApp';
import { AboutPage, HomePage, NotFoundPage, ProgramPage, TeamPage } from './PublicPages';
import { Footer } from './components/Footer';
import { Nav } from './components/Nav';
import { ScrollToTop } from './components/ScrollToTop';

function Placeholder({ title }: { title: string }) {
  const { slug } = useParams();
  return (
    <>
      <Helmet>
        <title>{slug ? `${title}: ${slug} | ASICA` : `${title} | ASICA`}</title>
        <meta name="description" content={slug ? `${title}: ${slug}.` : `${title} at ASICA.`} />
      </Helmet>
      <section className="section">
        <div className="section__inner">
          <h1>{title}</h1>
          <p>{slug ? `Content for ${slug} is coming soon.` : 'This page is coming soon.'}</p>
        </div>
      </section>
    </>
  );
}

function PublicApp() {
  return (
    <>
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/get-involved" element={<Placeholder title="Get involved" />} />
          <Route path="/programs/:slug" element={<ProgramPage />} />
          <Route path="/events" element={<Placeholder title="Events" />} />
          <Route path="/events/:slug" element={<Placeholder title="Event" />} />
          <Route path="/blog" element={<Placeholder title="Blog" />} />
          <Route path="/blog/:slug" element={<Placeholder title="Blog post" />} />
          <Route path="/projects" element={<Placeholder title="Projects" />} />
          <Route path="/projects/:slug" element={<Placeholder title="Project" />} />
          <Route path="/contact" element={<Placeholder title="Contact" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <section className="section section--dark" id="join">
          <div className="section__inner section__inner--split">
            <div>
              <span className="eyebrow--sm">Stay in the loop</span>
              <h2>Join our mailing list</h2>
              <p className="section__intro">
                Get notified when applications open, a speaker is confirmed, or a cohort&apos;s
                capstones go live. No spam, unsubscribe anytime.
              </p>
            </div>
            <div className="form-cta form-cta--dark form-cta--compact">
              <h3>Sign up in about 30 seconds</h3>
              <p>Opens the ASICA mailing list form in a new tab.</p>
              <a
                className="btn btn--solid"
                href="https://airtable.com/apphFCw3KvU1MtTBB/pag5soW5BghUfpoMS/form"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open sign-up form ↗
              </a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <ScrollToTop />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="*" element={<PublicApp />} />
    </Routes>
  );
}
