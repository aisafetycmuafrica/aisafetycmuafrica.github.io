// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from './api/client';
import { useOrganization, useProgram, usePrograms, useTeam } from './api/publicContent';
import { ContentError, ContentLoading } from './components/ContentState';
import { Markdown } from './components/Markdown';

function PageMeta({ title, description }: { title: string; description: string }) {
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
    </Helmet>
  );
}

function GapChart() {
  return (
    <div className="hero__chart" aria-hidden="true">
      <svg viewBox="0 0 640 340" className="gapchart">
        <defs>
          <linearGradient id="gapfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C41230" stopOpacity=".32" />
            <stop offset="100%" stopColor="#C41230" stopOpacity=".04" />
          </linearGradient>
        </defs>
        <g className="grid">
          <line x1="0" y1="70" x2="640" y2="70" />
          <line x1="0" y1="150" x2="640" y2="150" />
          <line x1="0" y1="230" x2="640" y2="230" />
        </g>
        <path
          className="gap-fill"
          fill="url(#gapfill)"
          d="M20,300 C160,280 260,230 340,150 C420,70 520,40 620,20 L620,300 C520,300 420,300 340,300 C260,300 160,300 20,300 Z"
        />
        <path
          className="line line--gov"
          d="M20,300 C160,296 320,286 460,272 C520,266 580,258 620,250"
        />
        <path
          className="line line--cap"
          d="M20,300 C160,280 260,230 340,150 C420,70 520,40 620,20"
        />
        <circle className="dot dot--cap" cx="620" cy="20" r="5" />
        <circle className="dot dot--gov" cx="620" cy="250" r="5" />
        <text x="440" y="34" className="chart-label chart-label--cap">
          AI capability
        </text>
        <text x="360" y="314" className="chart-label chart-label--gov">
          Evaluation capacity
        </text>
        <text x="255" y="248" className="chart-label chart-label--gap">
          the gap
        </text>
      </svg>
    </div>
  );
}

