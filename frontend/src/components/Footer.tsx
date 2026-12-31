// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { Link } from 'react-router-dom';
import { useOrganization } from '../api/publicContent';

export function Footer() {
  const organization = useOrganization();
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
          <Link to="/team">Team</Link>
          <Link to="/events">Events</Link>
          <Link to="/get-involved">Get Involved</Link>
          <Link to="/blog">Blog</Link>
          {organization.data?.contact_email && (
            <a href={`mailto:${organization.data.contact_email}`}>Email us</a>
          )}
          {organization.data?.social_links.map((link, index) => (
            <a
              key={`${link.platform}-${index}`}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link.platform}
            </a>
          ))}
          {organization.isError && (
            <button type="button" onClick={() => void organization.refetch()}>
              Couldn&apos;t load contact links. Retry
            </button>
          )}
        </div>
        <p className="footer__fine">Piloting Fall 2026 under the CMU-Africa Research Club</p>
      </div>
    </footer>
  );
}
