import { PGlite, type Results } from '@electric-sql/pglite'
import { useState, type FormEvent, type KeyboardEvent } from 'react'
import './App.css'

// ブラウザ内で動く PostgreSQL（メモリ上。リロードすると消える）
// 最上位で作ることで、StrictMode でも DB が 1 つだけになる
const db = new PGlite()

const INITIAL_SQL = `CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL
);
INSERT INTO users (name) VALUES ('Alice'), ('Bob');
SELECT * FROM users;`

type Outcome =
  | { kind: 'ok'; results: Results[]; ms: number }
  | { kind: 'error'; message: string }

// セルの値を表示用の文字列にする
function formatCell(value: unknown): string {
  if (value === null || value === undefined) return 'NULL'
  if (value instanceof Date) return value.toLocaleString('ja-JP')
  if (value instanceof Uint8Array) return `\\x${[...value].map((b) => b.toString(16).padStart(2, '0')).join('')}`
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function ResultView({ result, index }: { result: Results; index: number }) {
  // SELECT など列を返す文は表で表示する
  if (result.fields.length > 0) {
    return (
      <div className="result">
        <p className="result-meta">
          #{index + 1} ・ {result.rows.length} 行
        </p>
        <div className="result-scroll">
          <table>
            <thead>
              <tr>
                {result.fields.map((f) => (
                  <th key={f.name}>{f.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, i) => (
                <tr key={i}>
                  {result.fields.map((f) => {
                    const value = (row as Record<string, unknown>)[f.name]
                    return (
                      <td key={f.name} className={value == null ? 'null' : undefined}>
                        {formatCell(value)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  // INSERT / UPDATE / DELETE / CREATE などは影響行数だけ表示する
  return (
    <div className="result">
      <p className="result-meta">
        #{index + 1} ・ 実行しました
        {result.affectedRows !== undefined && `（${result.affectedRows} 行に影響）`}
      </p>
    </div>
  )
}

function App() {
  const [sql, setSql] = useState(INITIAL_SQL)
  const [running, setRunning] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>()

  async function run(e?: FormEvent) {
    e?.preventDefault()
    if (!sql.trim() || running) return
    setRunning(true)
    const start = performance.now()
    try {
      // exec は ; 区切りの複数の文をまとめて実行し、文ごとの結果を返す
      const results = await db.exec(sql)
      setOutcome({ kind: 'ok', results, ms: performance.now() - start })
    } catch (err) {
      setOutcome({
        kind: 'error',
        message: err instanceof Error ? err.message : String(err),
      })
    } finally {
      setRunning(false)
    }
  }

  // ⌘ + Enter（Windows は Ctrl + Enter）でも実行できるようにする
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      void run()
    }
  }

  return (
    <>
      <section id="center">
        <div>
          <h1>PostgresLab</h1>
          <p>
            ブラウザの中の PostgreSQL に SQL を実行できます（<code>⌘ + Enter</code> でも実行）
          </p>
        </div>
        <form className="sql-form" onSubmit={run}>
          <textarea
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            rows={8}
            aria-label="SQL"
            placeholder="SELECT 1;"
          />
          <button type="submit" className="counter" disabled={running || !sql.trim()}>
            {running ? '実行中…' : '実行'}
          </button>
        </form>
      </section>

      <div className="ticks"></div>

      <section id="next-steps">
        <div id="results" aria-live="polite">
          <h2>実行結果</h2>
          {!outcome && <p>まだ実行していません</p>}
          {outcome?.kind === 'error' && <pre className="sql-error">{outcome.message}</pre>}
          {outcome?.kind === 'ok' && (
            <>
              <p className="result-meta">
                {outcome.results.length} 文 ・ {outcome.ms.toFixed(1)} ms
              </p>
              {outcome.results.map((result, i) => (
                <ResultView key={i} result={result} index={i} />
              ))}
            </>
          )}
        </div>
      </section>

      <div className="ticks"></div>
      <section id="spacer"></section>
    </>
  )
}

export default App
