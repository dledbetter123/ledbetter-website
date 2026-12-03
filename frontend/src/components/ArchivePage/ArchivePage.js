import React, { useEffect, useMemo, useState, useCallback } from 'react';
import './ArchivePage.css';

const PAYLOAD_URL = '/archive/payload.enc.json';

function b64ToBytes(b64) {
  const bin = window.atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function gunzipBytes(bytes) {
  if (typeof window.DecompressionStream === 'undefined') {
    throw new Error('This browser does not support DecompressionStream(gzip).');
  }
  const ds = new window.DecompressionStream('gzip');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function decryptEnvelope(envelope, passphrase) {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase.trim()),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: b64ToBytes(envelope.salt_b64),
      iterations: envelope.iterations || 600000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const ptBuf = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(envelope.iv_b64) },
    aesKey,
    b64ToBytes(envelope.ct_b64)
  );
  let rawBytes = new Uint8Array(ptBuf);
  if (envelope.compression === 'gzip') {
    rawBytes = await gunzipBytes(rawBytes);
  }
  const dec = new TextDecoder();
  return JSON.parse(dec.decode(rawBytes));
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function highlightText(str, query, keyPrefix) {
  if (!query || !query.trim()) return str;
  const q = query.trim();
  const lower = str.toLowerCase();
  const qLower = q.toLowerCase();
  const parts = [];
  let idx = 0;
  let k = 0;
  while (idx < str.length) {
    const found = lower.indexOf(qLower, idx);
    if (found === -1) {
      parts.push(str.slice(idx));
      break;
    }
    if (found > idx) parts.push(str.slice(idx, found));
    parts.push(
      <mark key={`${keyPrefix}-m-${k++}`} className="archive-highlight">
        {str.slice(found, found + q.length)}
      </mark>
    );
    idx = found + q.length;
  }
  return parts;
}

function renderInline(text, query, keyPrefix, onOpenDoc) {
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  const nodes = [];
  let last = 0;
  let m;
  let i = 0;
  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > last) {
      nodes.push(highlightText(text.slice(last, m.index), query, `${keyPrefix}-t${i++}`));
    }
    const tok = m[0];
    if (tok.startsWith('`') && tok.endsWith('`')) {
      nodes.push(
        <code key={`${keyPrefix}-c${i++}`}>
          {highlightText(tok.slice(1, -1), query, `${keyPrefix}-ci${i}`)}
        </code>
      );
    } else if (tok.startsWith('**') && tok.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b${i++}`}>
          {renderInline(tok.slice(2, -2), query, `${keyPrefix}-bi${i}`, onOpenDoc)}
        </strong>
      );
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-e${i++}`}>
          {renderInline(tok.slice(1, -1), query, `${keyPrefix}-ei${i}`, onOpenDoc)}
        </em>
      );
    } else if (tok.startsWith('[')) {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (lm) {
        const label = lm[1];
        const href = lm[2];
        if (href.startsWith('#doc:')) {
          const docId = href.slice(5);
          nodes.push(
            <button
              key={`${keyPrefix}-d${i++}`}
              type="button"
              className="archive-doc-link"
              onClick={() => onOpenDoc(docId)}
              title={`Open bundled source: ${docId}`}
            >
              {highlightText(label, query, `${keyPrefix}-di${i}`)}
            </button>
          );
        } else {
          const safeHref = /^https?:\/\/|^\//i.test(href) ? href : '#';
          nodes.push(
            <a
              key={`${keyPrefix}-a${i++}`}
              href={safeHref}
              className="archive-link"
              target={safeHref.startsWith('http') ? '_blank' : undefined}
              rel={safeHref.startsWith('http') ? 'noreferrer noopener' : undefined}
            >
              {highlightText(label, query, `${keyPrefix}-ai${i}`)}
            </a>
          );
        }
      } else {
        nodes.push(tok);
      }
    }
    last = m.index + tok.length;
  }
  if (last < text.length) {
    nodes.push(highlightText(text.slice(last), query, `${keyPrefix}-tail`));
  }
  return nodes;
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);
}