export function HomePage() {
  const organization = useOrganization();
  const programs = usePrograms();
  const profile = organization.data;
  return (
    <>
      <PageMeta
        title={profile?.name || 'ASICA'}
        description={profile?.seo_description || 'AI Safety Initiative at CMU Africa.'}
      />
      <section className="hero">
        <div className="hero__inner">
          <p className="eyebrow">AI Safety · Alignment · CMU Africa</p>
          {organization.isPending && <ContentLoading />}
          {organization.isError && <ContentError retry={() => void organization.refetch()} />}
          {profile && (
            <>
              <h1 className="hero__headline">{profile.tagline || profile.full_name}</h1>
              {profile.mission && (
                <div className="hero__sub">
                  <Markdown>{profile.mission}</Markdown>
                </div>
              )}
              <div className="hero__cta">
                <Link to="/get-involved" className="btn btn--solid">
                  Get involved
                </Link>
                <a href="#join" className="btn btn--ghost">
                  Join our mailing list
                </a>
              </div>
            </>
          )}
        </div>
        <GapChart />
      </section>
      <section className="section">
        <div className="section__inner section__inner--narrow">
          <span className="eyebrow--sm">What we&apos;re working toward</span>
          <h2>A self-sustaining research community that produces real technical outputs.</h2>
          <p className="section__intro">
            Success looks like reducing the catastrophic risk of AI before deployment, measured by
            real work, not attendance numbers. We want members leaving with a concrete portfolio: a
            capstone project, a hackathon submission, maybe a co-authored paper, and a clear next
            step, whether that&apos;s a global fellowship or a research role of their own.
          </p>
          <Link to="/about" className="btn btn--text">
            More about ASICA →
          </Link>
        </div>
      </section>
      <section className="section section--muted">
        <div className="section__inner">
          <span className="eyebrow--sm">What we do</span>
          <h2>Research, education, and events</h2>
          <div className="pillars">
            <div className="pillar">
              <h3>Research</h3>
              <p>
                Members contribute to real safety work, red-teaming, evaluations, and alignment
                research, individually through the Research Fellowship or on faculty-mentored
                projects.
              </p>
            </div>
            <div className="pillar">
              <h3>Education</h3>
              <p>
                A structured Fundamentals track takes members from the core literature to their own
                capstone project.
              </p>
            </div>
            <div className="pillar">
              <h3>Events</h3>
              <p>
                A recurring AI Safety Seminar and a semester hackathon bring the community together
                and connect members with practitioners in the field.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="section__inner">
          <span className="eyebrow--sm">What members gain</span>
          <h2>What you&apos;ll walk away with</h2>
          <div className="pillars">
            <div className="pillar">
              <h3>Technical literacy</h3>
              <p>Structured grounding in alignment, beyond casual exposure.</p>
            </div>
            <div className="pillar">
              <h3>Real research experience</h3>
              <p>
                A mentored pipeline from reading group to independent research to faculty-mentored
                projects.
              </p>
            </div>
            <div className="pillar">
              <h3>Career pathways</h3>
              <p>
                Direct routes into MATS, SPAR, Apart Research sprints, BlueDot AGISF, and
                GovAI-style programs.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="section section--muted" id="programs">
        <div className="section__inner">
          <span className="eyebrow--sm">Programs</span>
          <h2>Find your track</h2>
          <p className="section__intro">
            Start with Fundamentals, then a research pipeline opens up as you go further.
          </p>
          {programs.isPending && <ContentLoading />}
          {programs.isError && <ContentError retry={() => void programs.refetch()} />}
          {programs.data &&
            (programs.data.length ? (
              <div className="track-grid">
                {programs.data.map((program) => (
                  <article className="track-card" key={program.id}>
                    <div className="track-card__top">
                      <span className="track-card__tag">{program.level}</span>
                      <span className={`status status--${program.status_tone}`}>
                        {program.status_label}
                      </span>
                    </div>
                    <h3>{program.title}</h3>
                    {program.summary && <p>{program.summary}</p>}
                    <Link
                      className="track-card__link"
                      to={`/programs/${encodeURIComponent(program.slug)}`}
                    >
                      Learn more →
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <p>No programs are available yet.</p>
            ))}
          <p style={{ marginTop: '2rem' }}>
            <Link to="/get-involved" className="btn btn--text">
              See all programs &amp; how to apply →
            </Link>
          </p>
        </div>
      </section>
      <section className="section" id="partners-local">
        <div className="section__inner">
          <span className="eyebrow--sm">Partners</span>
          <h2>Who we&apos;re working with</h2>
          <p className="section__intro">
            ASICA doesn&apos;t run alone, this pilot semester is hosted in partnership with an
            existing CMU-Africa student organization.
          </p>
          <div className="partner-card">
            <img
              className="partner-card__logo"
              src={`${import.meta.env.BASE_URL}assets/img/cmu-research-club.png`}
              alt="CMU Africa Research Club logo"
            />
            <div className="partner-card__body">
              <h3>CMU Africa Research Club</h3>
              <p>
                ASICA is piloting for Fall 2026 as a program under the CMU-Africa Research Club,
                before pursuing independent registration.
              </p>
              <a
                href="https://researchclubcmuafrica.github.io/"
                target="_blank"
                rel="noopener noreferrer"
              >
                researchclubcmuafrica.github.io ↗
              </a>
            </div>
          </div>
        </div>
      </section>
      <section className="section section--muted">
        <div className="section__inner">
          <span className="eyebrow--sm">More from ASICA</span>
          <h2>Events, ideas, and projects</h2>
          <div className="track-grid">
            <article className="track-card">
              <div className="track-card__top">
                <span className="track-card__tag">Coming soon</span>
              </div>
              <h3>Events</h3>
              <p>Seminars and community events will appear here.</p>
              <Link className="track-card__link" to="/events">
                Explore events →
              </Link>
            </article>
            <article className="track-card">
              <div className="track-card__top">
                <span className="track-card__tag">Coming soon</span>
              </div>
              <h3>Research notes</h3>
              <p>Updates and ideas from the ASICA community.</p>
              <Link className="track-card__link" to="/blog">
                Read the blog →
              </Link>
            </article>
            <article className="track-card">
              <div className="track-card__top">
                <span className="track-card__tag">Coming soon</span>
              </div>
              <h3>Projects</h3>
              <p>Explore the technical work our members are building.</p>
              <Link className="track-card__link" to="/projects">
                Explore projects →
              </Link>
            </article>
          </div>
        </div>
      </section>
      <section className="section" id="partners">
        <div className="section__inner">
          <span className="eyebrow--sm">Part of a global effort</span>
          <h2>Who we&apos;re working to connect with</h2>
          <p className="section__intro">
            Our goal is to build real relationships with the organizations already leading AI
            safety, alignment, and work from frontier labs to the fellowships our members are
            working toward.
          </p>
          <div className="partner-row" role="list">
            {[
              'Anthropic',
              'OpenAI',
              'Google DeepMind',
              'BlueDot Impact',
              'Apart Research',
              'GovAI',
              'Redwood Research',
              'Eleos AI Research',
              'MATS',
              'SPAR',
            ].map((name) => (
              <span role="listitem" key={name}>
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="section section--muted">
        <div className="section__inner section__inner--narrow">
          <span className="eyebrow--sm">Right now</span>
          <p className="section__intro">
            We&apos;re piloting for Fall 2026 as a program under the CMU-Africa Research Club,
            before pursuing independent registration. That means lower overhead while we prove out
            the model, the programs, cohorts, and events run exactly as planned either way.
          </p>
          <p style={{ marginTop: '1.5rem' }}>
            <Link to="/get-involved" className="btn btn--text">
              Get involved →
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}

const groupNames: Record<string, string> = {
  core: 'Core team',
  volunteer: 'Volunteers',
  faculty: 'Faculty',
  advisor: 'Advisors',
  alumni: 'Alumni',
};

function TeamSections() {
  const team = useTeam();
  if (team.isPending)
    return (
      <section className="section">
        <div className="section__inner">
          <ContentLoading />
        </div>
      </section>
    );
  if (team.isError)
    return (
      <section className="section">
        <div className="section__inner">
          <ContentError retry={() => void team.refetch()} />
        </div>
      </section>
    );
  const groups = Object.entries(team.data).filter(([, members]) => members.length);
  if (!groups.length)
    return (
      <section className="section">
        <div className="section__inner">
          <p>Team information is coming soon.</p>
        </div>
      </section>
    );
  return (
    <>
      {groups.map(([group, members], index) => (
        <section
          key={group}
          className={`section section--tight${index % 2 ? ' section--muted' : ''}`}
        >
          <div className="section__inner">
            <span className="eyebrow--sm">Team</span>
            <h2>{groupNames[group] || group}</h2>
            <div className="team-grid">
              {members.map((member) => (
                <article className="team-card" key={member.id}>
                  <div className="team-card__avatar">
                    {member.photo && (
                      <img src={member.photo.url} alt={member.photo.alt_text} loading="lazy" />
                    )}
                  </div>
                  <h3>{member.name}</h3>
                  <p className="role">
                    {member.role}
                    {member.is_open_position ? ' · Open position' : ''}
                  </p>
                  {member.bio && <p className="desc">{member.bio}</p>}
                  <div className="team-card__socials">
                    {(
                      [
                        ['Website', member.website_url],
                        ['LinkedIn', member.linkedin_url],
                        ['GitHub', member.github_url],
                      ] as const
                    ).map(
                      ([label, url]) =>
                        url && (
                          <a
                            key={label}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${member.name}: ${label}`}
                          >
                            {label} ↗
                          </a>
                        ),
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      ))}
    </>
  );
}

export function AboutPage() {
  const organization = useOrganization();
  return (
    <>
      <PageMeta
        title="About | ASICA"
        description={organization.data?.seo_description || 'Learn about ASICA and our team.'}
      />
      <section className="hero hero--page">
        <div className="hero__inner">
          <p className="eyebrow">About</p>
          <h1 className="hero__headline hero__headline--sm">
            About {organization.data?.name || 'ASICA'}
          </h1>
          {organization.isPending && <ContentLoading />}
          {organization.isError && <ContentError retry={() => void organization.refetch()} />}
          {organization.data?.about && (
            <div className="content-markdown">
              <Markdown>{organization.data.about}</Markdown>
            </div>
          )}
        </div>
      </section>
      <TeamSections />
      <section className="section section--tight">
        <div className="section__inner">
          <Link to="/team" className="btn btn--text">
            Meet the team →
          </Link>
        </div>
      </section>
    </>
  );
}

export function TeamPage() {
  return (
    <>
      <PageMeta title="Team | ASICA" description="Meet the ASICA team." />
      <section className="hero hero--page">
        <div className="hero__inner">
          <p className="eyebrow">Team</p>
          <h1 className="hero__headline hero__headline--sm">Who runs ASICA</h1>
        </div>
      </section>
      <TeamSections />
    </>
  );
}

export function NotFoundPage() {
  return (
    <section className="section">
      <PageMeta
        title="Page not found | ASICA"
        description="The requested page could not be found."
      />
      <div className="section__inner">
        <h1>Page not found</h1>
        <p>We couldn&apos;t find that page.</p>
        <Link to="/">Return home</Link>
      </div>
    </section>
  );
}

export function ProgramPage() {
  const { slug = '' } = useParams();
  const program = useProgram(slug);
  if (program.isError && program.error instanceof ApiError && program.error.status === 404)
    return <NotFoundPage />;
  return (
    <section className="section section--tight">
      <div className="section__inner">
        {program.isPending && (
          <>
            <PageMeta title="Program | ASICA" description="Explore ASICA programs." />
            <ContentLoading />
          </>
        )}
        {program.isError && (
          <>
            <PageMeta title="Program | ASICA" description="Explore ASICA programs." />
            <ContentError retry={() => void program.refetch()} />
          </>
        )}
        {program.data && (
          <>
            <PageMeta
              title={`${program.data.title} | ASICA`}
              description={program.data.summary || `Learn about ${program.data.title}.`}
            />
            <p className="crumb">
              <Link to="/">Home</Link> / <Link to="/#programs">Programs</Link> /{' '}
              {program.data.title}
            </p>
            <div className="track-card__top">
              <span className="track-card__tag">{program.data.level}</span>
              <span className={`status status--${program.data.status_tone}`}>
                {program.data.status_label}
              </span>
            </div>
            <h1 className="hero__headline hero__headline--sm">{program.data.title}</h1>
            {program.data.summary && <p className="hero__sub">{program.data.summary}</p>}
            {program.data.cover && (
              <img
                className="program-cover"
                src={program.data.cover.url}
                alt={program.data.cover.alt_text}
              />
            )}
            <div className="detail-grid">
              <div className="content-markdown">
                <Markdown>{program.data.body}</Markdown>
              </div>
              {program.data.apply_url && (
                <aside className="side-card">
                  <h2>Get involved</h2>
                  <a
                    className="btn btn--solid"
                    href={program.data.apply_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Apply now ↗
                  </a>
                </aside>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
