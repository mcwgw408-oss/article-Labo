import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const STORAGE_KEY = 'sakura-article-labo-v1';

const mediaOptions = ['note', 'X', 'Threads', 'Substack', 'ブログ'];
const seriesOptions = ['回復期の取扱説明書', 'AIと生活の実験室', 'その他'];
const statusOptions = ['ネタ', '下書き', '添削中', '公開済み'];
const articleTypeOptions = ['体験談', '学び', 'AI実験', '生活改善', '回復記録'];
const ruleCategories = ['導入', '構成', '表現', 'タイトル', '締め方', 'その他'];

const checklistSections = [
  {
    title: '読み始め',
    items: [
      'タイトルだけで何についての記事か分かる',
      '最初の3行で読み手が入りやすい',
      'この記事で伝えたいことが1つに絞れている',
    ],
  },
  {
    title: '構成',
    items: [
      '導入、本題、まとめの流れが自然',
      '段落ごとに役割が分かれている',
      '話が急に飛んでいない',
      '長すぎる段落を分けた',
    ],
  },
  {
    title: '言葉',
    items: [
      '同じ語尾が続きすぎていない',
      '難しい言葉をやさしく言い換えた',
      '主語が分かりにくい文を直した',
      '一文が長すぎるところを短くした',
    ],
  },
  {
    title: '伝わり方',
    items: [
      '体験、学び、感情のどれを書いているか分かる',
      '読み手に押しつける表現になっていない',
      '自分の言葉として自然に読める',
      '最後に余韻か次の行動がある',
    ],
  },
  {
    title: '公開前',
    items: [
      '誤字脱字を確認した',
      '公開範囲や個人情報を確認した',
      'スマホ表示で読みづらくない',
      '公開後に見る数字や反応を決めた',
    ],
  },
];

const checklistItems = checklistSections.flatMap((section) =>
  section.items.map((label) => ({ id: `${section.title}-${label}`, section: section.title, label }))
);

const emptyLearning = {
  worked: '',
  confused: '',
  edits: '',
  nextTry: '',
  ruleCandidate: '',
};

const normalizeArticle = (article) => ({
  ...article,
  media: article.media ?? 'note',
  series: article.series ?? '回復期の取扱説明書',
  status: article.status ?? 'ネタ',
  articleType: article.articleType ?? '体験談',
  theme: article.theme ?? '',
  outline: article.outline ?? '',
  beforeBody: article.beforeBody ?? article.body ?? '',
  afterBody: article.afterBody ?? '',
  postPublishMemo: article.postPublishMemo ?? '',
  url: article.url ?? '',
  learning: { ...emptyLearning, ...(article.learning ?? {}) },
});

const makeArticle = () => {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: '',
    media: 'note',
    series: '回復期の取扱説明書',
    articleType: '体験談',
    theme: '',
    outline: '',
    beforeBody: '',
    afterBody: '',
    postPublishMemo: '',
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
      beforeBody: 'ここに添削前の本文を書きます。',
      afterBody: 'ここに添削後の本文を書きます。',
    },
  ],
  rules: [],
  checklistChecks: {},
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
    const parsed = saved ? JSON.parse(saved) : initialData;
    return {
      ...parsed,
      articles: (parsed.articles ?? []).map(normalizeArticle),
      rules: parsed.rules ?? [],
      checklistChecks: parsed.checklistChecks ?? {},
    };
  } catch {
    return initialData;
  }
}

function buildChatGptPrompt(article) {
  return [
    'この記事を添削してください。',
    '',
    '【お願いしたいこと】',
    '・読みやすく整えてください',
    '・伝わりにくい箇所を指摘してください',
    '・良いところも教えてください',
    '',
    `【タイトル】${article.title || '未定'}`,
    `【記事タイプ】${article.articleType}`,
    `【掲載先】${article.media}`,
    `【テーマ】${article.theme || '未設定'}`,
    '',
    '【構成メモ】',
    article.outline || '未記入',
    '',
    '【添削前本文】',
    article.beforeBody || '未記入',
  ].join('\n');
}

