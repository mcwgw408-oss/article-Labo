import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const STORAGE_KEY = 'sakura-article-labo-v1';

const mediaOptions = ['note', 'X', 'Threads', 'Substack', 'ブログ'];
const seriesOptions = ['回復期の取扱説明書', 'AIと生活の実験室', 'その他'];
const statusOptions = ['ネタ', '下書き', '添削中', '公開済み'];
const articleTypeOptions = ['体験談', '学び', 'AI実験', '生活改善', '回復記録'];
const ruleCategories = ['導入', '構成', '表現', 'タイトル', '締め方', 'その他'];

const defaultChecklistSections = [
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

const defaultChecklistItems = defaultChecklistSections.flatMap((section) =>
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
  aim: article.aim ?? '',
  heading: article.heading ?? '',
  intro: article.intro ?? '',
  cta: article.cta ?? '',
  nextArticleIdeas: article.nextArticleIdeas ?? '',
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
    aim: '',
    heading: '',
    intro: '',
    cta: '',
    nextArticleIdeas: '',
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
  checklistItems: defaultChecklistItems,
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
      checklistItems: parsed.checklistItems ?? defaultChecklistItems,
      checklistChecks: parsed.checklistChecks ?? {},
    };
  } catch {
    return initialData;
  }
}

function buildChatGptPrompt(article, rules = []) {
  const lines = [
    'この記事を添削してください。',
    '',
    '【お願いしたいこと】',
    '・読みやすく整えてください',
    '・伝わりにくい箇所を指摘してください',
    '・良いところも教えてください',
  ];

  if (rules.length > 0) {
    lines.push(
      '',
      '【私の文章ルール（これに沿って添削してください）】',
      ...rules.map((rule) => `・[${rule.category}] ${rule.body}`)
    );
  }

  lines.push(
    '',
    `【タイトル】${article.title || '未定'}`,
    `【記事タイプ】${article.articleType}`,
    `【掲載先】${article.media}`,
    `【テーマ】${article.theme || '未設定'}`,
    `【この記事の狙い】${article.aim || '未設定'}`,
    `【見出し】${article.heading || '未設定'}`,
    '',
    '【導入】',
    article.intro || '未記入',
    '',
    '【CTA】',
    article.cta || '未記入',
    '',
    '【次回の記事候補】',
    article.nextArticleIdeas || '未記入',
    '',
    '【構成メモ】',
    article.outline || '未記入',
    '',
    '【添削前本文】',
    article.beforeBody || '未記入'
  );

  return lines.join('\n');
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
  const [newChecklistSection, setNewChecklistSection] = useState('読み始め');
  const [newChecklistLabel, setNewChecklistLabel] = useState('');
  const [editingChecklistId, setEditingChecklistId] = useState(null);
  const [editingChecklistSection, setEditingChecklistSection] = useState('');
  const [editingChecklistLabel, setEditingChecklistLabel] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const selectedArticle = data.articles.find((article) => article.id === selectedId) ?? data.articles[0] ?? null;
  const checklistItems = data.checklistItems ?? defaultChecklistItems;
  const checklistSectionNames = [...new Set([...defaultChecklistSections.map((section) => section.title), ...checklistItems.map((item) => item.section)])];
  const checklistSections = checklistSectionNames
    .map((section) => ({
      title: section,
      items: checklistItems.filter((item) => item.section === section),
    }))
    .filter((section) => section.items.length > 0 || section.title === newChecklistSection);
  const checkedCount = checklistItems.filter((item) => data.checklistChecks[item.id]).length;
  const checklistProgress = checklistItems.length > 0 ? Math.round((checkedCount / checklistItems.length) * 100) : 0;

  const statusOrder = { 添削中: 0, 下書き: 1, ネタ: 2, 公開済み: 3 };

  const filteredArticles = useMemo(() => {
    const text = query.trim().toLowerCase();
    return data.articles
      .filter((article) => {
        const matchesText = !text || [
          article.title,
          article.theme,
          article.beforeBody,
          article.afterBody,
          article.outline,
          article.aim,
          article.heading,
          article.intro,
          article.cta,
          article.nextArticleIdeas,
          article.postPublishMemo,
        ]
          .join(' ')
          .toLowerCase()
          .includes(text);
        const matchesMedia = mediaFilter === 'すべて' || article.media === mediaFilter;
        const matchesStatus = statusFilter === 'すべて' || article.status === statusFilter;
        const matchesType = typeFilter === 'すべて' || article.articleType === typeFilter;
        return matchesText && matchesMedia && matchesStatus && matchesType;
      })
      .sort((a, b) => {
        const orderA = statusOrder[a.status] ?? 9;
        const orderB = statusOrder[b.status] ?? 9;
        if (orderA !== orderB) return orderA - orderB;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      });
  }, [data.articles, mediaFilter, query, statusFilter, typeFilter]);

  function daysSinceUpdate(article) {
    const diff = Date.now() - new Date(article.updatedAt).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  }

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

  function addChecklistItem() {
    const label = newChecklistLabel.trim();
    const section = newChecklistSection.trim() || 'その他';
    if (!label) {
      setNotice('追加したいチェック項目を書いてください');
      return;
    }

    const item = {
      id: crypto.randomUUID(),
      section,
      label,
    };
    setData((current) => ({
      ...current,
      checklistItems: [...(current.checklistItems ?? defaultChecklistItems), item],
    }));
    setNewChecklistLabel('');
    setNewChecklistSection(section);
    setNotice('チェック項目を追加しました');
  }

  function startEditChecklistItem(item) {
    setEditingChecklistId(item.id);
    setEditingChecklistSection(item.section);
    setEditingChecklistLabel(item.label);
  }

  function saveChecklistItem() {
    const label = editingChecklistLabel.trim();
    const section = editingChecklistSection.trim() || 'その他';
    if (!editingChecklistId || !label) {
      setNotice('チェック項目の内容を書いてください');
      return;
    }

    setData((current) => ({
      ...current,
      checklistItems: (current.checklistItems ?? defaultChecklistItems).map((item) =>
        item.id === editingChecklistId ? { ...item, section, label } : item
      ),
    }));
    setEditingChecklistId(null);
    setEditingChecklistLabel('');
    setEditingChecklistSection('');
    setNotice('チェック項目を更新しました');
  }

  function cancelEditChecklistItem() {
    setEditingChecklistId(null);
    setEditingChecklistLabel('');
    setEditingChecklistSection('');
  }

  function deleteChecklistItem(id) {
    const target = checklistItems.find((item) => item.id === id);
    if (!target || !confirm(`「${target.label}」を削除しますか？`)) return;
    setData((current) => {
      const nextChecks = { ...(current.checklistChecks ?? {}) };
      delete nextChecks[id];
      return {
        ...current,
        checklistItems: (current.checklistItems ?? defaultChecklistItems).filter((item) => item.id !== id),
        checklistChecks: nextChecks,
      };
    });
    if (editingChecklistId === id) {
      cancelEditChecklistItem();
    }
    setNotice('チェック項目を削除しました');
  }

  function clearChecklistChecks() {
    setData((current) => ({ ...current, checklistChecks: {} }));
    setNotice('すべてのチェックを外しました');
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

  function exportBackup() {
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `article-labo-backup-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice('バックアップを保存しました');
  }

  function importBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed.articles)) {
          setNotice('バックアップファイルの形式が違うようです');
          return;
        }
        const articleCount = parsed.articles.length;
        const ruleCount = (parsed.rules ?? []).length;
        const ok = confirm(
          `バックアップを読み込みます。\n記事 ${articleCount}件 / 文章ルール ${ruleCount}件\n\n今のデータはこの内容に置き換わります。よろしいですか？`
        );
        if (!ok) return;

        const restored = {
          articles: parsed.articles.map(normalizeArticle),
          rules: parsed.rules ?? [],
          checklistItems: parsed.checklistItems ?? defaultChecklistItems,
          checklistChecks: parsed.checklistChecks ?? {},
        };
        setData(restored);
        setSelectedId(restored.articles[0]?.id ?? null);
        setIsEditing(false);
        setNotice('バックアップを読み込みました');
      } catch {
        setNotice('バックアップファイルを読み込めませんでした');
      }
    };
    reader.readAsText(file);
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
          <div className="backup-actions">
            <button onClick={exportBackup}>バックアップ保存</button>
            <label className="import-label">
              読み込み
              <input type="file" accept="application/json,.json" onChange={importBackup} hidden />
            </label>
          </div>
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
              <button className="danger" disabled={checkedCount === 0} onClick={clearChecklistChecks}>すべて外す</button>
            </div>
          </section>

          <section className="panel checklist-add">
            <div className="panel-heading">
              <h2>チェック項目を追加</h2>
            </div>
            <div className="checklist-form">
              <label>
                分類
                <select
                  value={newChecklistSection}
                  onChange={(event) => setNewChecklistSection(event.target.value)}
                >
                  {checklistSectionNames.map((section) => <option key={section}>{section}</option>)}
                </select>
              </label>
              <label>
                項目
                <input
                  value={newChecklistLabel}
                  onChange={(event) => setNewChecklistLabel(event.target.value)}
                  placeholder="例：最後の一文が急に終わっていない"
                />
              </label>
              <button className="primary-button" onClick={addChecklistItem}>追加</button>
            </div>
          </section>

          <section className="checklist-grid">
            {checklistSections.map((section) => (
              <article className="panel checklist-section" key={section.title}>
                <div className="panel-heading">
                  <h2>{section.title}</h2>
                  <span>
                    {section.items.filter((item) => data.checklistChecks[item.id]).length}/{section.items.length}
                  </span>
                </div>
                <div className="check-items">
                  {section.items.map((item) => {
                    const isEditingChecklistItem = editingChecklistId === item.id;
                    return (
                      <div className="check-item" key={item.id}>
                        {isEditingChecklistItem ? (
                          <div className="check-edit">
                            <select
                              value={editingChecklistSection}
                              onChange={(event) => setEditingChecklistSection(event.target.value)}
                              aria-label="分類"
                            >
                              {checklistSectionNames.map((section) => <option key={section}>{section}</option>)}
                            </select>
                            <input
                              value={editingChecklistLabel}
                              onChange={(event) => setEditingChecklistLabel(event.target.value)}
                              aria-label="項目"
                            />
                            <div className="actions">
                              <button className="primary-button" onClick={saveChecklistItem}>保存</button>
                              <button onClick={cancelEditChecklistItem}>キャンセル</button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <label className="check-label">
                              <input
                                type="checkbox"
                                checked={Boolean(data.checklistChecks[item.id])}
                                onChange={() => toggleChecklistItem(item.id)}
                              />
                              <span>{item.label}</span>
                            </label>
                            <div className="check-actions">
                              <button className="small-button" onClick={() => startEditChecklistItem(item)}>編集</button>
                              <button className="small-button danger" onClick={() => deleteChecklistItem(item.id)}>削除</button>
                            </div>
                          </>
                        )}
                      </div>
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
                  {article.status !== '公開済み' && daysSinceUpdate(article) >= 7 && (
                    <span className="stale-badge">{daysSinceUpdate(article)}日前から</span>
                  )}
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
                  <button onClick={() => copyText(buildChatGptPrompt(selectedArticle, data.rules), 'ChatGPT用テキスト')}>ChatGPT用コピー</button>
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

              <div className="article-planning-grid">
                <label>
                  この記事の狙い
                  <textarea disabled={!isEditing} rows="5" value={selectedArticle.aim} onChange={(event) => updateArticle('aim', event.target.value)} />
                </label>
                <label>
                  見出し
                  <textarea disabled={!isEditing} rows="5" value={selectedArticle.heading} onChange={(event) => updateArticle('heading', event.target.value)} />
                </label>
                <label>
                  導入
                  <textarea disabled={!isEditing} rows="6" value={selectedArticle.intro} onChange={(event) => updateArticle('intro', event.target.value)} />
                </label>
                <label>
                  CTA
                  <textarea disabled={!isEditing} rows="5" value={selectedArticle.cta} onChange={(event) => updateArticle('cta', event.target.value)} />
                </label>
                <label className="wide-field">
                  次回の記事候補
                  <textarea disabled={!isEditing} rows="5" value={selectedArticle.nextArticleIdeas} onChange={(event) => updateArticle('nextArticleIdeas', event.target.value)} />
                </label>
              </div>

              <label className="outline-field">
                構成メモ
                <textarea disabled={!isEditing} rows="12" value={selectedArticle.outline} onChange={(event) => updateArticle('outline', event.target.value)} />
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

              <div className="learning-grid learning-grid-large">
                <label>
                  今回うまくいったこと
                  <textarea rows="12" value={selectedArticle.learning.worked} onChange={(event) => updateLearning('worked', event.target.value)} />
                </label>
                <label>
                  迷ったこと
                  <textarea rows="12" value={selectedArticle.learning.confused} onChange={(event) => updateLearning('confused', event.target.value)} />
                </label>
                <label>
                  添削で気づいたこと
                  <textarea rows="12" value={selectedArticle.learning.edits} onChange={(event) => updateLearning('edits', event.target.value)} />
                </label>
                <label>
                  次回試したいこと
                  <textarea rows="12" value={selectedArticle.learning.nextTry} onChange={(event) => updateLearning('nextTry', event.target.value)} />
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
