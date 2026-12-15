import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AboutPage from '../AboutPage/AboutPage';
import { ContactTiles, ContactForm } from '../ContactPage/ContactPage';
import ChatWidget from '../ChatWidget/ChatWidget';
import { Decode, Typed } from '../Decode/Decode';
import projects, { portfolioUrl } from '../../data/projects';
import { INTRO_URL, DEFAULT_INTRO } from '../../data/intro';
import usePortfolioDescription from '../../hooks/usePortfolioDescription';
import { logCardClick } from '../../lib/cardClick';
import SynapseArt from '../SynapseArt/SynapseArt';
import './Home.css';

// The home page. It follows the portfolio pages' look (public/portfolio/portfolio.css): black
// ground, white type, one green accent, hairlines between sections. It keeps the site's Matrix
// character: monospace type, titles that type in, and text that decodes from random glyphs. Sections: hero, work, publications, about, contact.

// Submitted 2026-11-20 with Anupam Joshi; the workshop is non-archival and not anonymous. Update the
// title's tag, the citation and the footer when the decision comes in.
const SentinelPublication = {
  title: "SENTINEL: Relation-Context Intrusion Detection (AICS 2027, under review)",
  citation:
    "Ledbetter, D., & Joshi, A. (2026). SENTINEL: Lightweight Relation-Context Intrusion Detection at Analyst Alert Budgets. Submitted to AICS 2027, the AAAI-27 Workshop on AI for Cyber Security. SENTINEL, a lightweight relation-context detector, finds about 7x more attack nodes than ORTHRUS and 2x more than Velox within 93 alerts, at a fraction of their cost; benchmark choices can reverse which detector looks better.",
  url: "/portfolio/thesis",
  footer: "Under review · read the thesis →",
};

const ImpostorsPublication = {
  title: "Impostors Among Us (IEEE 2025)",
  citation:
    "Chukkapalli, S. S. L., Ledbetter, D., Joshi, A., Finin, T., & Freeman, J. (2025). Impostors Among Us: An Agentic Approach to Identifying and Resolving Conflicts in Collaborative Network Environments. IEEE.",
  url: "https://ieeexplore.ieee.org/abstract/document/11309858",
  footer: "Read on IEEE →",
};

const DronePublication = {
  title: "Autonomous Drone Navigation (URCAD 2022)",
  citation:
    "Ledbetter, D. (2022). Energy-Efficient Onboard Autonomous Drone Navigation (URCAD 2022 poster). We wrote a flight state-machine computer working in conjunction with an onboard camera and sensor data to give AI agentic decision-making at the edge.",
  url: "",
  footer: "URCAD 2022 · poster",
};

// Project cards come from data/projects.js; each opens its own chat page.

const PUBLICATIONS = [SentinelPublication, ImpostorsPublication, DronePublication];

// One project in the work list. A real link, so it can be opened in a new tab and read by crawlers.
// The title types in when it scrolls into view; once it has, the description decodes.
const WorkEntry = ({ project, n }) => {
  const description = usePortfolioDescription(project);
  const [titleDone, setTitleDone] = useState(false);
  return (
    <a className="hm-entry" href={portfolioUrl(project)} onClick={() => logCardClick('project', project.slug)}>
      <span className="hm-entry-n">{String(n).padStart(2, '0')}</span>
      <Typed as="h3" text={project.title} onDone={() => setTitleDone(true)} />
      <Decode text={description} start={titleDone} />
      <span className="hm-entry-go">Open the project <span aria-hidden="true">→</span></span>
    </a>
  );
};

