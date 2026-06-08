import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const STORAGE_KEY = 'sakura-article-labo-v1';

const mediaOptions = ['note', 'X', 'Threads', 'Substack', 'ブログ'];
const seriesOptions = ['回復期の取扱説明書', 'AIと生活の実験室', 'その他'];
const statusOptions = ['ネタ', '下書き', '添削中', '公開済み'];
const ruleCategories = ['導入', '構成', '表現', 'タイトル', '締め方', 'その他'];

const emptyLearning = {
  worked: '',
  confused: '',
  edits: '',
  nextTry: '',
  ruleCandidate: '',
};

const makeArticle = () => {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: '',
    media: 'note',
    series: '回復期の取扱説明書',
    theme: '',
    outline: '',
    body: '',
    url: '',
    status: 'ネタ',
    createdAt: now,
    updatedAt: now,
    learning: { ...emptyLearning },
  };
};

const initialData = {
  articles: [
    {
      ...makeArticle(),
      title: 'はじめての記事メモ',
      theme: '書きながら学びを残す',
      outline: '導入 / 本題 / 次に試すこと',
      body: 'ここに本文を書きます。',
    },
  ],
  rules: [],
};

function formatDate(value) {
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : initialData;
  } catch {
    return initialData;
  }
}

function App() {
  const [data, setData] = useState(loadData);
  const [selectedId, setSelectedId] = useState(data.articles[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState('すべて');
  const [statusFilter, setStatusFilter] = useState('すべて');
  const [ruleCategory, setRuleCategory] = useState('表現');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const selectedArticle = data.articles.find((article) => article.id === selectedId) ?? data.articles[0] ?? null;

  const filteredArticles = useMemo(() => {
    const text = query.trim().toLowerCase();
    return data.articles.filter((article) => {
      const matchesText = !text || [article.title, article.theme, article.body, article.outline]
        .join(' ')
        .toLowerCase()
        .includes(text);
      const matchesMedia = mediaFilter === 'すべて' || article.media === mediaFilter;
      const matchesStatus = statusFilter === 'すべて' || article.status === statusFilter;
      return matchesText && matchesMedia && matchesStatus;
    });
  }, [data.articles, mediaFilter, query, statusFilter]);

  function updateArticle(field, value) {
    if (!selectedArticle) return;
    setData((current) => ({
      ...current,
      articles: current.articles.map((article) =>
        article.id === selectedArticle.id
          ? { ...article, [field]: value, updatedAt: new Date().toISOString() }
          : article
      ),
    }));
  }

  function updateLearning(field, value) {
    if (!selectedArticle) return;
    setData((current) => ({
      ...current,
      articles: current.articles.map((article) =>
        article.id === selectedArticle.id
          ? {
              ...article,
              learning: { ...article.learning, [field]: value },
              updatedAt: new Date().toISOString(),
            }
          : article
      ),
    }));
  }

  function createArticle() {
    const article = makeArticle();
    article.title = '新しい記事';
    setData((current) => ({ ...current, articles: [article, ...current.articles] }));
    setSelectedId(article.id);
    setNotice('新しい記事を作成しました');
  }

  function deleteArticle(id) {
    const target = data.articles.find((article) => article.id === id);
    if (!target || !confirm(`「${target.title || '無題'}」を削除しますか？`)) return;
    const nextArticles = data.articles.filter((article) => article.id !== id);
    setData((current) => ({ ...current, articles: nextArticles }));
    setSelectedId(nextArticles[0]?.id ?? null);
    setNotice('記事を削除しました');
  }

  async function copyText(text, label) {
    await navigator.clipboard.writeText(text || '');
    setNotice(`${label}をコピーしました`);
  }

  function saveRule() {
    if (!selectedArticle?.learning.ruleCandidate.trim()) {
      setNotice('追加したい文章ルールを書いてください');
      return;
    }

    const rule = {
      id: crypto.randomUUID(),
      body: selectedArticle.learning.ruleCandidate.trim(),
      articleTitle: selectedArticle.title || '無題',
      category: ruleCategory,
      createdAt: new Date().toISOString(),
    };

    setData((current) => ({ ...current, rules: [rule, ...current.rules] }));
    updateLearning('ruleCandidate', '');
    setNotice('文章ルール集に保存しました');
  }

  function deleteRule(id) {
    setData((current) => ({ ...current, rules: current.rules.filter((rule) => rule.id !== id) }));
    setNotice('文章ルールを削除しました');
  }

  return (
    <main className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Sakura Labo</p>
          <h1>記事Labo</h1>
          <p>記事を書きながら、気づきと文章ルールを静かに育てる場所。</p>
        </div>
        <button className="primary-button" onClick={createArticle}>新規作成</button>
      </header>

      {notice && (
        <button className="toast" onClick={() => setNotice('')}>{notice}</button>
      )}

      <section className="workspace">
        <aside className="panel article-list">
          <div className="panel-heading">
            <h2>記事一覧</h2>
            <span>{filteredArticles.length}件</span>
          </div>

          <input
            className="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="タイトル・テーマ・本文を検索"
          />

          <div className="filters">
            <select value={mediaFilter} onChange={(event) => setMediaFilter(event.target.value)}>
              <option>すべて</option>
              {mediaOptions.map((media) => <option key={media}>{media}</option>)}
            </select>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option>すべて</option>
              {statusOptions.map((status) => <option key={status}>{status}</option>)}
            </select>
          </div>

          <div className="cards">
            {filteredArticles.map((article) => (
              <article
                className={`article-card ${article.id === selectedArticle?.id ? 'active' : ''}`}
                key={article.id}
                onClick={() => setSelectedId(article.id)}
              >
                <div>
                  <h3>{article.title || '無題の記事'}</h3>
                  <p>{article.theme || 'テーマ未設定'}</p>
                </div>
                <div className="meta-row">
                  <span>{article.media}</span>
                  <span>{article.status}</span>
                </div>
              </article>
            ))}
          </div>
        </aside>

        {selectedArticle ? (
          <section className="editor">
            <section className="panel">
              <div className="panel-heading">
                <h2>記事編集</h2>
                <div className="actions">
                  <button onClick={() => copyText(selectedArticle.body, '本文')}>コピー</button>
                  <button onClick={() => setNotice('保存しました')}>保存</button>
                  <button className="danger" onClick={() => deleteArticle(selectedArticle.id)}>削除</button>
                </div>
              </div>

              <label>
                タイトル
                <input value={selectedArticle.title} onChange={(event) => updateArticle('title', event.target.value)} />
              </label>

              <div className="form-grid">
                <label>
                  媒体
                  <select value={selectedArticle.media} onChange={(event) => updateArticle('media', event.target.value)}>
                    {mediaOptions.map((media) => <option key={media}>{media}</option>)}
                  </select>
                </label>
                <label>
                  シリーズ
                  <select value={selectedArticle.series} onChange={(event) => updateArticle('series', event.target.value)}>
                    {seriesOptions.map((series) => <option key={series}>{series}</option>)}
                  </select>
                </label>
                <label>
                  ステータス
                  <select value={selectedArticle.status} onChange={(event) => updateArticle('status', event.target.value)}>
                    {statusOptions.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <label>
                  公開URL
                  <input value={selectedArticle.url} onChange={(event) => updateArticle('url', event.target.value)} />
                </label>
              </div>

              <label>
                テーマ
                <input value={selectedArticle.theme} onChange={(event) => updateArticle('theme', event.target.value)} />
              </label>

              <label>
                構成メモ
                <textarea rows="4" value={selectedArticle.outline} onChange={(event) => updateArticle('outline', event.target.value)} />
              </label>

              <label>
                本文
                <textarea rows="10" value={selectedArticle.body} onChange={(event) => updateArticle('body', event.target.value)} />
              </label>

              <p className="date-line">
                作成日 {formatDate(selectedArticle.createdAt)} / 更新日 {formatDate(selectedArticle.updatedAt)}
              </p>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <h2>学び</h2>
                <button onClick={() => copyText(Object.values(selectedArticle.learning).join('\n'), '学び')}>コピー</button>
              </div>

              <div className="learning-grid">
                <label>
                  今回うまくいったこと
                  <textarea value={selectedArticle.learning.worked} onChange={(event) => updateLearning('worked', event.target.value)} />
                </label>
                <label>
                  迷ったこと
                  <textarea value={selectedArticle.learning.confused} onChange={(event) => updateLearning('confused', event.target.value)} />
                </label>
                <label>
                  添削で気づいたこと
                  <textarea value={selectedArticle.learning.edits} onChange={(event) => updateLearning('edits', event.target.value)} />
                </label>
                <label>
                  次回試したいこと
                  <textarea value={selectedArticle.learning.nextTry} onChange={(event) => updateLearning('nextTry', event.target.value)} />
                </label>
              </div>

              <div className="rule-capture">
                <label>
                  自分の文章ルールに追加したいこと
                  <textarea value={selectedArticle.learning.ruleCandidate} onChange={(event) => updateLearning('ruleCandidate', event.target.value)} />
                </label>
                <div className="rule-actions">
                  <select value={ruleCategory} onChange={(event) => setRuleCategory(event.target.value)}>
                    {ruleCategories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                  <button className="primary-button" onClick={saveRule}>ルール集に保存</button>
                </div>
              </div>
            </section>
          </section>
        ) : (
          <section className="panel empty-state">
            <h2>記事がありません</h2>
            <button className="primary-button" onClick={createArticle}>最初の記事を作る</button>
          </section>
        )}

        <aside className="panel rules-panel">
          <div className="panel-heading">
            <h2>文章ルール集</h2>
            <span>{data.rules.length}件</span>
          </div>
          <div className="rules-list">
            {data.rules.length === 0 && <p className="muted">学びから文章ルールを保存すると、ここに溜まります。</p>}
            {data.rules.map((rule) => (
              <article className="rule-card" key={rule.id}>
                <div className="meta-row">
                  <span>{rule.category}</span>
                  <span>{rule.articleTitle}</span>
                </div>
                <p>{rule.body}</p>
                <div className="actions">
                  <button onClick={() => copyText(rule.body, '文章ルール')}>コピー</button>
                  <button className="danger" onClick={() => deleteRule(rule.id)}>削除</button>
                </div>
              </article>
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
