// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__brand">
          <span className="footer__mark">ASICA</span>
          <span className="footer__brand-tag">
            AI Safety Initiative at{' '}
            <span style={{ color: 'var(--coral)', fontWeight: 700 }}>CMU-Africa</span>
          </span>
        </div>
        <div className="footer__links">
          <Link to="/about">About</Link>
          <Link to="/events">Events</Link>
          <Link to="/get-involved">Get Involved</Link>
          <Link to="/blog">Blog</Link>
          <a href="mailto:gnyong@andrew.cmu.edu">Email us</a>
        </div>
        <p className="footer__fine">Piloting Fall 2026 under the CMU-Africa Research Club</p>
      </div>
    </footer>
  );
}
