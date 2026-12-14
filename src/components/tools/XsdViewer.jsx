import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  FileCode2,
  Info,
  LoaderCircle,
  Maximize2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { parseXsd, SAMPLE_XSD } from '../../utils/xsd-parser';
import {
  calculateFitTransform,
  layoutXsdTree,
  NODE_HEIGHT,
  NODE_WIDTH,
} from '../../utils/xsd-tree-layout';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 2.5;
const KEY_ATTRIBUTES = ['type', 'base', 'ref', 'minOccurs', 'maxOccurs', 'use', 'default', 'fixed', 'value'];

const formatBytes = (bytes) => {
  if (!bytes) return '0 Bytes';
  const units = ['Bytes', 'KB', 'MB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${parseFloat((bytes / 1024 ** index).toFixed(1))} ${units[index]}`;
};

const truncate = (value, length) => value.length > length ? `${value.slice(0, length - 1)}…` : value;

const getNodeMeta = (node) => node.attributes
  .filter((attribute) => KEY_ATTRIBUTES.includes(attribute.name))
  .map((attribute) => `${attribute.name}=${attribute.value}`)
  .join(' · ');

const XsdViewer = () => {
  const [documentState, setDocumentState] = useState(null);
  const [activeView, setActiveView] = useState('structure');
  const [collapsedIds, setCollapsedIds] = useState(new Set());
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [transform, setTransform] = useState({ zoom: 1, x: 24, y: 24 });
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const viewportRef = useRef(null);
  const fileInputRef = useRef(null);
  const requestRef = useRef(0);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);

  const layout = useMemo(
    () => layoutXsdTree(documentState?.root, collapsedIds),
    [documentState, collapsedIds],
  );
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const selectedNode = layout.nodes.find((node) => node.id === selectedNodeId) || null;

  const fitToView = useCallback(() => {
    const viewport = viewportRef.current?.getBoundingClientRect();
    const currentLayout = layoutRef.current;
    if (!viewport || !currentLayout.width || !currentLayout.height) return;
    setTransform(calculateFitTransform(
      currentLayout.width,
      currentLayout.height,
      viewport.width,
      viewport.height,
      { minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM },
    ));
  }, []);

  const applyZoom = useCallback((factor, clientX, clientY) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;

    setTransform((current) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current.zoom * factor));
      const pointX = clientX - rect.left;
      const pointY = clientY - rect.top;
      const worldX = (pointX - current.x) / current.zoom;
      const worldY = (pointY - current.y) / current.zoom;
      return {
        zoom,
        x: pointX - worldX * zoom,
        y: pointY - worldY * zoom,
      };
    });
  }, []);

  const zoomFromCenter = (factor) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    applyZoom(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || activeView !== 'structure') return undefined;
    const handleWheel = (event) => {
      event.preventDefault();
      applyZoom(event.deltaY > 0 ? 0.9 : 1.1, event.clientX, event.clientY);
    };
    viewport.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', handleWheel);
  }, [activeView, applyZoom, documentState]);

  useEffect(() => {
    if (!documentState || activeView !== 'structure') return undefined;
    const frame = window.requestAnimationFrame(fitToView);
    return () => window.cancelAnimationFrame(frame);
  }, [documentState, activeView, fitToView]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || activeView !== 'structure' || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => fitToView());
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [activeView, documentState, fitToView]);

  const loadXmlText = useCallback((text, fileName, fileSize) => {
    const requestId = ++requestRef.current;
    setIsLoading(true);
    setError(null);

    window.setTimeout(() => {
      if (requestId !== requestRef.current) return;
      try {
        const parsed = parseXsd(text);
        setDocumentState({ ...parsed, fileName, fileSize });
        setCollapsedIds(new Set());
        setSelectedNodeId(parsed.root.id);
        setActiveView('structure');
      } catch (err) {
        console.error('XSD parsing error:', err);
        setError(err instanceof Error ? err.message : 'XSD 解析失败，请检查文件内容。');
      } finally {
        if (requestId === requestRef.current) setIsLoading(false);
      }
    }, 30);
  }, []);

  const loadFile = useCallback((file) => {
    if (!file) return;
    if (file.size > MAX_FILE_SIZE) {
      requestRef.current += 1;
      setIsLoading(false);
      setError(`文件过大：当前限制为 5 MiB，所选文件为 ${formatBytes(file.size)}。`);
      return;
    }

    const requestId = ++requestRef.current;
    setIsLoading(true);
    setError(null);
    const reader = new FileReader();

    reader.onload = (event) => {
      if (requestId !== requestRef.current) return;
      if (typeof event.target?.result !== 'string') {
        setIsLoading(false);
        setError('文件读取失败：浏览器未能返回文本内容。');
        return;
      }
      loadXmlText(event.target.result, file.name || 'untitled.xsd', file.size);
    };
    reader.onerror = () => {
      if (requestId !== requestRef.current) return;
      setIsLoading(false);
      setError(`文件读取失败：无法读取 ${file.name || '所选文件'}，请确认文件可访问后重试。`);
    };
    reader.readAsText(file, 'UTF-8');
  }, [loadXmlText]);

  const loadSample = () => {
    loadXmlText(SAMPLE_XSD, 'library-sample.xsd', new TextEncoder().encode(SAMPLE_XSD).length);
  };

  const toggleNode = (nodeId) => {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
    setSelectedNodeId(nodeId);
  };

  const expandAll = () => setCollapsedIds(new Set());
  const collapseAll = () => {
    if (!documentState?.root) return;
    const idsWithChildren = [];
    const visit = (node) => {
      if (node.children.length) idsWithChildren.push(node.id);
      node.children.forEach(visit);
    };
    visit(documentState.root);
    setCollapsedIds(new Set(idsWithChildren));
    setSelectedNodeId(documentState.root.id);
  };

  const handlePointerDown = (event) => {
    if (event.button !== 0 || event.target.closest('[data-node-control]')) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: transform.x,
      originY: transform.y,
      moved: false,
    };
    suppressClickRef.current = false;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (Math.abs(deltaX) + Math.abs(deltaY) > 3) drag.moved = true;
    setTransform((current) => ({
      ...current,
      x: drag.originX + deltaX,
      y: drag.originY + deltaY,
    }));
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    suppressClickRef.current = drag.moved;
    dragRef.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleCopy = async () => {
    if (!documentState?.formattedXml) return;
    try {
      await navigator.clipboard.writeText(documentState.formattedXml);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy formatted XSD:', err);
      setError('复制失败，请手动选择 XML 源码复制。');
    }
  };

  const handleDownload = () => {
    if (!documentState?.formattedXml) return;
    const url = URL.createObjectURL(new Blob([documentState.formattedXml], { type: 'application/xml;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${documentState.fileName.replace(/\.(xsd|xml)$/i, '') || 'formatted'}-formatted.xsd`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const onDrop = (event) => {
    event.preventDefault();
    setIsFileDragging(false);
    loadFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div
      className="relative max-w-[1600px] mx-auto"
      onDragOver={(event) => { event.preventDefault(); setIsFileDragging(true); }}
      onDragLeave={(event) => { event.preventDefault(); setIsFileDragging(false); }}
      onDrop={onDrop}
    >
      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg relative flex items-start gap-2" role="alert">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <p className="font-medium pr-6 break-words">{error}</p>
          <button type="button" onClick={() => setError(null)} className="absolute top-0 bottom-0 right-0 px-4 cursor-pointer" aria-label="关闭错误提示"><X size={18} /></button>
        </div>
      )}

      {!documentState ? (
        <section className="min-h-[520px] rounded-2xl border-2 border-dashed border-border-theme bg-div-theme flex items-center justify-center p-6 text-center">
          <div className="max-w-md">
            <div className="w-20 h-20 mx-auto rounded-2xl bg-theme-secondary text-accent flex items-center justify-center mb-5"><FileCode2 size={40} /></div>
            <h2 className="text-2xl font-bold text-text-theme mb-3">加载 XSD 约束文件</h2>
            <p className="text-text-secondary leading-relaxed mb-6">点击选择或拖拽 .xsd / .xml 文件到此处。文件仅在浏览器本地解析，不会上传服务器。</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-white font-medium hover:opacity-90 cursor-pointer"><Upload size={17} />选择 XSD 文件</button>
              <button type="button" onClick={loadSample} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-div-secondary border border-border-theme text-text-theme font-medium hover:bg-div-hover cursor-pointer"><Code2 size={17} />加载示例</button>
            </div>
            <p className="mt-4 text-xs text-text-secondary">支持最大 5 MiB 文件</p>
          </div>
        </section>
      ) : (
        <div className="space-y-4">
          <div className="bg-div-theme border border-border-theme rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-semibold text-text-theme"><FileCode2 size={18} /><span className="truncate">{documentState.fileName}</span></div>
              <p className="text-xs text-text-secondary mt-1">{formatBytes(documentState.fileSize)} · {documentState.stats.totalNodes} 个结构节点 · 最大深度 {documentState.stats.maxDepth}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-div-secondary border border-border-theme text-text-theme text-sm hover:bg-div-hover cursor-pointer"><Upload size={15} />更换文件</button>
              <button type="button" onClick={loadSample} className="px-3 py-2 rounded-lg bg-div-secondary border border-border-theme text-text-theme text-sm hover:bg-div-hover cursor-pointer">示例</button>
              <div className="flex rounded-lg border border-border-theme overflow-hidden">
                <button type="button" onClick={() => setActiveView('structure')} className={`px-3 py-2 text-sm cursor-pointer ${activeView === 'structure' ? 'bg-accent text-white' : 'bg-div-secondary text-text-theme'}`}><Network size={15} className="inline mr-1" />结构</button>
                <button type="button" onClick={() => setActiveView('source')} className={`px-3 py-2 text-sm cursor-pointer ${activeView === 'source' ? 'bg-accent text-white' : 'bg-div-secondary text-text-theme'}`}><Code2 size={15} className="inline mr-1" />源码</button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-div-theme border border-border-theme rounded-lg p-3"><div className="text-xs text-text-secondary">结构节点</div><div className="text-xl font-bold text-accent">{documentState.stats.totalNodes}</div></div>
            <div className="bg-div-theme border border-border-theme rounded-lg p-3"><div className="text-xs text-text-secondary">Element</div><div className="text-xl font-bold text-accent">{documentState.stats.elements}</div></div>
            <div className="bg-div-theme border border-border-theme rounded-lg p-3"><div className="text-xs text-text-secondary">Complex / Simple Type</div><div className="text-xl font-bold text-accent">{documentState.stats.complexTypes} / {documentState.stats.simpleTypes}</div></div>
            <div className="bg-div-theme border border-border-theme rounded-lg p-3"><div className="text-xs text-text-secondary">Attribute</div><div className="text-xl font-bold text-accent">{documentState.stats.attributes}</div></div>
          </div>

          {activeView === 'structure' ? (
            <>
              <div className="bg-div-theme border border-border-theme rounded-xl p-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={expandAll} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded bg-div-secondary text-text-theme hover:bg-div-hover cursor-pointer"><ChevronDown size={15} />全部展开</button>
                <button type="button" onClick={collapseAll} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded bg-div-secondary text-text-theme hover:bg-div-hover cursor-pointer"><ChevronRight size={15} />全部折叠</button>
                <span className="w-px h-6 bg-border-theme mx-1 hidden sm:block"></span>
                <button type="button" onClick={() => zoomFromCenter(1 / 1.2)} className="p-2 rounded bg-div-secondary text-text-theme hover:bg-div-hover cursor-pointer" title="缩小" aria-label="缩小"><Minus size={16} /></button>
                <span className="text-sm text-text-secondary w-14 text-center">{Math.round(transform.zoom * 100)}%</span>
                <button type="button" onClick={() => zoomFromCenter(1.2)} className="p-2 rounded bg-div-secondary text-text-theme hover:bg-div-hover cursor-pointer" title="放大" aria-label="放大"><Plus size={16} /></button>
                <button type="button" onClick={fitToView} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded bg-div-secondary text-text-theme hover:bg-div-hover cursor-pointer"><Maximize2 size={15} />适应窗口</button>
                <button type="button" onClick={() => setTransform({ zoom: 1, x: 24, y: 24 })} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded bg-div-secondary text-text-theme hover:bg-div-hover cursor-pointer"><RotateCcw size={15} />100%</button>
                <span className="text-xs text-text-secondary ml-auto hidden md:inline">滚轮缩放 · 拖拽平移 · 点击节点查看属性</span>
              </div>

              <div className="flex flex-col lg:flex-row gap-4">
                <div
                  ref={viewportRef}
                  className={`relative flex-1 min-w-0 h-[540px] md:h-[620px] overflow-hidden rounded-xl border border-border-theme bg-theme-background select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                  style={{ touchAction: 'none' }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  aria-label="XSD 结构树画布"
                >
                  <svg width="100%" height="100%" className="xsd-viewport" role="img" aria-label="可缩放的 XSD 节点结构图">
                    <defs>
                      <marker id="xsd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" className="xsd-arrow" />
                      </marker>
                    </defs>
                    <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.zoom})`}>
                      {layout.edges.map((edge) => {
                        const middleX = (edge.x1 + edge.x2) / 2;
                        return <path key={edge.id} d={`M ${edge.x1} ${edge.y1} C ${middleX} ${edge.y1}, ${middleX} ${edge.y2}, ${edge.x2} ${edge.y2}`} className="xsd-edge" markerEnd="url(#xsd-arrow)" />;
                      })}
                      {layout.nodes.map((node) => {
                        const collapsed = collapsedIds.has(node.id);
                        const selected = selectedNodeId === node.id;
                        const meta = getNodeMeta(node);
                        return (
                          <g
                            key={node.id}
                            transform={`translate(${node.x} ${node.y})`}
                            className={`xsd-node ${node.depth === 0 ? 'xsd-node-root' : ''} ${selected ? 'xsd-node-selected' : ''}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`${node.tagName} ${node.name}`}
                            onClick={() => { if (!suppressClickRef.current) setSelectedNodeId(node.id); suppressClickRef.current = false; }}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                setSelectedNodeId(node.id);
                              }
                            }}
                          >
                            <rect width={NODE_WIDTH} height={NODE_HEIGHT} rx="10" className="xsd-node-bg" />
                            <text x="14" y="20" className="xsd-node-tag">{truncate(node.tagName, 30)}</text>
                            <text x="14" y="43" className="xsd-node-name">{truncate(node.name, 28)}</text>
                            <text x="14" y="62" className="xsd-node-meta">{truncate(meta || `${node.children.length} 个子节点`, 36)}</text>
                            {node.children.length > 0 && (
                              <g
                                data-node-control
                                transform={`translate(${NODE_WIDTH - 29} 7)`}
                                role="button"
                                tabIndex={0}
                                aria-label={collapsed ? '展开节点' : '折叠节点'}
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={(event) => { event.stopPropagation(); toggleNode(node.id); }}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    event.stopPropagation();
                                    toggleNode(node.id);
                                  }
                                }}
                              >
                                <rect width="22" height="22" rx="6" className="xsd-node-toggle" />
                                <text x="11" y="16" textAnchor="middle" className="xsd-node-toggle-text">{collapsed ? '+' : '−'}</text>
                              </g>
                            )}
                          </g>
                        );
                      })}
                    </g>
                  </svg>
                </div>

                <aside className="w-full lg:w-72 shrink-0 bg-div-theme border border-border-theme rounded-xl p-4 h-fit lg:max-h-[620px] lg:overflow-y-auto">
                  <h3 className="font-semibold text-text-theme flex items-center gap-2 mb-4"><Info size={17} />节点详情</h3>
                  {selectedNode ? (
                    <div className="space-y-4">
                      <div><div className="text-xs text-text-secondary mb-1">名称</div><div className="font-medium text-text-theme break-all">{selectedNode.name}</div></div>
                      <div><div className="text-xs text-text-secondary mb-1">标签</div><code className="text-sm text-accent break-all">{selectedNode.tagName}</code></div>
                      <div className="grid grid-cols-2 gap-3 text-sm"><div><div className="text-xs text-text-secondary">深度</div><div className="text-text-theme">{selectedNode.depth}</div></div><div><div className="text-xs text-text-secondary">直接子节点</div><div className="text-text-theme">{selectedNode.children.length}</div></div></div>
                      <div>
                        <div className="text-xs text-text-secondary mb-2">完整属性</div>
                        {selectedNode.attributes.length ? (
                          <dl className="space-y-2">
                            {selectedNode.attributes.map((attribute) => (
                              <div key={attribute.name} className="rounded-lg bg-div-secondary p-2.5"><dt className="text-xs text-text-secondary break-all">{attribute.name}</dt><dd className="text-sm text-text-theme break-all">{attribute.value}</dd></div>
                            ))}
                          </dl>
                        ) : <p className="text-sm text-text-secondary">该节点没有属性。</p>}
                      </div>
                      {selectedNode.children.length > 0 && <button type="button" onClick={() => toggleNode(selectedNode.id)} className="w-full px-3 py-2 rounded-lg bg-div-secondary text-text-theme text-sm hover:bg-div-hover cursor-pointer">{collapsedIds.has(selectedNode.id) ? '展开该节点' : '折叠该节点'}</button>}
                    </div>
                  ) : <p className="text-sm text-text-secondary">点击画布中的节点查看标签、层级和完整属性。</p>}
                </aside>
              </div>
            </>
          ) : (
            <section className="bg-div-theme border border-border-theme rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border-theme bg-div-secondary">
                <h2 className="font-semibold text-text-theme">格式化 XML 源码</h2>
                <div className="flex gap-2">
                  <button type="button" onClick={handleCopy} className="p-1.5 rounded text-text-secondary hover:text-accent hover:bg-div-hover cursor-pointer" title="复制" aria-label="复制格式化 XML">{copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}</button>
                  <button type="button" onClick={handleDownload} className="p-1.5 rounded text-text-secondary hover:text-accent hover:bg-div-hover cursor-pointer" title="下载" aria-label="下载格式化 XSD"><Download size={16} /></button>
                </div>
              </div>
              <pre className="h-[540px] md:h-[620px] overflow-auto p-4 text-sm leading-6 text-text-theme"><code>{documentState.formattedXml}</code></pre>
            </section>
          )}
        </div>
      )}

      <input ref={fileInputRef} type="file" accept=".xsd,.xml,text/xml,application/xml" className="hidden" onChange={(event) => { loadFile(event.target.files?.[0]); event.target.value = ''; }} />

      {isLoading && (
        <div className="absolute inset-0 z-30 rounded-2xl bg-theme-primary/80 backdrop-blur-sm flex items-center justify-center" role="status">
          <div className="flex items-center gap-3 px-5 py-3 rounded-xl bg-div-theme border border-border-theme text-text-theme shadow-lg"><LoaderCircle size={22} className="animate-spin text-accent" />正在读取并解析 XSD...</div>
        </div>
      )}
      {isFileDragging && (
        <div className="absolute inset-0 z-40 rounded-2xl bg-accent/10 border-2 border-dashed border-accent backdrop-blur-sm flex items-center justify-center pointer-events-none">
          <div className="text-accent text-center"><Upload size={44} className="mx-auto mb-3" /><p className="font-semibold">释放以加载 XSD 文件</p></div>
        </div>
      )}

      <style>{`
        .xsd-viewport { display: block; }
        .xsd-edge { fill: none; stroke: var(--border-color); stroke-width: 1.5; }
        .xsd-arrow { fill: var(--border-color); }
        .xsd-node { cursor: pointer; outline: none; }
        .xsd-node-bg { fill: var(--div-bg); stroke: var(--border-color); stroke-width: 1.2; }
        .xsd-node-root .xsd-node-bg { fill: var(--accent-color); fill-opacity: .12; stroke: var(--accent-color); }
        .xsd-node-selected .xsd-node-bg, .xsd-node:focus .xsd-node-bg { stroke: var(--accent-color); stroke-width: 2.5; }
        .xsd-node-tag { fill: var(--accent-color); font-size: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; pointer-events: none; }
        .xsd-node-name { fill: var(--text-primary); font-size: 14px; font-weight: 650; pointer-events: none; }
        .xsd-node-meta { fill: var(--text-secondary); font-size: 9px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; pointer-events: none; }
        .xsd-node-toggle { fill: var(--bg-secondary); stroke: var(--border-color); }
        .xsd-node-toggle-text { fill: var(--text-primary); font-size: 16px; pointer-events: none; }
      `}</style>
    </div>
  );
};

export default XsdViewer;
