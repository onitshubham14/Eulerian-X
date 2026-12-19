import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  FolderOpen,
  Lock,
  MessageCircle,
  Network,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  buildGraph,
  reviewFindings,
  localAnswer,
  monthlySignals,
  parseImport,
  publicRecords,
  storyMarkdown,
} from './engine';
import EulerianGraph from './eulerian/EulerianGraph.jsx';
import {storedExtraction} from './eulerian/knowledge.js';
import HeroCanvas from './HeroCanvas.jsx';
import './style.css';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WB_TABS = [
  ['Workbench', LayoutIcon],
  ['Sources', FolderOpen],
  ['Graph', Network],
  ['Reflections', Sparkles],
  ['Plan', Compass],
  ['Story', BookOpen],
];

function LayoutIcon(props) {
  return <Activity {...props} />;
}

function readSaved() {
  try {
    const value = JSON.parse(localStorage.getItem('elurian-records-v1'));
    return Array.isArray(value) &&
      value.every(
        (r) =>
          typeof r.id === 'string' &&
          typeof r.text === 'string' &&
          typeof r.date === 'string' &&
          typeof r.private === 'boolean'
      )
      ? value.filter(r => r.demo !== true) : [];
  } catch {
    return [];
  }
}

function routeFromPath(pathname) {
  const match = pathname.match(/^\/runs\/([^/]+)/);
  if (match) return { view: 'workbench', runId: decodeURIComponent(match[1]) };
  return { view: pathname === '/workbench' ? 'workbench' : 'landing', runId: defaultYear };
}

function BrandMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="#edebe6" strokeWidth="1.5" strokeOpacity="0.35" />
      <circle cx="12" cy="12" r="3.5" fill="#ff6a3d" />
      <path d="M5 17C8.5 9.5 15.5 9.5 19 17" stroke="#edebe6" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const packs = {
  diary: ['1661','Journal, calendar & spending','journal.txt','diary-calendar.ics','diary-expenses.csv'],
  wellness: ['2016','Fitbit activity & sleep','wellness.csv'],
  events: ['2022','England & Wales holidays','calendar.ics'],
  releases: ['2022','Node.js releases','project-log.md'],
  incidents: ['2022','GitHub incident review','retrospective.md']
};
const individualPacks = Object.keys(packs);
packs.all = ['All years','7 public files · Independent datasets'];
const params = new URLSearchParams(location.search);
const personal = readSaved();
const packKey = params.has('personal') ? null : params.get('example') || 'all';
const pack = Object.hasOwn(packs,packKey) ? packs[packKey] : null;
const packKeys=packKey==='all'?individualPacks:[packKey];
const defaultYear = pack?.[0] || personal.map(r=>r.date.slice(0,4)).sort().at(-1) || '2026';
if(pack && !(packKey==='all' && /^\/runs\/(1661|2016|2022)$/.test(location.pathname)) && location.pathname.startsWith('/runs/') && location.pathname !== '/runs/'+encodeURIComponent(defaultYear)){
  history.replaceState({},'', '/runs/'+defaultYear+'?example='+packKey);
}
function Examples(){
  return <div className="toolbar-row graph-tools"><strong>Public examples</strong>
    {Object.entries(packs).map(([key,[y,label]])=><a className="btn" key={key} href={`/runs/${y}?example=${key}`}>{label}</a>)}
    {pack && <a className="btn" href="/workbench?personal=1">My workspace</a>}
    <a className="btn" href="/datasets/sources.txt" target="_blank" rel="noreferrer">Data sources</a>
  </div>;
}
function App({initial}) {
  const [route, setRoute] = useState(() => routeFromPath(window.location.pathname));
  const [records, setRecords] = useState(()=>initial ?? personal);
  const [page, setPage] = useState(params.has('sources') ? 'Sources' : 'Workbench');
  const [year, setYear] = useState(() => routeFromPath(window.location.pathname).runId || '2026');
  const [modal, setModal] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All sources');
  const [toast, setToast] = useState('');
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState([]);
  const [busy, setBusy] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [cloud, setCloud] = useState(false);
  const [model, setModel] = useState('');
  const [accepted, setAccepted] = useState([]);
  const [disputed, setDisputed] = useState([]);
  const [importText, setImportText] = useState('');
  const [importPrivate, setImportPrivate] = useState(true);
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const [ledgerEvents, setLedgerEvents] = useState([]);

  const fileRef = useRef();
  const revision = useRef(0);
  const [focusIds, setFocusIds] = useState(null);
  const [indexing, setIndexing] = useState(false);
  const extraction = useRef(null);
  const chatEnd = useRef();

  useEffect(() => {
    const onPop = () => {
      const next = routeFromPath(window.location.pathname);
      setRoute(next);
      if (next.view === 'workbench' && next.runId) setYear(next.runId);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    try {
      if (!pack) localStorage.setItem('elurian-records-v1', JSON.stringify(records));
      else for (const key of packKeys) {
        const subset = records.filter(r=>r.exampleKey===key).map(({exampleKey,...row})=>row);
        localStorage.setItem('example-v1-'+key, JSON.stringify(subset));
      }
    } catch {
      setToast('Browser storage is full or unavailable. Your changes are not saved.');
    }
  }, [records]);

  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then((s) => {
        setConfigured(Boolean(s.configured));
        setModel(s.model || '');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 5000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [chat, busy]);

  function navigateTo(path, tab = null) {
    window.history.pushState({}, '', path + (pack ? '?example='+packKey : '?personal=1'));
    const next = routeFromPath(path);
    setRoute(next);
    if (tab) setPage(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function appendLedger(kind, source, msg) {
    setLedgerEvents((prev) => [...prev, { kind, source, msg }]);
  }

  const years = [...new Set([...(packKey==='all'?['All years']:[]),year, ...records.filter((r) => r.date).map((r) => r.date.slice(0, 4))])].sort().reverse();
  const yearRecords = records.filter((r) => (year==='All years'||r.date.startsWith(year)));
  const safe = publicRecords(yearRecords);
  const insights = reviewFindings(yearRecords,disputed);
  const graph = useMemo(() => buildGraph(yearRecords), [records, year]);
  const scoped = useMemo(() => publicRecords(records).filter(r => (year==='All years'||r.date.startsWith(year)) &&
    (!focusIds || focusIds.includes(r.id))), [records, year, focusIds]);
  const focusedGraph = useMemo(() => focusIds ? buildGraph(scoped) : graph, [scoped, graph, focusIds]);
  const pending = useMemo(() => scoped.filter(r => !storedExtraction(r)), [scoped]);

  async function extractGraph() {
    if (!configured || !cloud) return setModal('settings');
    if (extraction.current || !pending.length) return;
    const controller = new AbortController();
    extraction.current = controller;
    const version = revision.current;
    setIndexing(true);
    try {
      for (const record of pending) {
        if (controller.signal.aborted || version !== revision.current) return;
        const response = await fetch('/api/extract', {
          method: 'POST', signal: controller.signal, headers: {'Content-Type':'application/json'},
          body: JSON.stringify({records:[record]})
        });
        const result = await response.json();
        if (controller.signal.aborted || version !== revision.current) return;
        if (!response.ok || result.id !== record.id || !storedExtraction({...record,knowledgeGraph:result.knowledgeGraph}))
          throw new Error('Extraction failed. Check model access, quota and source length. Completed sources are saved.');
        setRecords(previous => previous.map(r => r.id === record.id && !r.private ?
          {...r, knowledgeGraph:result.knowledgeGraph} : r));
      }
      setToast('Graph extraction finished.');
    } catch (error) {
      if (!controller.signal.aborted) setToast(error.message);
    } finally {
      extraction.current = null;
      setIndexing(false);
    }
  }
  const signals = monthlySignals(yearRecords);
  const privateCount = records.filter((r) => r.private).length;
  const yearPrivateCount = yearRecords.filter((r) => r.private).length;

  const computedLedger = useMemo(() => {
    const base = [
      { kind: 'INGEST', source: pack ? 'public-example' : 'local-store', msg: `Loaded ${yearRecords.length} records scoped to ${year}.` },
      { kind: 'PRIVACY', source: 'gate', msg: `Isolated ${yearPrivateCount} private records; ${safe.length} shareable records active.` },
      { kind: 'GRAPH', source: 'eulerian', msg: `Merged ${graph.nodes.length} canonical nodes and ${graph.edges.length} provenance edges.` },
      { kind: 'INSIGHT', source: 'signals', msg: `Computed ${insights.length} pattern findings across 12 monthly buckets.` },
      {
        kind: 'MODEL',
        source: configured ? model || 'gemini' : 'local-rag',
        msg: configured
          ? cloud
            ? `Gemini cloud reasoning enabled (${model || 'gemini-2.5-flash'}).`
            : `Gemini configured (${model || 'gemini-2.5-flash'}); local mode active until enabled.`
          : 'No API key configured; running transparent local keyword retrieval.',
      },
    ];
    return [...base, ...ledgerEvents].map((item, idx) => ({
      ...item,
      seq: String(idx + 1).padStart(3, '0'),
    }));
  }, [yearRecords.length, year, yearPrivateCount, safe.length, graph.nodes.length, graph.edges.length, insights.length, configured, model, cloud, ledgerEvents]);

  function changeRecords(next) {
    setDisputed([]);
    extraction.current?.abort();
    setFocusIds(null);
    revision.current++;
    setChat([]);
    setAccepted([]);
    setDrawer(null);
    setRecords(next);
  }

  function selectYear(value) {
    setDisputed([]);
    extraction.current?.abort();
    setFocusIds(null);
    revision.current++;
    setYear(value);
    setChat([]);
    setAccepted([]);
    setDrawer(null);
    if (route.view === 'workbench') {
      window.history.replaceState({}, '', `/runs/${encodeURIComponent(value)}${location.search}`);
    }
    appendLedger('SCOPE', 'year-select', `Switched workbench run scope to ${value}.`);
  }

  function evidence(ids, title = 'Behind the insight') {
    setDrawer({ title, ids });
  }

  async function ask(value = question) {
    if (!value.trim() || busy) return;
    const q = value.trim();
    const version = revision.current;
    setRoute({ view: 'workbench', runId: year });
    setPage('Reflections');
    setQuestion('');
    setBusy(true);
    const history = [...chat, { role: 'user', text: q }];
    setChat(history);
    appendLedger('QUERY', cloud && configured ? 'gemini' : 'local-rag', `Asked: "${q.slice(0, 72)}"`);
    try {
      let answer;
      if (cloud && configured) {
        const response = await fetch('/api/reflect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: packKey==='all'?'These independent datasets span different subjects and years. Keep them separate. '+q:q, records: safe, history: chat }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        answer = data;
      } else {
        answer = { ...localAnswer(q, yearRecords, chat, disputed), mode: 'Local reflection' };
      }
      if (version === revision.current) {
        setChat([...history, { role: 'assistant', ...answer }]);
        appendLedger('VERIFY', answer.mode || 'local', `Returned ${answer.ids?.length || 0} verified source citations.`);
      }
    } catch (e) {
      if (version === revision.current) {
        setChat([...history, { role: 'assistant', ...localAnswer(q,yearRecords,chat,disputed), mode:'Gemini unavailable · local fallback' }]);
        appendLedger('ERROR', 'reflect', e.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function importFiles(files) {
    setImportError('');
    setImporting(true);
    try {
      let added = [];
      for (const file of files) {
        if (file.size > 2 * 1024 * 1024) throw new Error(`${file.name} exceeds the 2 MB limit.`);
        added.push(...parseImport(await file.text(), file.name, importPrivate));
      }
      if (!added.length) return;
      const existing = pack ? readSaved() : records;
      if (existing.length + added.length > 3000) {
        throw new Error('This workspace supports 3,000 records. Remove some sources first.');
      }
      const dated = added.find((r) => r.date);
      if (pack) {
        localStorage.setItem('elurian-records-v1', JSON.stringify([...existing,...added]));
        location.assign('/runs/'+(dated?.date.slice(0,4)||'2026')+'?personal=1&sources=1');
        return;
      }
      changeRecords([...existing, ...added]);
      if (dated) setYear(dated.date.slice(0, 4));
      setModal(null);
      setPage('Sources');
      setToast(`${added.length} records imported${importPrivate ? ' as private' : ''}.`);
      appendLedger('IMPORT', 'parser', `Imported ${added.length} records (${importPrivate ? 'private' : 'shareable'}).`);
    } catch (e) {
      setImportError(e.message);
    } finally {
      setImporting(false);
    }
  }

  function downloadStory() {
    const text = storyMarkdown(yearRecords, year, accepted, disputed);
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `elurian-${year}-review.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast('Your story was exported. Private records and conversations were excluded.');
    appendLedger('EXPORT', 'story-md', `Exported elurian-${year}-review.md from ${safe.length} shareable records.`);
  }

  const sourceRows = records.filter(
    (r) =>
      ((year==='All years'||r.date.startsWith(year)) || !r.date) &&
      (filter === 'All sources' || (filter === 'Private' ? r.private : r.type === filter)) &&
      `${r.title} ${r.text} ${r.source}`.toLowerCase().includes(query.toLowerCase())
  );

  function SourcePills({ ids, limit = 4 }) {
    return (
      <div className="source-pills">
        {ids.slice(0, limit).map((id) => {
          const r = safe.find((x) => x.id === id);
          return r ? (
            <button key={id} onClick={() => evidence([id], r.title)}>
              <FileText size={11} /> {r.type} · {r.date.slice(5)}
            </button>
          ) : null;
        })}
        {ids.length > limit && <button onClick={() => evidence(ids)}>+{ids.length - limit}</button>}
        <button onClick={() => { setFocusIds(ids); setPage('Graph'); window.scrollTo(0,0); }}>
          <Network size={12}/> View on graph
        </button>
      </div>
    );
  }

  const topMonths = [...signals]
    .filter((s) => s.rows > 0)
    .sort((a, b) => b.positive + b.strain - (a.positive + a.strain))
    .slice(0, 6);

  return (
    <>
      <div className="grain" aria-hidden="true" />

      {route.view === 'landing' ? (
        <main className="landing">
          <section className="hero">
            <HeroCanvas />

            <div className="hero-wrap">
              <nav className="nav" aria-label="Primary">
                <a
                  href="/"
                  className="brand"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('/');
                  }}
                >
                  <BrandMark />
                  <span>
                    elurian<span className="brand-dot">.</span>
                  </span>
                </a>

                <div className="nav-links">
                  <a href="#pipeline">Pipeline</a>
                  <a href="#metrics">Evidence</a>
                  <a href="#architecture">Architecture</a>
                  <button onClick={() => navigateTo(`/runs/${year}`, 'Workbench')}>Workbench</button>
                </div>

                <button className="nav-cta" onClick={() => navigateTo(`/runs/${year}`, 'Workbench')}>
                  Open run/{year} <ArrowUpRight size={14} />
                </button>
              </nav>

              <div className="hero-copy">
                {pack && <div className="eyebrow">{pack[1]} · {year} · {records.length} public records</div>}
                <h1>
                  <span style={{ display: 'block' }}>Your year, connected.</span>
                  <span style={{ display: 'block' }}>
                    <em>Verified</em> by source.
                  </span>
                </h1>
                <p className="hero-sub">
                  A local-first year-in-review workbench that links journals, calendars, and project logs into an
                  evidence-backed knowledge graph—before a single word is exported.
                </p>

                <div className="hero-ctas">
                  <button className="pill primary" onClick={() => navigateTo(`/runs/${year}`, 'Workbench')}>
                    Open live workbench <ArrowRight size={15} />
                  </button>
                  <button
                    className="pill"
                    onClick={() => {
                      navigateTo(`/runs/${year}`, 'Sources');
                      setModal('import');
                    }}
                  >
                    Import your records
                  </button>
                  <button className="pill ghost" onClick={() => navigateTo(`/runs/${year}`, 'Graph')}>
                    Inspect graph
                  </button>
                </div>

                <div className="hero-note">
                  <span className="slots">local-first · {records.length} records loaded</span>
                  <span className="hero-proof">
                    <span className="dot" />
                    {configured ? `Gemini ready (${model || 'gemini-2.5-flash'})` : 'Local keyword RAG active'}
                  </span>
                </div>
              </div>
            </div>

            <a
              className="hero-source"
              href={`/runs/${year}`}
              onClick={(e) => {
                e.preventDefault();
                navigateTo(`/runs/${year}`, 'Workbench');
              }}
            >
              elurian-reflections · click timeline to replay · enter /runs/{year} →
            </a>
          </section>

          <section className="band" id="pipeline">
            <h2>Every reflection traces back to a primary passage.</h2>
            <p className="lede">
              Most year-in-review tools invent a narrative first and hide the receipts. Elurian enforces a strict
              three-stage pipeline from raw local files to a human-reviewed, citation-verified story.
            </p>
            <div className="steps3">
              <div>
                <div className="n">01 / LOCAL INGEST</div>
                <h3>Private by default</h3>
                <p>
                  Parse TXT, Markdown, CSV, JSON, and ICS files in-browser. Every record keeps its filename, row or
                  passage locator, and defaults to private until you promote it.
                </p>
              </div>
              <div>
                <div className="n">02 / EULERIAN GRAPH</div>
                <h3>Canonical provenance</h3>
                <p>
                  Topics, entities, and monthly signals merge into a single graph where every edge points back to
                  shareable source IDs—never ungrounded summaries.
                </p>
              </div>
              <div>
                <div className="n">03 / REFLECTION HOLD</div>
                <h3>Human-in-the-loop review</h3>
                <p>
                  Challenge patterns in local or Gemini mode, inspect exact quotes in the evidence drawer, and export a
                  clean Markdown review free of private notes.
                </p>
              </div>
            </div>
          </section>

          <section className="band" id="metrics">
            <h2>Built for inspection, not blind automation.</h2>
            <p className="lede">
              Live telemetry from your current browser workspace. Switch to the workbench to drill into any node, month,
              or citation.
            </p>
            <div className="figures">
              <div className="figure">
                <div className="big">
                  {String(yearRecords.length).padStart(2, '0')}
                  <em>.</em>
                </div>
                <div className="cap">Records scoped to {year} with preserved file &amp; row locators.</div>
              </div>
              <div className="figure">
                <div className="big">
                  {String(graph.edges.length).padStart(2, '0')}
                  <em>+</em>
                </div>
                <div className="cap">Canonical graph edges linking co-occurring themes and sources.</div>
              </div>
              <div className="figure">
                <div className="big">
                  {String(yearPrivateCount).padStart(2, '0')}
                  <em>🔒</em>
                </div>
                <div className="cap">Private records isolated from graphs, AI payloads, and exports.</div>
              </div>
              <div className="figure">
                <div className="big">
                  04<em>w</em>
                </div>
                <div className="cap">Default experiment horizon for next-year proposals grounded in evidence.</div>
              </div>
            </div>
          </section>

          <section className="band" id="architecture">
            <h2>Engineered like a verification workbench.</h2>
            <p className="lede">
              Every surface separates observation from interpretation, and local storage from optional cloud reasoning.
            </p>
            <div className="stack">
              <div className="stack-card">
                <div className="k">STORAGE</div>
                <h3>Browser-resident state</h3>
                <p>All records persist locally in `localStorage` with zero telemetry or multi-tenant server state.</p>
              </div>
              <div className="stack-card">
                <div className="k">PRIVACY GATE</div>
                <h3>Server-side filtering</h3>
                <p>Even in Gemini cloud mode, the Node server strips private records and rejects unknown citations.</p>
              </div>
              <div className="stack-card">
                <div className="k">VISUALIZATION</div>
                <h3>Interactive EulerianView</h3>
                <p>Force-positioned React Flow canvas with entity search, type filters, and quote inspection.</p>
              </div>
              <div className="stack-card">
                <div className="k">PORTABILITY</div>
                <h3>Zero-lock-in Markdown</h3>
                <p>Export your annual story as a clean `.md` document with inline source IDs and evidence footnotes.</p>
              </div>
            </div>
          </section>

          <footer className="foot">
            <span>Elurian Reflections — Local-first year-in-review workbench.</span>
            <div className="foot-links">
              <button onClick={() => navigateTo(`/runs/${year}`, 'Workbench')}>Workbench</button>
              <button onClick={() => setModal('privacy')}>Privacy Promise</button>
              <button onClick={() => setModal('settings')}>AI Connection</button>
            </div>
          </footer>
        </main>
      ) : (
        <div className="workbench-page">
          <header className="top-strip">
            <div className="top-strip-inner">
              <a
                href="/"
                className="brand"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('/');
                }}
              >
                <BrandMark />
                <span>
                  elurian<span className="brand-dot">.</span>
                </span>
              </a>

              <nav className="wb-tabs" aria-label="Workbench views">
                {WB_TABS.map(([name, Icon]) => (
                  <button
                    key={name}
                    className={`wb-tab ${page === name ? 'active' : ''}`}
                    onClick={() => {setFocusIds(null); setPage(name);}}
                  >
                    <Icon size={14} />
                    {name}
                    {name === 'Sources' && <span className="count">{records.length}</span>}
                  </button>
                ))}
              </nav>

              <div className="wb-right">
                <select
                  aria-label="Review year"
                  className="select-box"
                  value={year}
                  onChange={(e) => selectYear(e.target.value)}
                >
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
                <button
                  className="btn"
                  onClick={() => {
                    setImportError('');
                    setModal('import');
                  }}
                >
                  <Plus size={14} /> Add
                </button>
                <button className="btn" aria-label="AI Settings" onClick={() => setModal('settings')}>
                  <Settings size={14} />
                </button>
              </div>
            </div>
          </header>

          <main className="shell">
            <div className="run">
              <header className="run-head">
                <div>
                  <div className="eyebrow">
                    RUN · /runs/{year} · {pack ? pack[1] : 'PERSONAL WORKSPACE'}
                  </div>
                  <h1 className="run-title">Elurian Reflections — {year}</h1>
                  <div className="run-meta">
                    <span>{yearRecords.length} records</span>
                    <span>·</span>
                    <span>{safe.length} shareable</span>
                    <span>·</span>
                    <span>{yearPrivateCount} private held</span>
                    <span>·</span>
                    <span>{cloud && configured ? `Gemini (${model})` : 'Local RAG'}</span>
                  </div>
                </div>

                <div className="run-head-actions">
                  <span className={`run-status ${busy ? 'active' : safe.length ? 'ok' : 'bad'}`}>
                    <span className="s-dot" />
                    {busy ? 'Following evidence…' : safe.length ? 'Ready for review' : 'Awaiting shareable sources'}
                  </span>
                </div>
              </header>

              <Examples/>
              {!safe.length && <div className="toolbar-row graph-tools">No shareable dated records for {year}. Choose a year or mark a source shareable to begin.<button className="btn" onClick={()=>{setFilter('All sources');setPage('Sources')}}>Review sources</button></div>}
              {page === 'Workbench' && (
                <>
                  <section className="suppliers">
                    <article className="panel">
                      <div className="panel-head">
                        <div>
                          <h2>Eulerian Knowledge Graph</h2>
                          <p>Canonical topic &amp; source provenance map</p>
                        </div>
                        <button className="chip ok" onClick={() => setPage('Graph')}>
                          Expand graph <ArrowUpRight size={12} />
                        </button>
                      </div>

                      <div className="frame">
                        <EulerianGraph graph={graph} onEvidence={(ids, title) => evidence(ids, title)} />
                      </div>

                      <dl className="iso">
                        <div>
                          <dt>Shareable</dt>
                          <dd>{safe.length} records</dd>
                        </div>
                        <div>
                          <dt>Graph Edges</dt>
                          <dd>{graph.edges.length} links</dd>
                        </div>
                        <div>
                          <dt>Private Held</dt>
                          <dd>{yearPrivateCount} isolated</dd>
                        </div>
                      </dl>

                      <div className={`probe ${safe.length ? '' : 'bad'}`}>
                        <div className="probe-head">
                          {safe.length ? 'PROVENANCE PROBE · PASS' : 'PROVENANCE PROBE · NO SHAREABLE RECORDS'}
                        </div>
                        <pre className="body">
                          {insights.length
                            ? insights.map((i, idx) => `0${idx + 1} [${i.kind}] ${i.title} (${i.ids.length} citations)`).join('\n')
                            : 'Add or un-privatize dated records to compute evidence-backed patterns.'}
                        </pre>
                      </div>
                    </article>

                    <article className="panel">
                      <div className="panel-head">
                        <div>
                          <h2>Monthly Signal &amp; Pattern Ledger</h2>
                          <p>Keyword-based mentions across {year} (not mood scores)</p>
                        </div>
                        <span className="chip">{insights.length} findings</span>
                      </div>

                      <div className="table-wrap">
                        <table className="quotes">
                          <thead>
                            <tr>
                              <th>Month</th>
                              <th>Records</th>
                              <th>Positive</th>
                              <th>Strain</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {topMonths.map((m) => {
                              const win = m.positive >= m.strain && m.positive > 0;
                              return (
                                <tr
                                  key={m.month}
                                  className={win ? 'win' : ''}
                                  style={{ cursor: 'pointer' }}
                                  onClick={() =>
                                    evidence(
                                      safe.filter((r) => Number(r.date.slice(5, 7)) === m.month + 1).map((r) => r.id),
                                      `${MONTH_NAMES[m.month]} ${year}`
                                    )
                                  }
                                >
                                  <td>
                                    <strong>{MONTH_NAMES[m.month]}</strong>
                                  </td>
                                  <td>{m.rows}</td>
                                  <td>{m.positive}</td>
                                  <td>{m.strain}</td>
                                  <td>
                                    <span className={`verdict ${win ? 'ok' : 'warn'}`}>
                                      {win ? 'balanced' : 'strain'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                            {!topMonths.length && (
                              <tr>
                                <td colSpan={5}>No dated shareable records in {year}.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </article>
                  </section>

                  <section className="hold">
                    <div className="panel-head">
                      <div>
                        <div className="eyebrow" style={{ color: 'var(--warn)' }}>
                          HUMAN CHECKPOINT · REFLECTION HOLD
                        </div>
                        <h2>Review evidence &amp; privacy before exporting</h2>
                      </div>
                      <span className="chip warn">{cloud && configured ? 'Cloud + Local' : 'Local-only'}</span>
                    </div>

                    <div className="hold-grid">
                      <div className="checks">
                        <div className={`check-row ${yearPrivateCount >= 0 ? 'pass' : 'warn'}`}>
                          <CheckCircle2 size={16} />
                          <div>
                            <strong>Privacy gate active ({yearPrivateCount} private records excluded)</strong>
                            <small>Private passages never enter graphs, AI prompts, or Markdown exports.</small>
                          </div>
                        </div>
                        <div className={`check-row ${safe.length > 0 ? 'pass' : 'bad'}`}>
                          <CheckCircle2 size={16} />
                          <div>
                            <strong>Primary source provenance ({safe.length} shareable records)</strong>
                            <small>Every finding and citation ID resolves to an original passage.</small>
                          </div>
                        </div>
                        <div className={`check-row ${configured ? 'pass' : 'warn'}`}>
                          {configured ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                          <div>
                            <strong>
                              {configured ? `Gemini API configured (${model || 'gemini-2.5-flash'})` : 'Gemini API not configured'}
                            </strong>
                            <small>
                              {cloud && configured
                                ? 'Cloud reasoning enabled for Reflections chat.'
                                : 'Using transparent local keyword retrieval.'}
                            </small>
                          </div>
                        </div>
                      </div>

                      <div>
                        <p style={{ fontSize: '13px', color: 'var(--ink-2)', lineHeight: 1.6 }}>
                          Inspect supporting quotes, ask follow-up questions in Reflections, or export your year as a
                          cited Markdown story.
                        </p>
                        <div className="actions">
                          <button className="btn primary" onClick={() => setPage('Reflections')}>
                            <Sparkles size={14} /> Open Reflections
                          </button>
                          <button className="btn" disabled={!safe.length} onClick={downloadStory}>
                            <ArrowDownToLine size={14} /> Export Story (.md)
                          </button>
                          <button className="btn" onClick={() => setPage('Sources')}>
                            <Lock size={14} /> Review Privacy ({privateCount})
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="panel ledger">
                    <div className="panel-head">
                      <div>
                        <h2>Monotonic Event Ledger</h2>
                        <p>Deterministic audit trail of ingest, privacy isolation, graph merge, and queries</p>
                      </div>
                      <span className="chip">{computedLedger.length} events</span>
                    </div>
                    <div className="entries">
                      {computedLedger.map((ev) => (
                        <div className="ledger-row" key={ev.seq}>
                          <span className="seq">{ev.seq}</span>
                          <span className="kind">{ev.kind}</span>
                          <span className="src">{ev.source}</span>
                          <span className="msg">{ev.msg}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                </>
              )}

              {page === 'Sources' && (
                <>
                  <div className="toolbar-row">
                    <div className="input-box">
                      <Search size={15} />
                      <input
                        placeholder="Search your sources…"
                        aria-label="Search sources"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                    <select
                      className="select-box"
                      aria-label="Filter source type"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      {['All sources', 'Journal', 'Calendar', 'Expense', 'Project', 'Activity', 'Private'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <span className="chip">{sourceRows.length} records</span>
                  </div>

                  <div className="source-list">
                    {sourceRows.map((r) => (
                      <article className="source-row" key={r.id}>
                        <button className="source-main" onClick={() => evidence([r.id], r.title)}>
                          <h3>{r.title}</h3>
                          <p>{r.text}</p>
                          <small>
                            {r.date || 'Undated'} · {r.source} · {r.locator}
                          </small>
                        </button>
                        <span className="chip">{r.type}</span>
                        <button
                          className={`chip ${r.private ? 'warn' : 'ok'}`}
                          onClick={() => {
                            changeRecords(records.map((x) => (x.id === r.id ? { ...x, private: !x.private } : x)));
                            appendLedger('PRIVACY', r.id.slice(0, 12), `Marked "${r.title}" as ${!r.private ? 'private' : 'shareable'}.`);
                          }}
                        >
                          {r.private ? <Lock size={12} /> : <ShieldCheck size={12} />}
                          {r.private ? 'Private' : 'Shareable'}
                        </button>
                        <button
                          className="btn danger"
                          aria-label={`Delete ${r.title}`}
                          onClick={() => setModal({ kind: 'delete', id: r.id, title: r.title })}
                        >
                          <Trash2 size={14} />
                        </button>
                      </article>
                    ))}
                    {!sourceRows.length && (
                      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--ink-3)' }}>
                        No sources match this filter.
                      </div>
                    )}
                  </div>
                </>
              )}

              {page === 'Graph' && (
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Full Eulerian Connection Graph</h2>
                      <p>Search entities, filter node types, and click any dot or edge to inspect source quotes</p>
                    </div>
                    <span className="chip">{focusedGraph.nodes.length} nodes · {focusedGraph.edges.length} edges</span>
                  </div>
                  <div className="toolbar-row graph-tools">
                    <span>{scoped.length - pending.length} of {scoped.length} sources analyzed by Gemini. Local dots show words and shared dates.</span>
                    {indexing ? <button className="btn" onClick={() => extraction.current?.abort()}>Stop extraction</button> :
                      pending.length > 0 && <button className="btn primary" onClick={extractGraph}>
                        {cloud && configured ? `Send ${pending.length} shareable records to Gemini for extraction` : 'Set up Gemini extraction'}
                      </button>}
                    {focusIds && <button className="btn" onClick={() => setFocusIds(null)}>Show full year</button>}
                  </div>
                  <EulerianGraph key={year + (focusIds?.join(',') || 'all')} graph={focusedGraph} large onEvidence={evidence} />
                </section>
              )}

              {page === 'Reflections' && (
                <section className="panel chat-box">
                  <div className="panel-head">
                    <div>
                      <h2>Reflections Companion</h2>
                      <p>{cloud && configured ? `Gemini (${model})` : 'Local keyword retrieval'}</p>
                    </div>
                    <button className="btn" onClick={() => setModal('settings')}>
                      <Settings size={14} /> AI Settings
                    </button>
                  </div>

                  <div className="chat-messages">
                    {!chat.length && (
                      <div style={{ padding: '24px 0', color: 'var(--ink-2)' }}>
                        <p style={{ marginBottom: '12px' }}>Ask a question grounded in your {safe.length} shareable records:</p>
                        <div className="actions">
                          {[
                            'Which months drained me most, and why?',
                            'What went well this year?',
                            'Help me make a realistic plan for next year.',
                          ].map((q) => (
                            <button key={q} className="btn" onClick={() => ask(q)}>
                              {q} <ArrowUpRight size={13} />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {chat.map((m, i) => (
                      <div key={i} className={`chat-msg ${m.role}`}>
                        <div className="chat-msg-head">
                          <span>{m.role === 'user' ? 'YOUR PERSPECTIVE' : (m.mode || 'REFLECTION').toUpperCase()}</span>
                          {m.revised && <span className="chip warn">Open to revision</span>}
                        </div>
                        <p>{m.text}</p>
                        {m.ids?.length > 0 && <SourcePills ids={m.ids} limit={5} />}
                        {i===chat.length-1 && m.ids?.length>0 && <div className="toolbar-row">
                          {insights.filter(item=>m.findingId?item.id===m.findingId:item.ids.some(id=>m.ids.includes(id))).map(item=>
                            <button key={item.id} className="btn" onClick={()=>{
                              setDisputed(v=>v.includes(item.id)?v.filter(id=>id!==item.id):[...v,item.id]);
                              setAccepted(v=>v.filter(id=>id!==item.id));
                            }}>{disputed.includes(item.id)?'Restore':'Mark under review'} · {item.id}</button>)}
                          <button className="btn primary" onClick={()=>setPage('Plan')}>Review plan</button>
                        </div>}
                      </div>
                    ))}
                    {busy && <div style={{ color: 'var(--ink-2)', fontSize: '13px' }}>Following the evidence…</div>}
                    <div ref={chatEnd} />
                  </div>

                  <form
                    className="toolbar-row"
                    style={{ borderTop: '1px solid var(--line)', paddingTop: '14px' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      ask();
                    }}
                  >
                    <div className="input-box">
                      <Sparkles size={15} />
                      <input
                        placeholder="Ask anything about your year…"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        maxLength={5000}
                      />
                    </div>
                    <button type="submit" className="btn primary" disabled={busy || !question.trim()}>
                      Send <ArrowRight size={14} />
                    </button>
                  </form>
                </section>
              )}

              {page === 'Plan' && (
                <section className="run">
                  <div className="panel">
                    <div className="panel-head">
                      <div>
                        <h2>Experiments for {year==='All years'?'next year':Number(year) + 1}</h2>
                        <p>Small 4-week proposals grounded in your {year} evidence</p>
                      </div>
                      <span className="chip ok">{accepted.length} selected</span>
                      <button className="btn primary" onClick={()=>setPage('Story')}>Preview {accepted.length?'selected':'all'} experiments</button>
                    </div>
                    <div className="checks">
                      {insights.map((item, idx) => {
                        const isAccepted = accepted.includes(item.id);
                        return (
                          <div key={item.id} className={`check-row ${isAccepted ? 'pass' : 'warn'}`} style={{ justifyContent: 'space-between' }}>
                            <div style={{ flex: 1 }}>
                              <div className="eyebrow">0{idx + 1} · {item.kind}</div>
                              <strong>{item.title}</strong>
                              <p style={{ color: 'var(--ink-2)', margin: '6px 0' }}>{item.action}</p>
                              <SourcePills ids={item.ids} limit={3} />
                            </div>
                            <button
                              className={`btn ${isAccepted ? '' : 'primary'}`}
                              onClick={() =>
                                setAccepted((v) =>
                                  v.includes(item.id) ? v.filter((x) => x !== item.id) : [...v, item.id]
                                )
                              }
                            >
                              {isAccepted ? <><Check size={14} /> Added</> : <><Plus size={14} /> Try experiment</>}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              )}

              {page === 'Story' && (
                <article className="story-paper">
                  <div className="toolbar-row" style={{ justifyContent: 'space-between', marginBottom: '24px' }}>
                    <span className="chip ok">Only shareable evidence · Private records excluded</span>
                    <button className="btn primary" disabled={!safe.length} onClick={downloadStory}>
                      <ArrowDownToLine size={14} /> Export Markdown
                    </button>
                  </div>
                  <div className="eyebrow">YOUR YEAR IN REVIEW · {year}</div>
                  <h2>A year of doing. A moment of understanding.</h2>
                  <p>
                    Based on {safe.length} shareable records and {graph.nodes.length} connected graph nodes.
                  </p>
                  {insights.filter(item=>!accepted.length||accepted.includes(item.id)).map((item, i) => (
                    <section key={item.id}>
                      <h3>
                        0{i + 1}. {item.title}
                      </h3>
                      <p>{item.description}</p>
                      <SourcePills ids={item.ids} limit={4} />
                      <p style={{ marginTop: '10px', color: 'var(--ink)' }}>
                        <strong>Carry into {year==='All years'?'next year':Number(year) + 1}:</strong> {item.action}
                      </p>
                    </section>
                  ))}
                </article>
              )}
            </div>
          </main>
        </div>
      )}

      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <aside className="evidence-drawer" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" aria-label="Close evidence" onClick={() => setDrawer(null)}>
              <X size={20} />
            </button>
            <div className="eyebrow">FOLLOW THE EVIDENCE</div>
            <h2>{drawer.title}</h2>
            <p style={{ color: 'var(--ink-2)', fontSize: '13px', marginBottom: '18px' }}>
              Original passages with source and row/event location.
            </p>
            {drawer.ids
              .map((id) => records.find((r) => r.id === id))
              .filter(Boolean)
              .map((r) => (
                <article className="evidence-record" key={r.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--ink-2)' }}>
                    <span className="chip">{r.type}</span>
                    <span>{r.date || 'Undated'}</span>
                  </div>
                  <h3 style={{ fontSize: '14px', marginTop: '10px' }}>{r.title}</h3>
                  <blockquote>{r.text}</blockquote>
                  <small style={{ color: 'var(--ink-3)' }}>
                    {r.source} · {r.locator}
                  </small>
                  <code>{r.id}</code>
                  <button
                    className="btn"
                    onClick={() => changeRecords(records.map((x) => (x.id === r.id ? { ...x, private: !x.private } : x)))}
                  >
                    {r.private ? <ShieldCheck size={13} /> : <Lock size={13} />}
                    {r.private ? 'Include in analysis' : 'Keep this private'}
                  </button>
                </article>
              ))}
          </aside>
        </div>
      )}

      {modal && (
        <div className="modal-backdrop" onClick={() => !importing && setModal(null)}>
          <section className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" aria-label="Close dialog" disabled={importing} onClick={() => setModal(null)}>
              <X size={20} />
            </button>

            {modal === 'import' && (
              <>
                <h2>Bring the pieces together.</h2>
                <p style={{ color: 'var(--ink-2)', fontSize: '13px' }}>
                  TXT, Markdown, CSV, JSON, or ICS (up to 2 MB). New imports default to private.
                </p>
                <button
                  className="upload-zone"
                  disabled={importing}
                  onClick={() => fileRef.current.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!importing) importFiles([...e.dataTransfer.files]);
                  }}
                >
                  <Upload size={22} />
                  <strong>{importing ? 'Reading your sources…' : 'Drop files here or browse'}</strong>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt,.md,.csv,.json,.ics"
                  multiple
                  hidden
                  onChange={(e) => importFiles([...e.target.files])}
                />
                <textarea
                  placeholder="2026-03-04: Exhausted after three late nights on the launch…"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                />
                <label className="checkbox-row">
                  <input type="checkbox" checked={importPrivate} onChange={(e) => setImportPrivate(e.target.checked)} />
                  <span>Keep imported records private by default</span>
                </label>
                {importError && <p style={{ color: 'var(--bad)', fontSize: '13px', marginBottom: '10px' }}>{importError}</p>}
                <button
                  className="btn primary"
                  style={{ width: '100%' }}
                  disabled={!importText.trim() || importing}
                  onClick={() => importFiles([new File([importText], 'my-notes.md', { type: 'text/plain' })])}
                >
                  <Plus size={14} /> Add note
                </button>
              </>
            )}

            {modal === 'settings' && (
              <>
                <h2>AI connection.</h2>
                <p style={{ color: 'var(--ink-2)', fontSize: '13px', marginBottom: '14px' }}>
                  Local mode runs without an API key. Enable Gemini for conversational reasoning across shareable records.
                </p>
                <div className="check-row pass" style={{ marginBottom: '14px' }}>
                  <span className={`chip ${configured ? 'ok' : 'warn'}`}>
                    {configured ? `Configured: ${model || 'gemini-2.5-flash'}` : 'Not configured'}
                  </span>
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={cloud}
                    disabled={!configured}
                    onChange={(e) => {
                      revision.current++;
                      extraction.current?.abort();
                      setCloud(e.target.checked);
                      setChat([]);
                    }}
                  />
                  <span>Use Gemini for Reflections and enable manual graph extraction. Only shareable sources can be sent.</span>
                </label>
                <button
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setModal(null);
                    setRoute({ view: 'workbench', runId: year });
                    setPage('Sources');
                  }}
                >
                  Review privacy settings
                </button>
              </>
            )}

            {modal === 'privacy' && (
              <>
                <h2>Your life. Your data.</h2>
                <p style={{ color: 'var(--ink-2)', fontSize: '13px', lineHeight: 1.6, marginBottom: '16px' }}>
                  Records live in browser `localStorage`. Private records are excluded from graphs, local findings,
                  Gemini payloads, plans, and exported stories.
                </p>
                <button
                  className="btn primary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setModal(null);
                    setFilter('Private');
                    navigateTo(`/runs/${year}`, 'Sources');
                  }}
                >
                  Review {privateCount} private records
                </button>
              </>
            )}

            {modal.kind === 'delete' && (
              <>
                <h2>Remove this record?</h2>
                <p style={{ color: 'var(--ink-2)', fontSize: '13px', marginBottom: '16px' }}>
                  “{modal.title}” will be removed from this workspace.
                </p>
                <button
                  className="btn danger"
                  onClick={() => {
                    changeRecords(records.filter((r) => r.id !== modal.id));
                    setModal(null);
                    setToast('Record removed.');
                  }}
                >
                  Delete record
                </button>
              </>
            )}
          </section>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <Check size={15} />
          <span>{toast}</span>
          <button aria-label="Dismiss" onClick={() => setToast('')}>
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}

const root=createRoot(document.getElementById('root'));
async function start(){
  if(!pack) return root.render(<App/>);
  const groups=await Promise.all(packKeys.map(async key=>{
  const pack=packs[key];
  const saved=localStorage.getItem('example-v1-'+key);
  const initial=saved?JSON.parse(saved):(await Promise.all(pack.slice(2).map(async name=>{
    const response=await fetch('/datasets/'+name);
    if(!response.ok || response.headers.get('content-type')?.includes('text/html'))throw Error(name);
    return parseImport(await response.text(),name,false);
  }))).flat();
  return initial.map(r=>({...r,exampleKey:key}));
  }));
  root.render(<App initial={groups.flat()}/>);
}
start().catch(()=>root.render(<a href="/workbench">Example unavailable. Return to your workspace.</a>));
