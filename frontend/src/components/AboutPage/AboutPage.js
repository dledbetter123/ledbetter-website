// src/components/AboutPage/AboutPage.js
import React from 'react';
import { Decode } from '../Decode/Decode';

// About me, in sections: a heading on the left, its paragraphs on the right (styled in Home.css).
// Each paragraph decodes from glyphs as it scrolls into view.
const CONTENT = [
  { key: 'h0', type: 'heading', tag: 'h1', sec: 0, text: 'About Me' },
  {
    key: 'b0', type: 'body', sec: 0,
    text:
      "I'm a machine learning and full-stack software engineer at Apple, with BS and MS degrees in Computer Science (AI/ML) from UMBC. I like building systems that reason: agents, models, and the infrastructure that makes them dependable. My time splits between shipping production software and applied-math research.",
  },
  { key: 'h1', type: 'heading', tag: 'h2', sec: 1, text: 'At Apple' },
  {
    key: 'b1', type: 'body', sec: 1,
    text:
      'At Apple I train machine learning models and build multi-agent systems. I designed Self-Healing Automation, a dynamic system through which test plans heal themselves, built around a world model of screens and their transitions.',
  },
  { key: 'h2', type: 'heading', tag: 'h2', sec: 2, text: 'Research' },
  {
    key: 'b2', type: 'body', sec: 2,
    text:
      "As a researcher in UMBC's Ebiquity Lab I work where machine learning meets systems: an application-transparent eBPF kernel probe for monitoring distributed systems, a graph attention pooling framework to extend dependency length in language models, and distillation work that cut latency for agents talking to autonomous drones by roughly 97 percent. My thesis tackles host intrusion detection from system-call data using graph state-space models.",
  },
  {
    key: 'b3', type: 'body', sec: 2,
    text:
      "On the applied-math side I study the geometry of transformers, reframing attention as transport on a learned manifold in the search for more efficient generative architectures. It's exploratory work, but it surfaced a performant, drop-in curvature-based positional encoding that I think is a promising direction worth further study. Some of this has made it into publications, including an IEEE 2025 paper on an agentic approach to resolving conflicts in collaborative networks.",
  },
  { key: 'h3', type: 'heading', tag: 'h2', sec: 3, text: 'Background' },
  {
    key: 'b4', type: 'body', sec: 3,
    text:
      'Before Apple I interned at Cisco Meraki, building dashboard policy-management features with React/Redux and Ruby on Rails, and at Northrop Grumman Space, writing satellite operating-system software in C++ with an agile team. I earned my BS (December 2023, 3.75 GPA) and MS (2026) in Computer Science from UMBC, where I was a Meyerhoff Scholar, UMBC Cyber Scholar, and GEM Fellow.',
  },
  { key: 'h4', type: 'heading', tag: 'h2', sec: 4, text: 'How I work' },
  {
    key: 'b5', type: 'body', sec: 4,
    text:
      "I'm happiest where research curiosity meets shipping discipline: prototyping a bold idea, then doing the unglamorous work to make it correct, fast, and maintainable. Browse the projects and publications above, and feel free to ask LedbetterLM, hovering over the bottom of your screen, anything about my work.",
  },
];

const SECTIONS = CONTENT.filter((i) => i.type === 'heading').map((h) => ({
  title: h.sec === 0 ? 'In short' : h.text,
  paragraphs: CONTENT.filter((i) => i.type === 'body' && i.sec === h.sec).map((i) => i.text),
}));

const AboutPage = () => (
  <div className="hm-about">
    {SECTIONS.map((s) => (
      <div className="hm-about-row" key={s.title}>
        <h3>{s.title}</h3>
        <div>
          {s.paragraphs.map((p) => <Decode key={p.slice(0, 40)} text={p} />)}
        </div>
      </div>
    ))}
  </div>
);

export default AboutPage;