const Publication = ({ pub }) => {
  const [titleDone, setTitleDone] = useState(false);
  const body = (
    <>
      <Typed as="h3" text={pub.title} onDone={() => setTitleDone(true)} />
      <Decode text={pub.citation} start={titleDone} />
      <span className="hm-entry-go">{pub.footer}</span>
    </>
  );
  return pub.url ? (
    <a className="hm-pub" href={pub.url} onClick={() => logCardClick('publication', pub.title)}
       {...(pub.url.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{body}</a>
  ) : (
    <div className="hm-pub">{body}</div>
  );
};

const MainPage = () => {
  const location = useLocation();
  const [intro, setIntro] = useState(DEFAULT_INTRO);
  const [nameDone, setNameDone] = useState(false);

  // The intro paragraph is editable in S3 without a deploy; the fallback shows until it loads.
  useEffect(() => {
    let cancelled = false;
    fetch(INTRO_URL, { cache: 'no-store' })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('not found'))))
      .then((text) => { if (!cancelled && text.trim()) setIntro(text.trim()); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Links that land on a section (a portfolio page's "All projects" goes to /#portfolio):
  // the section exists only after React renders, so scroll to it here.
  useEffect(() => {
    if (!location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) el.scrollIntoView();
  }, [location.hash]);

  return (
    <div className="home" id="top">
      <header className="hm-top">
        <a className="hm-brand" href="#top">David Ledbetter</a>
        <nav aria-label="Sections">
          <a href="#portfolio">Work</a>
          <a href="#publications">Publications</a>
          <a href="#about">About</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <main>
        <section className="hm-hero">
          <div className="hm-hero-art"><SynapseArt piece="brain3d" /></div>
          <div className="hm-hero-text">
            <p className="hm-eyebrow">ML &amp; full-stack engineer · Apple · MS Computer Science, UMBC</p>
            <Typed as="h1" text="David Ledbetter" speed={70} onDone={() => setNameDone(true)} />
            <Decode className="hm-lead" text={intro} duration={900} start={nameDone} />
            <div className="hm-cta">
              <a className="hm-btn hm-btn--lm" href="#portfolio">See the work</a>
              <a className="hm-btn" href="#contact">Get in touch</a>
            </div>
            <button className="hm-theme" type="button" data-theme-toggle><span className="t-dark">&#9790; Dark mode</span><span className="t-light">&#9788; Light mode</span></button>
          </div>
        </section>

        <section className="hm-sec" id="portfolio">
          <SynapseArt className="hm-opener" piece="axon" />
          <header className="hm-sec-head">
            <p className="hm-eyebrow">Projects &amp; research</p>
            <h2>Selected work</h2>
          </header>
          <div className="hm-work">
            {projects.map((project, i) => <WorkEntry key={project.slug} project={project} n={i + 1} />)}
          </div>
        </section>

        <section className="hm-sec" id="publications">
          <SynapseArt className="hm-opener" piece="synapses" />
          <header className="hm-sec-head">
            <p className="hm-eyebrow">Papers &amp; talks</p>
            <h2>Publications &amp; presentations</h2>
          </header>
          <div className="hm-pubs">
            {PUBLICATIONS.map((pub) => <Publication key={pub.title} pub={pub} />)}
          </div>
        </section>

        <section className="hm-sec" id="about">
          <SynapseArt className="hm-opener" piece="arbor" />
          <header className="hm-sec-head">
            <p className="hm-eyebrow">Background</p>
            <h2>About</h2>
          </header>
          <AboutPage />
        </section>

        <section className="hm-sec" id="contact">
          <SynapseArt className="hm-opener" piece="pair" />
          <header className="hm-sec-head">
            <p className="hm-eyebrow">Contact</p>
            <h2>Get in touch</h2>
          </header>
          <div className="hm-contact">
            <ContactTiles flat />
            <ContactForm />
          </div>
        </section>
      </main>

      <footer className="hm-foot">
        <span>© {new Date().getFullYear()} David Ledbetter</span>
        <nav aria-label="More">
          <Link to="/archive">Archive</Link>
          <Link to="/connect">Connect your Claude</Link>
          <Link to="/inbox">Inbox</Link>
        </nav>
      </footer>

      <ChatWidget />
    </div>
  );
};

export default MainPage;
