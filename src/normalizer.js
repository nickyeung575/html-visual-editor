(function () {
  "use strict";

  const URL_ATTRIBUTES = ["href", "src", "xlink:href", "action", "formaction", "poster"];

  function importHtml(sourceHtml) {
    const parser = new DOMParser();
    const source = String(sourceHtml || "").trim();
    const normalizedMarkup = looksLikeDocument(source) ? sourceHtml : wrapFragmentInDocument(sourceHtml);
    const doc = parser.parseFromString(normalizedMarkup, "text/html");
    ensureHeadDefaults(doc);
    return {
      source,
      doc,
      doctype: extractDoctype(source) || "<!DOCTYPE html>"
    };
  }

  function detectSourceKind(doc) {
    if (doc.querySelector('.reveal .slides section')) {
      return 'reveal-native';
    }
    if (doc.querySelector('.slide')) {
      return 'slide-class';
    }
    if (doc.querySelector('.page, [data-page], .deck-page')) {
      return 'page-class';
    }
    return 'generic-html';
  }

  function analyzeDeck(sourceDocument) {
    const doc = sourceDocument;
    const sourceKind = detectSourceKind(doc);
    const warnings = [];
    let slides = [];

    if (sourceKind === 'reveal-native') {
      slides = Array.from(doc.querySelectorAll('.reveal .slides > section'));
    } else if (sourceKind === 'slide-class') {
      slides = Array.from(doc.querySelectorAll('.slide'));
    } else if (sourceKind === 'page-class') {
      slides = Array.from(doc.querySelectorAll('.page, [data-page], .deck-page'));
    } else {
      const bodyChildren = Array.from(doc.body.children).filter((child) => !child.matches('script, style'));
      if (bodyChildren.length > 1) {
        slides = bodyChildren;
        warnings.push('未检测到标准分页结构，已按 body 顶层模块尝试分页。');
      } else {
        slides = [doc.body.cloneNode(true)];
        warnings.push('未检测到分页结构，已作为单页 deck 处理。');
      }
    }

    const deckSlides = slides.map((slide, index) => ({
      id: 'slide-' + (index + 1),
      html: slide.outerHTML || slide.innerHTML || '',
      title: inferSlideTitle(slide, index),
      pageNumber: index + 1
    }));

    return {
      slides: deckSlides,
      meta: {
        title: doc.title || 'Untitled Deck',
        sourceKind,
        totalSlides: deckSlides.length,
        aspectRatio: '16:9',
        sourceHeadHtml: collectHeadHtml(doc),
        revealConfigHint: extractRevealConfigHint(doc)
      },
      assets: collectAssets(doc),
      warnings
    };
  }

  function normalizeToRevealSections(deckModel) {
    return deckModel.slides.map((slide) => {
      const inner = deckModel.meta.sourceKind === 'reveal-native' ? slide.html : '<div class="ai-slide-frame">' + slide.html + '</div>';
      return '<section data-slide-id="' + escapeHtml(slide.id) + '" data-slide-number="' + slide.pageNumber + '">' + inner + '</section>';
    }).join('\n');
  }

  function normalizeToStaticPages(deckModel) {
    return deckModel.slides.map((slide) => {
      return '<article class="static-page" data-page-id="' + escapeHtml(slide.id) + '" data-page-number="' + slide.pageNumber + '">' +
        '<div class="static-stage"><div class="page-frame">' + slide.html + '</div></div>' +
        '</article>';
    }).join('\n');
  }

  function exportStaticRevealHtml(revealHtml) {
    const parsed = importHtml(revealHtml);
    const doc = parsed.doc;
    doc.querySelectorAll('[data-editor-runtime], [data-editor-overlay], [data-editor-handle]').forEach((node) => node.remove());
    doc.querySelectorAll('*').forEach((node) => {
      node.removeAttribute('data-editor-block');
      node.removeAttribute('data-editor-block-token');
      node.removeAttribute('data-editor-selected');
      node.removeAttribute('data-editor-editable');
      node.removeAttribute('contenteditable');
      node.removeAttribute('spellcheck');
      node.removeAttribute('data-editor-runtime');
      node.removeAttribute('data-editor-bound');
      node.removeAttribute('data-editor-block-mode');
      node.removeAttribute('data-editor-image');
    });
    return parsed.doctype + '\n' + new XMLSerializer().serializeToString(doc);
  }

  function collectHeadHtml(doc) {
    return Array.from(doc.head.childNodes).map((node) => node.outerHTML || node.textContent || '').join('\n');
  }

  function extractRevealConfigHint(doc) {
    const inlineScript = Array.from(doc.querySelectorAll('script')).find((script) => script.textContent && script.textContent.includes('Reveal.initialize'));
    return inlineScript ? inlineScript.textContent : '';
  }

  function collectAssets(doc) {
    return Array.from(doc.querySelectorAll('img[src]')).map((img) => img.getAttribute('src')).filter(Boolean);
  }

  function inferSlideTitle(slide, index) {
    const heading = slide.querySelector('h1, h2, h3, [data-title]');
    return heading ? heading.textContent.trim() : 'Slide ' + (index + 1);
  }

  function ensureHeadDefaults(doc) {
    if (!doc.head.querySelector('meta[charset]')) {
      const meta = doc.createElement('meta');
      meta.setAttribute('charset', 'UTF-8');
      doc.head.prepend(meta);
    }
    if (!doc.head.querySelector('meta[name="viewport"]')) {
      const viewport = doc.createElement('meta');
      viewport.setAttribute('name', 'viewport');
      viewport.setAttribute('content', 'width=device-width, initial-scale=1.0');
      doc.head.appendChild(viewport);
    }
    if (!doc.title) {
      const title = doc.createElement('title');
      title.textContent = 'Untitled Deck';
      doc.head.appendChild(title);
    }
  }

  function wrapFragmentInDocument(fragment) {
    return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Imported Deck</title></head><body>' + fragment + '</body></html>';
  }

  function looksLikeDocument(source) {
    const lower = String(source || '').toLowerCase();
    return lower.startsWith('<!doctype') || lower.includes('<html') || lower.includes('<head') || lower.includes('<body');
  }

  function extractDoctype(source) {
    const match = String(source || '').match(/<!doctype[^>]*>/i);
    return match ? match[0] : null;
  }

  function isDangerousUrl(value) {
    if (!value) return false;
    const compact = Array.from(String(value).trim()).filter((char) => !(/[\s\u0000-\u001F]/.test(char))).join('').toLowerCase();
    return compact.startsWith('javascript:');
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.DeckNormalizer = {
    importHtml,
    detectSourceKind,
    analyzeDeck,
    normalizeToRevealSections,
    normalizeToStaticPages,
    exportStaticRevealHtml
  };
})();
