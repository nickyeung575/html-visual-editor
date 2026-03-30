(function () {
  'use strict';

  const SAMPLE_RAW_HTML = '<div class="presentation-container"><div class="slide active"><div style="padding:64px;background:linear-gradient(135deg,#0d1b2a,#17293c);color:#fff;min-height:900px;position:relative;overflow:hidden"><div style="position:absolute;inset:48px auto auto 56px;background:rgba(41,180,216,.18);width:320px;height:220px;border-radius:48px;transform:rotate(14deg)"></div><div style="position:relative;z-index:2;display:grid;grid-template-columns:1.1fr .9fr;gap:40px;height:100%"><div><div style="display:inline-block;padding:10px 14px;border-radius:999px;background:rgba(72,202,228,.16);letter-spacing:.18em;font-size:12px;text-transform:uppercase;color:#48CAE4">AI Deck</div><h1 style="font-size:82px;line-height:.95;margin:24px 0 18px">友伴</h1><p style="font-size:22px;line-height:1.6;color:rgba(255,255,255,.78)">面向香港独居长者的 AI 居家照护协同系统</p><div style="margin-top:34px;padding:24px;border-radius:24px;background:rgba(255,255,255,.08);border:1px solid rgba(72,202,228,.24)"><p style="margin:0;font-size:20px;line-height:1.7">我们想做的，不是一台设备，而是一套更早发现、更温和介入的照护方式。</p></div></div><div style="display:flex;align-items:center;justify-content:center"><img src="data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 800 500%22%3E%3Crect width=%22800%22 height=%22500%22 rx=%2232%22 fill=%22%23172f45%22/%3E%3Crect x=%2248%22 y=%2248%22 width=%22704%22 height=%22404%22 rx=%2228%22 fill=%22none%22 stroke=%22%2330c4f1%22 stroke-width=%224%22 opacity=%220.75%22/%3E%3Ctext x=%22400%22 y=%22242%22 text-anchor=%22middle%22 fill=%22%23ffffff%22 font-size=%2252%22 font-family=%22Segoe UI, Arial%22%3E友伴 Lite 概念图%3C/text%3E%3Ctext x=%22400%22 y=%22302%22 text-anchor=%22middle%22 fill=%22%23d2edf7%22 font-size=%2228%22 font-family=%22Segoe UI, Arial%22%3E语音交互终端%3C/text%3E%3C/svg%3E" alt="Concept" style="width:100%;max-width:680px;border-radius:32px;border:1px solid rgba(72,202,228,.32)"></div></div></div></div><div class="slide"><div style="padding:64px;background:#f8fbff;color:#18202a;min-height:900px"><h2 style="font-size:68px;margin:0 0 20px">问题与机会</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:24px"><div style="padding:24px;border-radius:24px;background:#fff;border:1px solid rgba(24,32,42,.08)"><h3>现状</h3><p>AI 常能生成看起来完整的演示稿 HTML，但排版绝对定位、打印和编辑很脆弱。</p></div><div style="padding:24px;border-radius:24px;background:#fff;border:1px solid rgba(24,32,42,.08)"><h3>机会</h3><p>先标准化为 reveal.js slide，再做可视化编辑与 PDF 导出，稳定性会高很多。</p></div></div></div></div></div>';
  const EDITABLE_SELECTOR = 'p, span, h1, h2, h3, h4, h5, h6, li, a, strong, em, blockquote, figcaption, td, th, label';
  const BLOCK_SELECTOR = 'div, section, article, figure, img';

  const state = {
    rawInputHtml: '',
    sourceKind: 'generic-html',
    deckModel: null,
    normalizedRevealHtml: '',
    normalizedStaticHtml: '',
    hasRevealBuild: false,
    previewMode: 'static',
    selectedToken: null,
    isBlockMode: false,
    renderTimer: null,
    syncTimer: null,
    dragState: null,
    currentPageIndex: 0,
    frameLoadNonce: 0
  };

  const refs = {
    workspaceGrid: document.getElementById('workspaceGrid'),
    rawInput: document.getElementById('rawInput'),
    previewFrame: document.getElementById('previewFrame'),
    statusChip: document.getElementById('statusChip'),
    statusText: document.getElementById('statusText'),
    deckSummary: document.getElementById('deckSummary'),
    pageSummary: document.getElementById('pageSummary'),
    editModeSummary: document.getElementById('editModeSummary'),
    modeStatus: document.getElementById('modeStatus'),
    revealBuildStatus: document.getElementById('revealBuildStatus'),
    previewModeSelect: document.getElementById('previewModeSelect'),
    blockEditState: document.getElementById('blockEditState'),
    toggleCodeBtn: document.getElementById('toggleCodeBtn'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    buildRevealBtn: document.getElementById('buildRevealBtn'),
    toggleBlockModeBtn: document.getElementById('toggleBlockModeBtn'),
    prevSlideBtn: document.getElementById('prevSlideBtn'),
    nextSlideBtn: document.getElementById('nextSlideBtn'),
    exportCurrentBtn: document.getElementById('exportCurrentBtn'),
    exportStaticBtn: document.getElementById('exportStaticBtn'),
    printPdfBtn: document.getElementById('printPdfBtn'),
    imagePicker: document.getElementById('imagePicker'),
    previewMessage: document.getElementById('previewMessage'),
    selectionTag: document.getElementById('selectionTag'),
    selectionMeta: document.getElementById('selectionMeta'),
    selectionHint: document.getElementById('selectionHint'),
    inspectorForm: document.getElementById('inspectorForm'),
    clearSelectionBtn: document.getElementById('clearSelectionBtn'),
    replaceImageBtn: document.getElementById('replaceImageBtn'),
    propLeft: document.getElementById('propLeft'),
    propTop: document.getElementById('propTop'),
    propWidth: document.getElementById('propWidth'),
    propHeight: document.getElementById('propHeight'),
    propRadius: document.getElementById('propRadius'),
    propBorderWidth: document.getElementById('propBorderWidth'),
    propOpacity: document.getElementById('propOpacity'),
    propPadding: document.getElementById('propPadding'),
    propBorderColor: document.getElementById('propBorderColor'),
    propBackgroundColor: document.getElementById('propBackgroundColor')
  };

  function queueRender() {
    window.clearTimeout(state.renderTimer);
    setStatus('Rendering...', 'rendering');
    hidePreviewMessage();
    state.renderTimer = window.setTimeout(renderFromInput, 180);
  }

  async function renderFromInput() {
    try {
      state.rawInputHtml = refs.rawInput.value;
      const imported = window.DeckNormalizer.importHtml(state.rawInputHtml);
      state.sourceKind = window.DeckNormalizer.detectSourceKind(imported.doc);
      state.deckModel = window.DeckNormalizer.analyzeDeck(imported.doc);
      state.currentPageIndex = 0;
      state.hasRevealBuild = state.sourceKind === 'reveal-native';
      state.normalizedRevealHtml = '';
      refs.deckSummary.textContent = state.deckModel.meta.totalSlides + ' slides';
      updateRevealBuildStatus();
      if (state.previewMode === 'reveal' && state.hasRevealBuild) {
        await buildRevealFromCurrentDeck();
      } else {
        state.previewMode = 'static';
        refs.previewModeSelect.value = 'static';
        await renderStaticPreview(state.deckModel);
      }
      updatePageSummary();
      setStatus('Ready', 'ready');
    } catch (error) {
      console.error(error);
      setStatus('Render error', 'error');
      refs.modeStatus.textContent = '渲染失败';
      showPreviewMessage('渲染失败', '请检查输入 HTML 或刷新页面后重试。');
    }
  }

  async function buildRevealFromCurrentDeckCore() {
    if (!state.deckModel) return false;
    const headHtml = state.deckModel.meta.sourceHeadHtml || '';
    const sections = window.DeckNormalizer.normalizeToRevealSections(state.deckModel);
    const shell = buildRevealDocument(headHtml, sections);
    await loadFrameHtml(shell);
    const previewDoc = refs.previewFrame.contentDocument;
    if (!previewDoc) return false;
    const ok = await initializeRevealInFrame(previewDoc);
    if (!ok) {
      state.hasRevealBuild = false;
      updateRevealBuildStatus('Reveal 转换失败');
      state.previewMode = 'static';
      refs.previewModeSelect.value = 'static';
      refs.modeStatus.textContent = '静态兼容模式（Reveal 降级）';
      showPreviewMessage('Reveal 降级', 'Reveal 转换失败，已自动切回静态兼容模式。');
      await renderStaticPreview(state.deckModel);
      return false;
    }
    state.hasRevealBuild = true;
    state.normalizedRevealHtml = exportCurrentHtmlString();
    refs.modeStatus.textContent = 'Reveal 模式';
    updateRevealBuildStatus('Reveal 已生成');
    decoratePreviewRuntime(previewDoc, 'reveal');
    refreshSelection();
    updatePageSummary();
    return true;
  }

  async function renderStaticPreview(deckModel) {
    const headHtml = deckModel.meta.sourceHeadHtml || '';
    const pages = window.DeckNormalizer.normalizeToStaticPages(deckModel);
    const shell = buildStaticDocument(headHtml, pages, state.currentPageIndex);
    await loadFrameHtml(shell);
    const previewDoc = refs.previewFrame.contentDocument;
    if (!previewDoc) return;
    decoratePreviewRuntime(previewDoc, 'static');
    fitStaticPreviewToViewport(previewDoc);
    state.normalizedStaticHtml = exportCurrentHtmlString();
    refs.modeStatus.textContent = '静态兼容模式';
    updatePageSummary();
  }

  function buildRevealDocument(headHtml, sections) {
    const baseHref = escapeHtml(document.baseURI);
    return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><base href="' + baseHref + '"><link rel="stylesheet" href="./vendor/reveal/dist/reveal.css"><link rel="stylesheet" href="./vendor/reveal/dist/theme/black.css">' + headHtml + '<style>html,body{margin:0;padding:0;width:100%;height:100%;background:#0f1722;overflow:hidden}.reveal{width:100%;height:100%;background:linear-gradient(180deg,#09111d,#162233)}.reveal .slides{text-align:left}.reveal section{width:100%;height:100%;padding:0}.ai-slide-frame{position:relative;width:1600px;min-height:900px;margin:0 auto;overflow:hidden}.ai-slide-frame>.slide,.ai-slide-frame>.page,.ai-slide-frame>.deck-page{position:relative !important;inset:auto !important;opacity:1 !important;transform:none !important;pointer-events:auto !important}.ai-slide-frame .controls,.ai-slide-frame #prevBtn,.ai-slide-frame #nextBtn,.ai-slide-frame .nav-btn{display:none !important}.reveal .slides>section{display:none}.reveal .slides>section.present{display:block !important;opacity:1 !important}</style></head><body><div class="reveal"><div class="slides">' + sections + '</div></div><script src="./vendor/reveal/dist/reveal.js"><\/script></body></html>';
  }

  function buildStaticDocument(headHtml, pages, currentIndex) {
    const baseHref = escapeHtml(document.baseURI);
    var inlineCSS = 'html,body{margin:0;padding:0;background:#0f1722;overflow:hidden;width:100%;height:100%}'
      + '.static-root{display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:linear-gradient(180deg,#09111d,#162233)}'
      + '.static-page{display:none;position:relative}.static-page.active{display:block}'
      + '.static-stage{position:relative;transform-origin:top center}'
      + '.page-frame{position:relative;display:inline-block}'
      + '.page-frame .controls,.page-frame #prevBtn,.page-frame #nextBtn,.page-frame .nav-btn{display:none !important}'
      + '@media print{@page{size:16in 9in;margin:0}html,body{background:#fff !important;overflow:visible !important;-webkit-print-color-adjust:exact;print-color-adjust:exact}'
      + '.static-root{display:block !important;width:auto !important;height:auto !important;padding:0 !important;background:#fff !important}'
      + '.static-page{display:block !important;break-after:page;page-break-after:always}'
      + '.static-page:last-of-type{break-after:auto;page-break-after:auto}'
      + '.static-stage{transform:none !important;width:auto !important;height:auto !important}'
      + '.page-frame{display:block !important}'
      + '.page-frame .controls,.page-frame #prevBtn,.page-frame #nextBtn,.page-frame .nav-btn{display:none !important}}';
    var inlineScript = ''
      + 'window.__deckPageIndex=' + currentIndex + ';'
      + 'var pages=Array.from(document.querySelectorAll(".static-page"));'
      + 'function syncPages(){pages.forEach(function(p,i){p.classList.toggle("active",i===window.__deckPageIndex)});fitPages()}'
      + 'function fitPages(){'
      +   'var active=document.querySelector(".static-page.active");if(!active)return;'
      +   'var stage=active.querySelector(".static-stage");var frame=active.querySelector(".page-frame");'
      +   'if(!stage||!frame)return;'
      +   'stage.style.transform="none";stage.style.width="auto";stage.style.height="auto";'
      +   'var w=Math.max(frame.scrollWidth,frame.offsetWidth,1);'
      +   'var h=Math.max(frame.scrollHeight,frame.offsetHeight,1);'
      +   'var pad=16;'
      +   'var aw=Math.max(200,window.innerWidth-pad*2);'
      +   'var ah=Math.max(150,window.innerHeight-pad*2);'
      +   'var s=Math.min(aw/w,ah/h);'
      +   'stage.style.width=Math.round(w*s)+"px";'
      +   'stage.style.height=Math.round(h*s)+"px";'
      +   'stage.style.transform="scale("+s+")";'
      + '}'
      + 'window.__setDeckPage=function(i){if(i<0||i>=pages.length)return;window.__deckPageIndex=i;syncPages()};'
      + 'window.addEventListener("resize",fitPages);'
      + 'syncPages();';
    return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><base href="' + baseHref + '">' + headHtml + '<style>' + inlineCSS + '</style></head><body><div class="static-root">' + pages + '</div><script>' + inlineScript + '<\/script></body></html>';
  }
  async function loadFrameHtml(html) {
    const nonce = ++state.frameLoadNonce;
    const ready = waitForFrameLoad(refs.previewFrame);
    refs.previewFrame.srcdoc = html;
    await ready;
    if (nonce !== state.frameLoadNonce) {
      throw new Error('Frame load cancelled');
    }
  }

  async function initializeRevealInFrame(previewDoc) {
    const frameWindow = refs.previewFrame.contentWindow;
    const ready = await waitFor(() => frameWindow && typeof frameWindow.Reveal === 'function', 1800);
    if (!ready || !frameWindow || typeof frameWindow.Reveal !== 'function') {
      return false;
    }
    try {
      if (frameWindow.deckReveal && typeof frameWindow.deckReveal.destroy === 'function') {
        frameWindow.deckReveal.destroy();
      }
      frameWindow.deckReveal = new frameWindow.Reveal({ width: 1600, height: 900, hash: false, embedded: true, controls: true, progress: true, center: false, margin: 0.04, transition: 'slide', pdfSeparateFragments: false });
      await frameWindow.deckReveal.initialize();
      frameWindow.deckReveal.slide(state.currentPageIndex);
      return ensureRevealVisible(previewDoc);
    } catch (error) {
      console.error(error);
      return false;
    }
  }

  function ensureRevealVisible(previewDoc) {
    const frameWindow = refs.previewFrame.contentWindow;
    let currentSlide = frameWindow && frameWindow.deckReveal && typeof frameWindow.deckReveal.getCurrentSlide === 'function'
      ? frameWindow.deckReveal.getCurrentSlide()
      : null;
    if (!currentSlide) {
      currentSlide = previewDoc.querySelector('.reveal .slides section');
      if (!currentSlide) return false;
      currentSlide.classList.add('present');
      currentSlide.style.display = 'block';
      currentSlide.style.opacity = '1';
      currentSlide.style.visibility = 'visible';
    }
    const rect = currentSlide.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      currentSlide.classList.add('present');
      currentSlide.style.display = 'block';
      currentSlide.style.opacity = '1';
      currentSlide.style.visibility = 'visible';
    }
    if (frameWindow && frameWindow.deckReveal) {
      if (typeof frameWindow.deckReveal.sync === 'function') frameWindow.deckReveal.sync();
      if (typeof frameWindow.deckReveal.layout === 'function') frameWindow.deckReveal.layout();
    }
    return true;
  }

  function decoratePreviewRuntime(previewDoc, mode) {
    injectRuntimeStyle(previewDoc);
    let tokenCounter = 0;
    previewDoc.querySelectorAll('[data-editor-editable],[data-editor-block],[data-editor-block-token],[data-editor-image],[data-editor-selected]').forEach((node) => {
      node.removeAttribute('data-editor-editable');
      node.removeAttribute('data-editor-block');
      node.removeAttribute('data-editor-block-token');
      node.removeAttribute('data-editor-image');
      node.removeAttribute('data-editor-selected');
      node.removeAttribute('contenteditable');
      node.removeAttribute('spellcheck');
    });
    const currentRoot = getCurrentVisibleRoot(previewDoc, mode);
    if (!currentRoot) return;
    currentRoot.querySelectorAll(EDITABLE_SELECTOR).forEach((element) => {
      if (!element.textContent || !element.textContent.trim() || element.closest('svg')) return;
      element.setAttribute('contenteditable', 'true');
      element.setAttribute('data-editor-editable', 'true');
      element.setAttribute('spellcheck', 'false');
    });
    currentRoot.querySelectorAll(BLOCK_SELECTOR).forEach((element) => {
      if (shouldSkipBlock(element)) return;
      tokenCounter += 1;
      element.setAttribute('data-editor-block', 'true');
      element.setAttribute('data-editor-block-token', String(tokenCounter));
      if (element.tagName === 'IMG') element.setAttribute('data-editor-image', 'true');
    });
    ensureOverlay(previewDoc);
    bindPreviewRuntime(previewDoc);
    updateBlockMode(previewDoc);
  }

  function fitStaticPreviewToViewport(previewDoc) {
    if (state.previewMode !== 'static') return;
    const fitPages = previewDoc.defaultView && previewDoc.defaultView.fitPages;
    if (typeof fitPages === 'function') {
      fitPages();
    }
  }

  function bindPreviewRuntime(doc) {
    if (doc.documentElement.hasAttribute('data-editor-bound')) return;
    doc.documentElement.setAttribute('data-editor-bound', 'true');
    doc.addEventListener('input', handlePreviewInput, true);
    doc.addEventListener('click', handlePreviewClick, true);
    doc.addEventListener('mousedown', handlePreviewMouseDown, true);
  }

  function handlePreviewInput(event) {
    const target = event.target;
    if (isElement(target) && target.matches('[data-editor-editable="true"]')) queueSync();
  }

  function handlePreviewClick(event) {
    const target = event.target;
    if (!isElement(target)) return;
    if (state.isBlockMode) {
      const block = target.closest('[data-editor-block="true"]');
      if (block && isWithinCurrentVisibleRoot(block)) {
        event.preventDefault();
        state.selectedToken = block.getAttribute('data-editor-block-token');
        refreshSelection();
        return;
      }
    }
    const image = target.closest('img[data-editor-image="true"]');
    if (image && !state.isBlockMode) {
      event.preventDefault();
      state.selectedToken = image.getAttribute('data-editor-block-token');
      refs.imagePicker.value = '';
      refs.imagePicker.click();
    }
  }
  function handlePreviewMouseDown(event) {
    if (!state.isBlockMode) return;
    const target = event.target;
    if (!isElement(target)) return;
    const handle = target.closest('[data-editor-handle]');
    const selected = getSelectedBlock();
    if (handle && selected) {
      event.preventDefault();
      startResize(event, selected, handle.getAttribute('data-editor-handle'));
      return;
    }
    const block = target.closest('[data-editor-block="true"]');
    if (!block || !isWithinCurrentVisibleRoot(block)) { clearSelection(); return; }
    if (!target.matches('[data-editor-editable="true"]')) {
      event.preventDefault();
      state.selectedToken = block.getAttribute('data-editor-block-token');
      refreshSelection();
      startDrag(event, block);
    }
  }

  function startDrag(event, block) {
    const rect = block.getBoundingClientRect();
    state.dragState = { type: 'move', startX: event.clientX, startY: event.clientY, baseLeft: parseFloat(block.style.left || '0') || 0, baseTop: parseFloat(block.style.top || '0') || 0, baseWidth: rect.width, baseHeight: rect.height };
    bindPointerLifecycle(block.ownerDocument);
  }

  function startResize(event, block, handle) {
    const rect = block.getBoundingClientRect();
    state.dragState = { type: 'resize', handle, startX: event.clientX, startY: event.clientY, baseLeft: parseFloat(block.style.left || '0') || 0, baseTop: parseFloat(block.style.top || '0') || 0, baseWidth: rect.width, baseHeight: rect.height };
    bindPointerLifecycle(block.ownerDocument);
  }

  function bindPointerLifecycle(doc) {
    const win = doc.defaultView;
    const move = (event) => handlePointerMove(event, doc);
    const up = () => {
      win.removeEventListener('mousemove', move, true);
      win.removeEventListener('mouseup', up, true);
      state.dragState = null;
      syncPreviewToOutput();
    };
    win.addEventListener('mousemove', move, true);
    win.addEventListener('mouseup', up, true);
  }

  function handlePointerMove(event, doc) {
    if (!state.dragState) return;
    const block = getSelectedBlock();
    if (!block) return;
    const dx = event.clientX - state.dragState.startX;
    const dy = event.clientY - state.dragState.startY;
    if (state.dragState.type === 'move') {
      applyStylePatch(block, { position: block.style.position || 'relative', left: Math.round(state.dragState.baseLeft + dx) + 'px', top: Math.round(state.dragState.baseTop + dy) + 'px' });
    } else {
      applyStylePatch(block, buildResizePatch(state.dragState, dx, dy));
    }
    positionOverlay(doc);
    syncInspector();
  }

  function buildResizePatch(stateDrag, dx, dy) {
    let left = stateDrag.baseLeft;
    let top = stateDrag.baseTop;
    let width = stateDrag.baseWidth;
    let height = stateDrag.baseHeight;
    const handle = stateDrag.handle || '';
    if (handle.includes('e')) width += dx;
    if (handle.includes('s')) height += dy;
    if (handle.includes('w')) { left += dx; width -= dx; }
    if (handle.includes('n')) { top += dy; height -= dy; }
    return { position: 'relative', left: Math.round(left) + 'px', top: Math.round(top) + 'px', width: Math.max(40, Math.round(width)) + 'px', height: Math.max(40, Math.round(height)) + 'px' };
  }

  function applyStylePatch(block, patch) {
    Object.keys(patch).forEach((key) => { block.style[key] = patch[key]; });
  }

  function refreshSelection() {
    const doc = refs.previewFrame.contentDocument;
    if (!doc) return;
    doc.querySelectorAll('[data-editor-selected="true"]').forEach((node) => node.removeAttribute('data-editor-selected'));
    const selected = getSelectedBlock();
    if (selected) selected.setAttribute('data-editor-selected', 'true');
    positionOverlay(doc);
    syncInspector();
    updatePageSummary();
  }

  function positionOverlay(doc) {
    const overlay = doc.querySelector('[data-editor-overlay="selection"]');
    const selected = getSelectedBlock();
    if (!overlay) return;
    if (!selected || !state.isBlockMode) { overlay.style.display = 'none'; return; }
    const rect = selected.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.left = rect.left + 'px';
    overlay.style.top = rect.top + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
  }

  function syncInspector() {
    const block = getSelectedBlock();
    const disabled = !block;
    refs.selectionTag.textContent = block ? describeBlock(block) : '未选择';
    refs.selectionMeta.textContent = block ? describeMetrics(block) : '开启区块模式后，选中当前可见页模块即可拖拽、缩放和调整样式。';
    refs.selectionHint.textContent = state.isBlockMode ? '当前仅允许编辑当前可见页中的区块。' : '当前处于文本编辑模式。';
    Array.from(refs.inspectorForm.elements).forEach((element) => { if (element instanceof HTMLInputElement) element.disabled = disabled; });
    refs.clearSelectionBtn.disabled = disabled;
    refs.replaceImageBtn.disabled = !block || block.tagName !== 'IMG';
    if (!block) return;
    const computed = block.ownerDocument.defaultView.getComputedStyle(block);
    refs.propLeft.value = String(parseFloat(block.style.left || '0') || 0);
    refs.propTop.value = String(parseFloat(block.style.top || '0') || 0);
    refs.propWidth.value = String(Math.round(block.getBoundingClientRect().width));
    refs.propHeight.value = String(Math.round(block.getBoundingClientRect().height));
    refs.propRadius.value = String(parseFloat(computed.borderRadius) || 0);
    refs.propBorderWidth.value = String(parseFloat(computed.borderWidth) || 0);
    refs.propOpacity.value = String(parseFloat(computed.opacity) || 1);
    refs.propPadding.value = String(parseFloat(computed.paddingLeft) || 0);
    refs.propBorderColor.value = colorToHex(computed.borderColor);
    refs.propBackgroundColor.value = colorToHex(computed.backgroundColor);
  }
  function handleInspectorInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const block = getSelectedBlock();
    if (!block) return;
    const patch = {};
    switch (target.id) {
      case 'propLeft': patch.position = block.style.position || 'relative'; patch.left = normalizeUnit(target.value); break;
      case 'propTop': patch.position = block.style.position || 'relative'; patch.top = normalizeUnit(target.value); break;
      case 'propWidth': patch.width = normalizeUnit(target.value); break;
      case 'propHeight': patch.height = normalizeUnit(target.value); break;
      case 'propRadius': patch.borderRadius = normalizeUnit(target.value); break;
      case 'propBorderWidth': patch.borderWidth = normalizeUnit(target.value); break;
      case 'propOpacity': patch.opacity = String(Math.max(0, Math.min(1, parseFloat(target.value) || 0))); break;
      case 'propPadding': patch.padding = normalizeUnit(target.value); break;
      case 'propBorderColor': patch.borderColor = target.value; break;
      case 'propBackgroundColor': patch.backgroundColor = target.value; break;
      default: return;
    }
    applyStylePatch(block, patch);
    positionOverlay(block.ownerDocument);
    syncInspector();
    queueSync();
  }

  function queueSync() {
    window.clearTimeout(state.syncTimer);
    state.syncTimer = window.setTimeout(syncPreviewToOutput, 160);
  }

  function syncPreviewToOutput() {
    if (state.previewMode === 'reveal') {
      state.normalizedRevealHtml = exportCurrentHtmlString();
    } else {
      state.normalizedStaticHtml = exportCurrentHtmlString();
    }
    setStatus('Synced', 'synced');
  }

  function exportCurrentHtmlString() {
    const doc = refs.previewFrame.contentDocument;
    if (!doc) return '';
    const clone = doc.cloneNode(true);
    cleanupRuntimeArtifacts(clone);
    return '<!DOCTYPE html>\n' + new XMLSerializer().serializeToString(clone);
  }

  function exportRevealHtml() {
    if (!state.hasRevealBuild) {
      showPreviewMessage('请先转换为 Reveal', '普通 AI HTML 不会自动 reveal 化。先点击“转换为 Reveal”，再导出 Reveal HTML。');
      return;
    }
    downloadTextFile('normalized_reveal_deck.html', state.normalizedRevealHtml || exportCurrentHtmlString());
    setStatus('Exported', 'exported');
  }

  function exportStaticHtml() {
    downloadTextFile('normalized_static_deck.html', state.normalizedStaticHtml || exportCurrentHtmlString());
    setStatus('Exported', 'exported');
  }

  async function printPdf() {
    if (!state.deckModel) return;
    const previousMode = state.previewMode;
    const previousBuild = state.hasRevealBuild;
    state.previewMode = 'static';
    refs.previewModeSelect.value = 'static';
    await renderStaticPreview(state.deckModel);
    const previewDoc = refs.previewFrame.contentDocument;
    const previewWindow = refs.previewFrame.contentWindow;
    if (!previewDoc || !previewWindow) return;
    const cleanup = injectStaticPrintStyle(previewDoc);
    const restore = function () {
      cleanup();
      previewWindow.removeEventListener('afterprint', restore);
      state.previewMode = previousMode;
      refs.previewModeSelect.value = previousMode;
      state.hasRevealBuild = previousBuild;
      renderCurrentPreview();
    };
    previewWindow.addEventListener('afterprint', restore);
    setStatus('Rendering...', 'rendering');
    previewWindow.focus();
    previewWindow.print();
  }

  function injectStaticPrintStyle(doc) {
    doc.querySelectorAll('style[data-editor-runtime="print"]').forEach((node) => node.remove());
    const style = doc.createElement('style');
    style.setAttribute('data-editor-runtime', 'print');
    style.textContent = '@page{size:16in 9in;margin:0} @media print { html,body{background:#fff !important;overflow:visible !important;-webkit-print-color-adjust:exact;print-color-adjust:exact} .static-root{display:block !important;padding:0 !important;background:#fff !important;height:auto !important} .static-page{display:block !important;width:16in !important;min-height:9in !important;margin:0 auto !important;border-radius:0 !important;box-shadow:none !important;break-after:page;page-break-after:always} .static-page:last-of-type{break-after:auto;page-break-after:auto} .static-stage{transform:none !important;width:auto !important;height:auto !important} .page-frame{display:block !important} [data-editor-overlay="selection"]{display:none !important} }';
    doc.head.appendChild(style);
    return function () { style.remove(); };
  }

  function cleanupRuntimeArtifacts(doc) {
    doc.querySelectorAll('[data-editor-runtime],[data-editor-overlay]').forEach((node) => node.remove());
    doc.querySelectorAll('*').forEach((node) => {
      node.removeAttribute('data-editor-editable');
      node.removeAttribute('data-editor-selected');
      node.removeAttribute('data-editor-bound');
      node.removeAttribute('data-editor-block-mode');
      node.removeAttribute('data-editor-image');
      node.removeAttribute('contenteditable');
      node.removeAttribute('spellcheck');
    });
  }

  function injectRuntimeStyle(doc) {
    doc.querySelectorAll('style[data-editor-runtime="style"]').forEach((node) => node.remove());
    const style = doc.createElement('style');
    style.setAttribute('data-editor-runtime', 'style');
    style.textContent = '[data-editor-editable="true"]{cursor:text;outline:1px dashed transparent;outline-offset:3px}[data-editor-editable="true"]:hover,[data-editor-editable="true"]:focus{outline-color:rgba(228,122,47,.58);background-color:rgba(228,122,47,.08)}body[data-editor-block-mode="true"] [data-editor-block="true"]{cursor:move}body[data-editor-block-mode="true"] [data-editor-block="true"]:hover{box-shadow:inset 0 0 0 2px rgba(228,122,47,.3)}[data-editor-selected="true"]{box-shadow:inset 0 0 0 2px rgba(228,122,47,.6) !important}img[data-editor-image]{cursor:pointer;outline:2px solid transparent;outline-offset:4px}[data-editor-overlay="selection"]{position:fixed;display:none;inset:auto auto auto 0;border:2px solid #e47a2f;border-radius:12px;pointer-events:none;z-index:2147483645;box-shadow:0 0 0 9999px rgba(228,122,47,.04)}[data-editor-handle]{position:absolute;width:12px;height:12px;border-radius:999px;background:#e47a2f;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.2);pointer-events:auto}[data-editor-handle="nw"]{top:-7px;left:-7px;cursor:nwse-resize}[data-editor-handle="n"]{top:-7px;left:calc(50% - 6px);cursor:ns-resize}[data-editor-handle="ne"]{top:-7px;right:-7px;cursor:nesw-resize}[data-editor-handle="e"]{right:-7px;top:calc(50% - 6px);cursor:ew-resize}[data-editor-handle="se"]{right:-7px;bottom:-7px;cursor:nwse-resize}[data-editor-handle="s"]{bottom:-7px;left:calc(50% - 6px);cursor:ns-resize}[data-editor-handle="sw"]{bottom:-7px;left:-7px;cursor:nesw-resize}[data-editor-handle="w"]{left:-7px;top:calc(50% - 6px);cursor:ew-resize}';
    doc.head.appendChild(style);
  }

  function ensureOverlay(doc) {
    if (doc.querySelector('[data-editor-overlay="selection"]')) return;
    const overlay = doc.createElement('div');
    overlay.setAttribute('data-editor-overlay', 'selection');
    ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach((handle) => {
      const knob = doc.createElement('div');
      knob.setAttribute('data-editor-handle', handle);
      overlay.appendChild(knob);
    });
    doc.body.appendChild(overlay);
  }
  function updateBlockMode(doc) {
    if (doc.body) doc.body.toggleAttribute('data-editor-block-mode', state.isBlockMode);
    refs.editModeSummary.textContent = state.isBlockMode ? '区块编辑' : '文本编辑';
  }

  function getCurrentVisibleRoot(doc, mode) {
    if (mode === 'reveal') return getCurrentSlide();
    return doc.querySelector('.static-page.active .page-frame') || doc.querySelector('.static-page.active');
  }

  function shouldSkipBlock(element) {
    return !isElement(element) || element.closest('svg') || element.matches('.controls, #prevBtn, #nextBtn, .nav-btn, [data-editor-overlay], [data-editor-handle]');
  }

  function isWithinCurrentVisibleRoot(block) {
    const doc = refs.previewFrame.contentDocument;
    if (!doc) return false;
    const root = getCurrentVisibleRoot(doc, state.previewMode);
    return !!root && root.contains(block);
  }

  function getCurrentSlide() {
    const doc = refs.previewFrame.contentDocument;
    if (!doc) return null;
    if (refs.previewFrame.contentWindow && refs.previewFrame.contentWindow.deckReveal && typeof refs.previewFrame.contentWindow.deckReveal.getCurrentSlide === 'function') {
      return refs.previewFrame.contentWindow.deckReveal.getCurrentSlide();
    }
    return doc.querySelector('.reveal .slides section.present') || doc.querySelector('.reveal .slides section');
  }

  function getSelectedBlock() {
    const doc = refs.previewFrame.contentDocument;
    if (!doc || !state.selectedToken) return null;
    return doc.querySelector('[data-editor-block-token="' + cssEscape(state.selectedToken) + '"]');
  }

  function setPreviewMode(mode) {
    state.previewMode = mode === 'reveal' ? 'reveal' : 'static';
    refs.previewModeSelect.value = state.previewMode;
    refs.modeStatus.textContent = state.previewMode === 'reveal' ? 'Reveal 模式' : '静态兼容模式';
    clearSelection();
    if (state.previewMode === 'reveal' && !state.hasRevealBuild) {
      showPreviewMessage('请先转换为 Reveal', '普通 AI HTML 不会自动 reveal 化。点击“转换为 Reveal”后再切到 Reveal 模式。');
      state.previewMode = 'static';
      refs.previewModeSelect.value = 'static';
      refs.modeStatus.textContent = '静态兼容模式';
    }
    renderCurrentPreview();
  }

  async function buildRevealFromCurrentDeck() {
    if (!state.deckModel) return;
    setStatus('Rendering...', 'rendering');
    hidePreviewMessage();
    await buildRevealFromCurrentDeckCore();
    setStatus('Ready', 'ready');
  }

  async function renderCurrentPreview() {
    if (!state.deckModel) return;
    if (state.previewMode === 'reveal' && state.hasRevealBuild) {
      await buildRevealFromCurrentDeckCore();
    } else {
      await renderStaticPreview(state.deckModel);
    }
  }

  function updateRevealBuildStatus(message) {
    if (message) {
      refs.revealBuildStatus.textContent = message;
      return;
    }
    refs.revealBuildStatus.textContent = state.hasRevealBuild ? 'Reveal 已生成' : '未生成 Reveal';
  }

  function goToRelativePage(delta) {
    if (!state.deckModel) return;
    const total = state.deckModel.meta.totalSlides;
    const nextIndex = Math.max(0, Math.min(total - 1, state.currentPageIndex + delta));
    if (nextIndex === state.currentPageIndex) return;
    state.currentPageIndex = nextIndex;
    if (state.previewMode === 'reveal' && refs.previewFrame.contentWindow && refs.previewFrame.contentWindow.deckReveal) {
      refs.previewFrame.contentWindow.deckReveal.slide(state.currentPageIndex);
      updatePageSummary();
      clearSelection();
    } else if (state.previewMode === 'static' && refs.previewFrame.contentWindow && typeof refs.previewFrame.contentWindow.__setDeckPage === 'function') {
      refs.previewFrame.contentWindow.__setDeckPage(state.currentPageIndex);
      fitStaticPreviewToViewport(refs.previewFrame.contentDocument);
      decoratePreviewRuntime(refs.previewFrame.contentDocument, 'static');
      updatePageSummary();
      clearSelection();
    }
  }

  function updatePageSummary() {
    const total = state.deckModel ? state.deckModel.meta.totalSlides : 0;
    refs.pageSummary.textContent = '第 ' + (total ? state.currentPageIndex + 1 : 0) + ' / ' + total + ' 页';
    refs.prevSlideBtn.disabled = !total || state.currentPageIndex <= 0;
    refs.nextSlideBtn.disabled = !total || state.currentPageIndex >= total - 1;
  }

  function toggleCodePanel() {
    refs.workspaceGrid.classList.toggle('code-collapsed');
    refs.toggleCodeBtn.textContent = refs.workspaceGrid.classList.contains('code-collapsed') ? '展开源码' : '折叠源码';
  }

  function toggleBlockMode() {
    state.isBlockMode = !state.isBlockMode;
    refs.toggleBlockModeBtn.classList.toggle('btn-toggle-active', state.isBlockMode);
    refs.blockEditState.textContent = state.isBlockMode ? '区块编辑：开启' : '区块编辑：关闭';
    const doc = refs.previewFrame.contentDocument;
    if (doc) {
      updateBlockMode(doc);
      refreshSelection();
    }
  }

  function clearSelection() {
    state.selectedToken = null;
    refreshSelection();
  }

  function replaceSelectedImage() {
    const selected = getSelectedBlock();
    if (selected && selected.tagName === 'IMG') {
      refs.imagePicker.value = '';
      refs.imagePicker.click();
    }
  }

  function handleImagePicked(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.files || !input.files[0]) return;
    const selected = getSelectedBlock();
    if (!selected || selected.tagName !== 'IMG') return;
    const reader = new FileReader();
    reader.onload = () => {
      selected.setAttribute('src', String(reader.result || ''));
      queueSync();
    };
    reader.readAsDataURL(input.files[0]);
  }

  function describeBlock(block) {
    const className = block.className && typeof block.className === 'string' ? '.' + block.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return block.tagName.toLowerCase() + className;
  }

  function describeMetrics(block) {
    const rect = block.getBoundingClientRect();
    return '位置 ' + Math.round(rect.left) + ', ' + Math.round(rect.top) + ' · 尺寸 ' + Math.round(rect.width) + ' × ' + Math.round(rect.height);
  }

  function normalizeUnit(value) {
    const num = parseFloat(value);
    return Number.isFinite(num) ? num + 'px' : '';
  }

  function colorToHex(color) {
    if (!color) return '#000000';
    if (color[0] === '#') return color;
    const match = color.match(/rgba?\(([^)]+)\)/i);
    if (!match) return '#000000';
    const parts = match[1].split(',').slice(0, 3).map((part) => Math.max(0, Math.min(255, parseInt(part.trim(), 10) || 0)));
    return '#' + parts.map((part) => part.toString(16).padStart(2, '0')).join('');
  }

  function isElement(value) {
    return !!value && value.nodeType === Node.ELEMENT_NODE;
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, '\\$&');
  }

  function waitForFrameLoad(frame) {
    return new Promise((resolve) => {
      frame.addEventListener('load', function handle() {
        frame.removeEventListener('load', handle);
        resolve();
      });
    });
  }

  function waitFor(predicate, timeoutMs) {
    return new Promise((resolve) => {
      const start = Date.now();
      const timer = window.setInterval(() => {
        if (predicate()) {
          window.clearInterval(timer);
          resolve(true);
        } else if (Date.now() - start > timeoutMs) {
          window.clearInterval(timer);
          resolve(false);
        }
      }, 25);
    });
  }

  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function downloadTextFile(filename, text) {
    const blob = new Blob([text], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function setStatus(label, tone) {
    refs.statusText.textContent = label;
    refs.statusChip.setAttribute('data-tone', tone);
  }

  function showPreviewMessage(title, message) {
    refs.previewMessage.innerHTML = '<strong>' + escapeHtml(title) + '</strong><span>' + escapeHtml(message) + '</span>';
    refs.previewMessage.classList.add('visible');
  }

  function hidePreviewMessage() {
    refs.previewMessage.classList.remove('visible');
    refs.previewMessage.textContent = '';
  }

  refs.rawInput.addEventListener('input', queueRender);
  refs.previewModeSelect.addEventListener('change', (event) => setPreviewMode(event.target.value));
  refs.buildRevealBtn.addEventListener('click', buildRevealFromCurrentDeck);
  refs.prevSlideBtn.addEventListener('click', () => goToRelativePage(-1));
  refs.nextSlideBtn.addEventListener('click', () => goToRelativePage(1));
  refs.toggleCodeBtn.addEventListener('click', toggleCodePanel);
  refs.loadSampleBtn.addEventListener('click', function () { refs.rawInput.value = SAMPLE_RAW_HTML; queueRender(); });
  refs.toggleBlockModeBtn.addEventListener('click', toggleBlockMode);
  refs.exportCurrentBtn.addEventListener('click', exportRevealHtml);
  refs.exportStaticBtn.addEventListener('click', exportStaticHtml);
  refs.printPdfBtn.addEventListener('click', printPdf);
  refs.imagePicker.addEventListener('change', handleImagePicked);
  refs.clearSelectionBtn.addEventListener('click', clearSelection);
  refs.replaceImageBtn.addEventListener('click', replaceSelectedImage);
  refs.inspectorForm.addEventListener('input', handleInspectorInput);

  // ResizeObserver: re-fit iframe content when preview stage resizes (e.g. panel collapse/expand, window resize)
  if (typeof ResizeObserver !== 'undefined') {
    var resizeFitTimer = null;
    new ResizeObserver(function () {
      clearTimeout(resizeFitTimer);
      resizeFitTimer = setTimeout(function () {
        var doc = refs.previewFrame.contentDocument;
        if (doc) fitStaticPreviewToViewport(doc);
      }, 80);
    }).observe(refs.previewFrame.parentElement);
  }

  refs.rawInput.value = SAMPLE_RAW_HTML;
  refs.previewModeSelect.value = 'static';
  refs.modeStatus.textContent = '静态兼容模式';
  updateRevealBuildStatus();
  queueRender();
})();
