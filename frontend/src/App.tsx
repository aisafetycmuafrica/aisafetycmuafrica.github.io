// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useEffect, useState } from 'react';
import { Route, Routes, useParams } from 'react-router-dom';
import { checkHealth } from './api/health';
import { Footer } from './components/Footer';
import { Nav } from './components/Nav';
import { ScrollToTop } from './components/ScrollToTop';

function Home() {
  const [status, setStatus] = useState('Checking API connection...');

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal)
      .then(() => setStatus('API and database are connected.'))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : 'Unknown error';
          setStatus(`API connection failed: ${message}`);
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="section">
      <div className="section__inner">
        <h1>ASICA CMS</h1>
        <p>The new site is under development.</p>
        <p role="status">{status}</p>
      </div>
    </section>
  );
}

function Placeholder({ title }: { title: string }) {
  const { slug } = useParams();
  return (
    <section className="section">
      <div className="section__inner">
        <h1>{title}</h1>
        <p>{slug ? `Content for ${slug} is coming soon.` : 'This page is coming soon.'}</p>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<Placeholder title="About" />} />
          <Route path="/team" element={<Placeholder title="Team" />} />
          <Route path="/get-involved" element={<Placeholder title="Get involved" />} />
          <Route path="/programs/:slug" element={<Placeholder title="Program" />} />
          <Route path="/events" element={<Placeholder title="Events" />} />
          <Route path="/events/:slug" element={<Placeholder title="Event" />} />
          <Route path="/blog" element={<Placeholder title="Blog" />} />
          <Route path="/blog/:slug" element={<Placeholder title="Blog post" />} />
          <Route path="/projects" element={<Placeholder title="Projects" />} />
          <Route path="/projects/:slug" element={<Placeholder title="Project" />} />
          <Route path="/contact" element={<Placeholder title="Contact" />} />
          <Route path="/admin/*" element={<Placeholder title="Administration" />} />
          <Route path="*" element={<Placeholder title="Page not found" />} />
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
