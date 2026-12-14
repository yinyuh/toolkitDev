import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Clipboard,
  Copy,
  Download,
  Link2,
  Trash2,
  X,
} from 'lucide-react';
import { decodeUrl, encodeUrl } from '../../utils/url-codec';

const MODE_DESCRIPTIONS = {
  component: '对查询参数值等 URL 组件编码，空格转为 %20，保留字符会被转义。',
  uri: '对完整 URL 编码，保留 : / ? & = # 等 URI 结构字符。',
  form: '用于 application/x-www-form-urlencoded，空格与 + 按表单规则互转。',
};

const UrlEncoderDecoder = () => {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState('component');
  const [lastEdited, setLastEdited] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);

  const processEncode = useCallback((value, currentMode) => {
    try {
      setOutput(value ? encodeUrl(value, currentMode) : '');
      setError(null);
    } catch (err) {
      console.error('URL encoding error:', err);
      setError('编码失败：无法处理当前输入。');
    }
  }, []);

  const processDecode = useCallback((value, currentMode) => {
    try {
      setInput(value ? decodeUrl(value, currentMode) : '');
      setError(null);
    } catch (err) {
      console.error('URL decoding error:', err);
      setInput('');
      setError('解码失败：输入包含不完整的 % 转义或无效的 UTF-8 字节序列。');
    }
  }, []);

  useEffect(() => {
    if (!lastEdited) return undefined;
    const timer = window.setTimeout(() => {
      if (lastEdited === 'input') processEncode(input, mode);
      if (lastEdited === 'output') processDecode(output, mode);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [input, output, mode, lastEdited, processEncode, processDecode]);

  const handleClear = () => {
    setInput('');
    setOutput('');
    setLastEdited(null);
    setError(null);
    setCopied(false);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setInput(text);
      setLastEdited('input');
      setError(null);
    } catch (err) {
      console.error('Failed to read clipboard:', err);
      setError('无法读取剪贴板，请检查浏览器权限或手动粘贴。');
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy URL result:', err);
      setError('复制失败，请手动选择结果复制。');
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const url = URL.createObjectURL(new Blob([output], { type: 'text/plain;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'url_output.txt';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4 max-w-[1600px] mx-auto">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg relative flex items-center gap-2" role="alert">
          <AlertCircle size={20} className="shrink-0" />
          <span className="font-medium pr-6">{error}</span>
          <button type="button" onClick={() => setError(null)} className="absolute top-0 bottom-0 right-0 px-4 cursor-pointer" aria-label="关闭错误提示"><X size={18} /></button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row min-h-0 lg:h-[calc(100vh-140px)] lg:min-h-[600px] gap-4 p-4">
        <section className="flex-1 min-h-[340px] lg:min-h-0 flex flex-col bg-div-theme rounded-xl shadow-sm border border-border-theme overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-theme bg-div-secondary">
            <h2 className="font-semibold text-text-theme flex items-center gap-2"><Link2 size={18} />原文 / 解码结果</h2>
            <div className="flex gap-2">
              <button type="button" onClick={handleClear} className="p-1.5 text-text-secondary hover:text-red-500 rounded hover:bg-div-hover" title="清空" aria-label="清空"><Trash2 size={16} /></button>
              <button type="button" onClick={handlePaste} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover" title="粘贴" aria-label="粘贴"><Clipboard size={16} /></button>
            </div>
          </div>
          <textarea
            value={input}
            onChange={(event) => { setInput(event.target.value); setLastEdited('input'); }}
            className="flex-1 w-full p-4 bg-transparent border-none outline-none resize-none text-text-theme placeholder:text-text-secondary/50 font-mono text-sm"
            placeholder="输入需要编码的文本或 URL..."
            aria-label="URL 原文或解码结果"
            spellCheck="false"
          />
          <div className="px-4 py-3 border-t border-border-theme bg-div-secondary/50 text-xs text-text-secondary">{input.length} 个字符</div>
        </section>

        <div className="flex lg:flex-col justify-center items-center gap-4 py-2 lg:py-0 shrink-0">
          <button type="button" onClick={() => { setLastEdited('input'); processEncode(input, mode); }} className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-lg hover:opacity-90 shadow-sm font-medium text-sm cursor-pointer">
            <span>编码</span><ArrowRight className="hidden lg:block" size={16} /><ArrowDown className="lg:hidden" size={16} />
          </button>
          <button type="button" onClick={() => { setLastEdited('output'); processDecode(output, mode); }} className="flex items-center gap-2 px-4 py-2 bg-div-secondary border border-border-theme text-text-theme rounded-lg hover:bg-div-hover shadow-sm font-medium text-sm cursor-pointer">
            <ArrowLeft className="hidden lg:block" size={16} /><ArrowUp className="lg:hidden" size={16} /><span>解码</span>
          </button>
        </div>

        <section className="flex-1 min-h-[340px] lg:min-h-0 flex flex-col bg-div-theme rounded-xl shadow-sm border border-border-theme overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-theme bg-div-secondary">
            <h2 className="font-semibold text-text-theme">URL 编码结果</h2>
            <div className="flex gap-2">
              <button type="button" onClick={handleCopy} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover" title="复制" aria-label="复制 URL 结果">
                {copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
              </button>
              <button type="button" onClick={handleDownload} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover" title="下载" aria-label="下载 URL 结果"><Download size={16} /></button>
            </div>
          </div>
          <textarea
            value={output}
            onChange={(event) => { setOutput(event.target.value); setLastEdited('output'); }}
            className="flex-1 w-full p-4 bg-transparent border-none outline-none resize-none text-text-theme placeholder:text-text-secondary/50 font-mono text-sm"
            placeholder="编码结果将显示在这里，也可输入编码内容进行解码..."
            aria-label="URL 编码结果或待解码内容"
            spellCheck="false"
          />
          <div className="px-4 py-3 border-t border-border-theme bg-div-secondary/50 space-y-3">
            <label className="flex flex-wrap items-center gap-2 text-sm text-text-theme">
              <span>编码模式</span>
              <select value={mode} onChange={(event) => setMode(event.target.value)} className="px-2 py-1 rounded border border-border-theme bg-div-theme text-text-theme">
                <option value="component">URL 组件（encodeURIComponent）</option>
                <option value="uri">完整 URL（encodeURI）</option>
                <option value="form">表单编码（空格使用 +）</option>
              </select>
            </label>
            <p className="text-xs text-text-secondary leading-relaxed">{MODE_DESCRIPTIONS[mode]}</p>
          </div>
        </section>
      </div>
    </div>
  );
};

export default UrlEncoderDecoder;