function App() {
  const [data, setData] = useState(loadData);
  const [activePage, setActivePage] = useState('articles');
  const [selectedId, setSelectedId] = useState(data.articles[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState('すべて');
  const [statusFilter, setStatusFilter] = useState('すべて');
  const [typeFilter, setTypeFilter] = useState('すべて');
  const [ruleCategory, setRuleCategory] = useState('表現');
  const [notice, setNotice] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const selectedArticle = data.articles.find((article) => article.id === selectedId) ?? data.articles[0] ?? null;
  const checkedCount = checklistItems.filter((item) => data.checklistChecks[item.id]).length;
  const checklistProgress = Math.round((checkedCount / checklistItems.length) * 100);

  const filteredArticles = useMemo(() => {
    const text = query.trim().toLowerCase();
    return data.articles.filter((article) => {
      const matchesText = !text || [
        article.title,
        article.theme,
        article.beforeBody,
        article.afterBody,
        article.outline,
        article.postPublishMemo,
      ]
        .join(' ')
        .toLowerCase()
        .includes(text);
      const matchesMedia = mediaFilter === 'すべて' || article.media === mediaFilter;
      const matchesStatus = statusFilter === 'すべて' || article.status === statusFilter;
      const matchesType = typeFilter === 'すべて' || article.articleType === typeFilter;
      return matchesText && matchesMedia && matchesStatus && matchesType;
    });
  }, [data.articles, mediaFilter, query, statusFilter, typeFilter]);

  function selectArticle(id) {
    setSelectedId(id);
    setIsEditing(false);
  }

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
    setIsEditing(true);
    setNotice('新しい記事を作成しました');
  }

  function deleteArticle(id) {
    const target = data.articles.find((article) => article.id === id);
    if (!target || !confirm(`「${target.title || '無題'}」を削除しますか？`)) return;
    const nextArticles = data.articles.filter((article) => article.id !== id);
    setData((current) => ({ ...current, articles: nextArticles }));
    setSelectedId(nextArticles[0]?.id ?? null);
    setIsEditing(false);
    setNotice('記事を削除しました');
  }

  async function copyText(text, label) {
    await navigator.clipboard.writeText(text || '');
    setNotice(`${label}をコピーしました`);
  }

  function toggleChecklistItem(id) {
    setData((current) => ({
      ...current,
      checklistChecks: {
        ...(current.checklistChecks ?? {}),
        [id]: !current.checklistChecks?.[id],
      },
    }));
  }

  function resetChecklist() {
    setData((current) => ({ ...current, checklistChecks: {} }));
    setNotice('チェックリストをリセットしました');
  }

  function copyRemainingChecklist() {
    const remaining = checklistItems
      .filter((item) => !data.checklistChecks[item.id])
      .map((item) => `□ ${item.section}：${item.label}`)
      .join('\n');
    copyText(remaining || 'すべて完了しています。', '未完了チェック');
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
          <p>記事を書きながら、添削前後の変化・公開後の反応・文章ルールを残す場所。</p>
        </div>
        <div className="hero-actions">
          <nav className="page-tabs" aria-label="ページ切り替え">
            <button className={activePage === 'articles' ? 'active' : ''} onClick={() => setActivePage('articles')}>記事</button>
            <button className={activePage === 'checklist' ? 'active' : ''} onClick={() => setActivePage('checklist')}>文章チェックリスト</button>
          </nav>
          {activePage === 'articles' && <button className="primary-button" onClick={createArticle}>新規作成</button>}
        </div>
      </header>

      {notice && (
        <button className="toast" onClick={() => setNotice('')}>{notice}</button>
      )}

      {activePage === 'checklist' ? (
        <section className="checklist-page">
          <section className="panel checklist-summary">
            <div>
              <h2>文章チェックリスト</h2>
              <p className="muted">公開前や添削前に、文章をひとつずつ整えるためのページです。</p>
            </div>
            <div className="progress-box">
              <strong>{checkedCount}/{checklistItems.length}</strong>
              <span>{checklistProgress}% 完了</span>
            </div>
            <div className="progress-track" aria-label={`進捗 ${checklistProgress}%`}>
              <span style={{ width: `${checklistProgress}%` }} />
            </div>
            <div className="actions">
              <button onClick={copyRemainingChecklist}>未完了をコピー</button>
              <button className="danger" onClick={resetChecklist}>リセット</button>
            </div>
          </section>

          <section className="checklist-grid">
            {checklistSections.map((section) => (
              <article className="panel checklist-section" key={section.title}>
                <div className="panel-heading">
                  <h2>{section.title}</h2>
                  <span>
                    {section.items.filter((label) => data.checklistChecks[`${section.title}-${label}`]).length}/{section.items.length}
                  </span>
                </div>
                <div className="check-items">
                  {section.items.map((label) => {
                    const id = `${section.title}-${label}`;
                    return (
                      <label className="check-item" key={id}>
                        <input
                          type="checkbox"
                          checked={Boolean(data.checklistChecks[id])}
                          onChange={() => toggleChecklistItem(id)}
                        />
                        <span>{label}</span>
                      </label>
                    );
                  })}
                </div>
              </article>
            ))}
          </section>
        </section>
      ) : (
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
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option>すべて</option>
              {articleTypeOptions.map((type) => <option key={type}>{type}</option>)}
            </select>
          </div>

          <div className="cards">
            {filteredArticles.map((article) => (
              <article
                className={`article-card ${article.id === selectedArticle?.id ? 'active' : ''}`}
                key={article.id}
                onClick={() => selectArticle(article.id)}
              >
                <div>
                  <h3>{article.title || '無題の記事'}</h3>
                  <p>{article.theme || 'テーマ未設定'}</p>
                </div>
                <div className="meta-row">
                  <span>{article.articleType}</span>
                  <span>{article.media}</span>
                  <span>{article.status}</span>
                </div>
                <button
                  className="small-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedId(article.id);
                    setIsEditing(true);
                  }}
                >
                  編集
                </button>
              </article>
            ))}
          </div>
        </aside>

        {selectedArticle ? (
          <section className="editor">
            <section className="panel">
              <div className="panel-heading">
                <h2>記事{isEditing ? '編集' : '確認'}</h2>
                <div className="actions">
                  <button onClick={() => copyText(buildChatGptPrompt(selectedArticle), 'ChatGPT用テキスト')}>ChatGPT用コピー</button>
                  <button onClick={() => copyText(selectedArticle.afterBody || selectedArticle.beforeBody, '本文')}>本文コピー</button>
                  <button
                    className={isEditing ? 'primary-button' : ''}
                    onClick={() => {
                      setIsEditing((current) => !current);
                      setNotice(isEditing ? '保存しました' : '編集できます');
                    }}
                  >
                    {isEditing ? '保存' : '編集'}
                  </button>
                  <button className="danger" onClick={() => deleteArticle(selectedArticle.id)}>削除</button>
                </div>
              </div>

              <label>
                タイトル
                <input disabled={!isEditing} value={selectedArticle.title} onChange={(event) => updateArticle('title', event.target.value)} />
              </label>

              <div className="form-grid">
                <label>
                  媒体
                  <select disabled={!isEditing} value={selectedArticle.media} onChange={(event) => updateArticle('media', event.target.value)}>
                    {mediaOptions.map((media) => <option key={media}>{media}</option>)}
                  </select>
                </label>
                <label>
                  記事タイプ
                  <select disabled={!isEditing} value={selectedArticle.articleType} onChange={(event) => updateArticle('articleType', event.target.value)}>
                    {articleTypeOptions.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label>
                  シリーズ
                  <select disabled={!isEditing} value={selectedArticle.series} onChange={(event) => updateArticle('series', event.target.value)}>
                    {seriesOptions.map((series) => <option key={series}>{series}</option>)}
                  </select>
                </label>
                <label>
                  ステータス
                  <select disabled={!isEditing} value={selectedArticle.status} onChange={(event) => updateArticle('status', event.target.value)}>
                    {statusOptions.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <label>
                  公開URL
                  <input disabled={!isEditing} value={selectedArticle.url} onChange={(event) => updateArticle('url', event.target.value)} />
                </label>
              </div>

              <label>
                テーマ
                <input disabled={!isEditing} value={selectedArticle.theme} onChange={(event) => updateArticle('theme', event.target.value)} />
              </label>

              <label>
                構成メモ
                <textarea disabled={!isEditing} rows="4" value={selectedArticle.outline} onChange={(event) => updateArticle('outline', event.target.value)} />
              </label>

              <div className="body-grid">
                <label>
                  添削前
                  <textarea disabled={!isEditing} rows="12" value={selectedArticle.beforeBody} onChange={(event) => updateArticle('beforeBody', event.target.value)} />
                </label>
                <label>
                  添削後
                  <textarea disabled={!isEditing} rows="12" value={selectedArticle.afterBody} onChange={(event) => updateArticle('afterBody', event.target.value)} />
                </label>
              </div>

              <label>
                公開後メモ
                <textarea
                  disabled={!isEditing}
                  rows="5"
                  value={selectedArticle.postPublishMemo}
                  onChange={(event) => updateArticle('postPublishMemo', event.target.value)}
                  placeholder="ビュー、スキ、コメント、反応など"
                />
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
            {data.rules.length === 0 && <p className="muted">学びから文章ルールを保存すると、ここに貯まります。</p>}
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
      )}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
