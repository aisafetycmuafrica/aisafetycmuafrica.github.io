// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { usePrograms } from '../api/publicContent';

export function Nav() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdown = useRef<HTMLDetailsElement>(null);
  const mobileDropdown = useRef<HTMLDetailsElement>(null);
  const programs = usePrograms();

  useEffect(() => {
    function closeDropdown(event: MouseEvent) {
      if (event.target instanceof Node && !dropdown.current?.contains(event.target)) {
        dropdown.current?.removeAttribute('open');
      }
    }
    document.addEventListener('click', closeDropdown);
    return () => document.removeEventListener('click', closeDropdown);
  }, []);

  function closeMenus() {
    setMobileOpen(false);
    dropdown.current?.removeAttribute('open');
    mobileDropdown.current?.removeAttribute('open');
  }

  const links = (
    <>
      <NavLink
        to="/"
        end
        onClick={closeMenus}
        className={({ isActive }) => (isActive ? 'is-current' : '')}
      >
        Home
      </NavLink>
      <NavLink
        to="/about"
        onClick={closeMenus}
        className={({ isActive }) => (isActive ? 'is-current' : '')}
      >
        About
      </NavLink>
    </>
  );
  const remainingLinks = (
    <>
      <NavLink
        to="/get-involved"
        onClick={closeMenus}
        className={({ isActive }) => (isActive ? 'is-current' : '')}
      >
        Get Involved
      </NavLink>
      <NavLink
        to="/team"
        onClick={closeMenus}
        className={({ isActive }) => (isActive ? 'is-current' : '')}
      >
        Team
      </NavLink>
      <NavLink
        to="/events"
        onClick={closeMenus}
        className={({ isActive }) => (isActive ? 'is-current' : '')}
      >
        Events
      </NavLink>
      <NavLink
        to="/blog"
        onClick={closeMenus}
        className={({ isActive }) => (isActive ? 'is-current' : '')}
      >
        Blog
      </NavLink>
    </>
  );

  return (
    <header className="nav" id="top">
      <div className="nav__inner">
        <Link className="nav__brand" to="/" onClick={closeMenus}>
          <img
            className="nav__brand-icon"
            src={`${import.meta.env.BASE_URL}assets/img/icon.svg`}
            alt="ASICA logo"
            width="34"
            height="34"
          />
          <span className="nav__brand-text">
            <span className="nav__mark">
              ASICA<span className="nav__dot">.</span>
            </span>
            <span className="nav__brand-tag">
              AI Safety Initiative at{' '}
              <span style={{ color: 'var(--coral)', fontWeight: 700 }}>CMU-Africa</span>
            </span>
          </span>
        </Link>
        <div className="nav__right">
          <nav className="nav__links" aria-label="Primary">
            {links}
            <details className="nav__dropdown" ref={dropdown}>
              <summary>
                Programs <span className="chev" />
              </summary>
              <div className="nav__dropdown-menu">
                {programs.isPending && <span role="status">Loading programs...</span>}
                {programs.isError && (
                  <button type="button" onClick={() => void programs.refetch()}>
                    Couldn&apos;t load programs. Retry
                  </button>
                )}
                {programs.data?.length === 0 && <span>No programs yet.</span>}
                {programs.data?.map((program) => (
                  <Link
                    key={program.slug}
                    to={`/programs/${encodeURIComponent(program.slug)}`}
                    onClick={closeMenus}
                  >
                    {program.title}
                    <span className="menu-tag">{program.level}</span>
                  </Link>
                ))}
              </div>
            </details>
            {remainingLinks}
          </nav>
          <a className="btn btn--small btn--solid nav__join" href="#join">
            Join Community
          </a>
        </div>
        <button
          className="nav__burger"
          type="button"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-controls="mobile-nav"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
      <nav
        className={`nav__mobile${mobileOpen ? ' is-open' : ''}`}
        id="mobile-nav"
        aria-label="Mobile"
      >
        {links}
        <details ref={mobileDropdown}>
          <summary>Programs</summary>
          <div>
            {programs.isPending && <span role="status">Loading programs...</span>}
            {programs.isError && (
              <button type="button" onClick={() => void programs.refetch()}>
                Couldn&apos;t load programs. Retry
              </button>
            )}
            {programs.data?.length === 0 && <span>No programs yet.</span>}
            {programs.data?.map((program) => (
              <Link
                key={program.slug}
                to={`/programs/${encodeURIComponent(program.slug)}`}
                onClick={closeMenus}
              >
                {program.title}
              </Link>
            ))}
          </div>
        </details>
        {remainingLinks}
        <a className="btn btn--small btn--solid nav__join-mobile" href="#join" onClick={closeMenus}>
          Join Community
        </a>
      </nav>
    </header>
  );
}