function parseMarkdown(mdText) {
  const lines = mdText.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  const toc = [];
  const slugCounts = {};
  let i = 0;

  const uniqueSlug = (raw) => {
    const base = slugify(raw) || 'section';
    const n = (slugCounts[base] || 0) + 1;
    slugCounts[base] = n;
    return n === 1 ? base : `${base}-${n}`;
  };

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const buf = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', lang, text: buf.join('\n') });
      continue;
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    const hm = line.match(/^(#{1,4})\s+(.*)$/);
    if (hm) {
      const level = hm[1].length;
      const text = hm[2].trim();
      const id = uniqueSlug(text);
      if (level === 2 || level === 3) {
        toc.push({ level, text, id });
      }
      blocks.push({ type: 'heading', level, text, id });
      i += 1;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (line.trim().startsWith('>')) {
      const qLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', lines: qLines });
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, '').trim());
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, '').trim());
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*([-*_])\1{2,}\s*$/.test(lines[i]) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'p', text: pLines.join(' ') });
  }

  return { blocks, toc };
}

const ArchivePage = () => {
  const [envelope, setEnvelope] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [authErr, setAuthErr] = useState('');
  const [activeKey, setActiveKey] = useState('');
  const [bundle, setBundle] = useState(null);
  const [activeDocId, setActiveDocId] = useState(null); // null => Master Compendium
  const [showLibrary, setShowLibrary] = useState(false);
  const [search, setSearch] = useState('');
  const [refreshMsg, setRefreshMsg] = useState('');

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Research Archive — David Ledbetter';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      if (meta.parentNode) meta.parentNode.removeChild(meta);
    };
  }, []);

  const fetchEnvelope = useCallback(async () => {
    const res = await fetch(`${PAYLOAD_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Archive payload unavailable (HTTP ${res.status})`);
    }
    return res.json();
  }, []);

  const attemptUnlock = useCallback(async (envObj, pass) => {
    if (!envObj || !pass.trim()) return;
    setUnlocking(true);
    setAuthErr('');
    try {
      const decrypted = await decryptEnvelope(envObj, pass);
      setBundle(decrypted);
      setActiveKey(pass.trim());
    } catch (_err) {
      setAuthErr('Invalid archive key (AES-256-GCM authentication failed).');
    } finally {
      setUnlocking(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchEnvelope()
      .then((envObj) => {
        if (cancelled) return;
        setEnvelope(envObj);
        const hash = window.location.hash || '';
        const km = hash.match(/key=([^&]+)/);
        if (km) {
          const fragKey = decodeURIComponent(km[1]).trim();
          window.history.replaceState(null, '', window.location.pathname);
          setKeyInput(fragKey);
          attemptUnlock(envObj, fragKey);
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadErr(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchEnvelope, attemptUnlock]);

  const handleOpenDoc = useCallback((docId) => {
    setActiveDocId(docId);
    setShowLibrary(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    attemptUnlock(envelope, keyInput);
  };

  const handleRefresh = async () => {
    if (!activeKey) return;
    setRefreshMsg('Checking...');
    try {
      const latest = await fetchEnvelope();
      const decrypted = await decryptEnvelope(latest, activeKey);
      setEnvelope(latest);
      setBundle(decrypted);
      setRefreshMsg(`Synced ${decrypted.updated_utc}`);
      setTimeout(() => setRefreshMsg(''), 3500);
    } catch (_err) {
      setRefreshMsg('Refresh failed');
      setTimeout(() => setRefreshMsg(''), 3500);
    }
  };

  const activeDocObj = useMemo(() => {
    if (!bundle) return null;
    if (activeDocId && bundle.docs && bundle.docs[activeDocId]) {
      return bundle.docs[activeDocId];
    }
    return null;
  }, [bundle, activeDocId]);

  const currentMarkdown = activeDocObj ? activeDocObj.markdown : bundle?.markdown || '';

  const handleDownload = () => {
    if (!bundle) return;
    const blob = new Blob([currentMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeDocObj
      ? activeDocObj.name
      : `ledbetter-research-archive-${(bundle.updated_utc || 'latest').slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleLock = () => {
    setBundle(null);
    setActiveDocId(null);
    setShowLibrary(false);
    setActiveKey('');
    setKeyInput('');
    setSearch('');
  };

  const groupedDocs = useMemo(() => {
    if (!bundle || !bundle.docs) return [];
    const groups = {};
    Object.values(bundle.docs).forEach((d) => {
      if (!groups[d.group]) groups[d.group] = [];
      groups[d.group].push(d);
    });
    return Object.entries(groups);
  }, [bundle]);

  const docCount = bundle && bundle.docs ? Object.keys(bundle.docs).length : 0;

  const parsed = useMemo(() => {
    if (!currentMarkdown) return { blocks: [], toc: [] };
    return parseMarkdown(currentMarkdown);
  }, [currentMarkdown]);

  const matchCount = useMemo(() => {
    if (!currentMarkdown || !search.trim()) return 0;
    const q = search.trim().toLowerCase();
    const text = currentMarkdown.toLowerCase();
    let count = 0;
    let pos = 0;
    while ((pos = text.indexOf(q, pos)) !== -1) {
      count += 1;
      pos += q.length;
    }
    return count;
  }, [currentMarkdown, search]);

  if (!bundle) {
    return (
      <div className="archive-shell">
        <div className="archive-lock-wrap">
          <div className="archive-lock-box">
            <p className="archive-eyebrow">Private Research Archive · Client-Side AES-256-GCM</p>
            <h1 className="archive-lock-title">Architecture &amp; Findings Vault</h1>
            <p className="archive-lock-desc">
              Enter the archive key to decrypt the unified research compendium and bundled primary
              source documents locally in your browser. The key never leaves this device.
            </p>

            {loadErr ? (
              <div className="archive-error">{loadErr}</div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="archive-field-row">
                  <input
                    className="archive-input"
                    type={showKey ? 'text' : 'password'}
                    placeholder="word-word-0000-word-word"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="archive-btn"
                    onClick={() => setShowKey((s) => !s)}
                  >
                    {showKey ? 'Hide' : 'Show'}
                  </button>
                </div>
                <button
                  type="submit"
                  className="archive-btn primary"
                  disabled={!envelope || !keyInput.trim() || unlocking}
                >
                  {unlocking ? 'Deriving Key & Decrypting...' : 'Unlock Archive'}
                </button>
              </form>
            )}

            {authErr && <div className="archive-error">{authErr}</div>}

            <div className="archive-meta-foot">
              <span>CIPHER: AES-256-GCM · PBKDF2-SHA256 (600,000 ITER)</span>
              <span>
                LAST SYNCED: {envelope ? envelope.updated_utc : 'loading...'}
                {envelope && envelope.doc_count ? ` · ${envelope.doc_count} SOURCE DOCS` : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="archive-shell">
      <header className="archive-topbar">
        <div className="archive-topbar-left">
          <button
            type="button"
            className="archive-brand-btn"
            onClick={() => handleOpenDoc(null)}
          >
            RESEARCH ARCHIVE
          </button>
          <span className="archive-updated">
            {refreshMsg || `SYNCED ${bundle.updated_utc}`}
          </span>
        </div>
        <div className="archive-topbar-controls">
          <input
            className="archive-search"
            type="search"
            placeholder="Search current doc..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {docCount > 0 && (
            <button
              type="button"
              className={`archive-btn ${showLibrary ? 'active' : ''}`}
              onClick={() => setShowLibrary((v) => !v)}
            >
              Source Docs ({docCount})
            </button>
          )}
          <button type="button" className="archive-btn" onClick={handleRefresh}>
            Refresh
          </button>
          <button type="button" className="archive-btn" onClick={handleDownload}>
            Download .md
          </button>
          <button type="button" className="archive-btn" onClick={() => window.print()}>
            Print / PDF
          </button>
          <button type="button" className="archive-btn" onClick={handleLock}>
            Lock
          </button>
        </div>
      </header>

      {showLibrary && (
        <div className="archive-library-drawer">
          <div className="archive-library-inner">
            <div className="archive-library-head">
              <div>
                <p className="archive-eyebrow" style={{ marginBottom: 4 }}>
                  Encrypted Primary Source Library ({docCount} Documents)
                </p>
                <p className="archive-lock-desc" style={{ marginBottom: 0 }}>
                  Click any document to read its complete decrypted source inside this vault.
                </p>
              </div>
              <button
                type="button"
                className="archive-btn"
                onClick={() => handleOpenDoc(null)}
              >
                Master Compendium
              </button>
            </div>
            <div className="archive-library-grid">
              {groupedDocs.map(([group, docs]) => (
                <div key={group} className="archive-library-group">
                  <p className="archive-toc-title">{group}</p>
                  {docs.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`archive-library-item ${activeDocId === d.id ? 'current' : ''}`}
                      onClick={() => handleOpenDoc(d.id)}
                    >
                      <span className="archive-library-name">{d.name}</span>
                      <span className="archive-library-path">{d.id}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="archive-layout">
        <aside className="archive-toc">
          {activeDocObj && (
            <button
              type="button"
              className="archive-back-btn"
              onClick={() => handleOpenDoc(null)}
            >
              ← Back to Master Compendium
            </button>
          )}
          <p className="archive-toc-title">
            {activeDocObj ? activeDocObj.name : 'Contents'}
          </p>
          <ul className="archive-toc-list">
            {parsed.toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`archive-toc-link lvl-${item.level}`}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        </aside>

        <main className="archive-article">
          {activeDocObj && (
            <div className="archive-doc-banner">
              <div>
                <span className="archive-eyebrow" style={{ marginBottom: 2, display: 'block' }}>
                  {activeDocObj.group}
                </span>
                <code className="archive-doc-banner-path">{activeDocObj.id}</code>
              </div>
              <button
                type="button"
                className="archive-btn"
                onClick={() => handleOpenDoc(null)}
              >
                ← Master Compendium
              </button>
            </div>
          )}

          {search.trim() && (
            <div className="archive-match-banner">
              Filter highlight: &ldquo;{search.trim()}&rdquo; — {matchCount} match
              {matchCount === 1 ? '' : 'es'} in {activeDocObj ? activeDocObj.name : 'Master Compendium'}
            </div>
          )}

          {parsed.blocks.map((blk, idx) => {
            const k = `b-${idx}`;
            if (blk.type === 'hr') return <hr key={k} className="archive-hr" />;
            if (blk.type === 'heading') {
              const Tag = `h${blk.level}`;
              return (
                <Tag key={k} id={blk.id}>
                  {renderInline(blk.text, search, k, handleOpenDoc)}
                </Tag>
              );
            }
            if (blk.type === 'p') {
              return <p key={k}>{renderInline(blk.text, search, k, handleOpenDoc)}</p>;
            }
            if (blk.type === 'code') {
              return (
                <pre key={k} className="archive-pre">
                  <code>{highlightText(blk.text, search, k)}</code>
                </pre>
              );
            }
            if (blk.type === 'quote') {
              return (
                <blockquote key={k} className="archive-quote">
                  {blk.lines.map((ql, qi) => (
                    <p key={`${k}-q${qi}`}>
                      {renderInline(ql, search, `${k}-q${qi}`, handleOpenDoc)}
                    </p>
                  ))}
                </blockquote>
              );
            }
            if (blk.type === 'ul') {
              return (
                <ul key={k}>
                  {blk.items.map((it, ii) => (
                    <li key={`${k}-li${ii}`}>
                      {renderInline(it, search, `${k}-li${ii}`, handleOpenDoc)}
                    </li>
                  ))}
                </ul>
              );
            }
            if (blk.type === 'ol') {
              return (
                <ol key={k}>
                  {blk.items.map((it, ii) => (
                    <li key={`${k}-li${ii}`}>
                      {renderInline(it, search, `${k}-li${ii}`, handleOpenDoc)}
                    </li>
                  ))}
                </ol>
              );
            }
            if (blk.type === 'table') {
              return (
                <div key={k} className="archive-table-wrap">
                  <table className="archive-table">
                    <thead>
                      <tr>
                        {blk.headers.map((h, hi) => (
                          <th key={`${k}-th${hi}`}>
                            {renderInline(h, search, `${k}-th${hi}`, handleOpenDoc)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {blk.rows.map((row, ri) => (
                        <tr key={`${k}-tr${ri}`}>
                          {row.map((cell, ci) => (
                            <td key={`${k}-td${ri}-${ci}`}>
                              {renderInline(cell, search, `${k}-td${ri}-${ci}`, handleOpenDoc)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            return null;
          })}
        </main>
      </div>
    </div>
  );
};

export default ArchivePage;
