import { ArrowDownToLine, ArrowRight, ArrowUpRight, Check, Lock, Plus, Search, Settings, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import EulerianGraph from '../eulerian/EulerianGraph.jsx';

export function SourcesView({ sourceRows, query, setQuery, filter, setFilter, evidence, changeRecords, records, appendLedger, setModal }) {
  return (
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
  );
}

export function GraphView({ focusedGraph, scoped, pending, indexing, extraction, cloud, configured, extractGraph, focusIds, setFocusIds, year, evidence }) {
  return (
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
  );
}

export function ReflectionsView({ cloud, configured, model, setModal, chat, safe, ask, SourcePills, insights, setDisputed, disputed, setAccepted, setPage, busy, chatEnd, question, setQuestion }) {
  return (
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
  );
}

export function PlanView({ year, accepted, setPage, insights, SourcePills, setAccepted }) {
  return (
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
  );
}

export function StoryView({ safe, downloadStory, year, graph, insights, accepted, SourcePills }) {
  return (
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
  );
}
