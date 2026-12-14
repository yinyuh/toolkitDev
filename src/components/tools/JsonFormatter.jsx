import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clipboard,
  Copy,
  Download,
  FileJson,
  Minimize2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatJson, getJsonErrorLocation, minifyJson } from '../../utils/json-format';

const SAMPLE_JSON = {
  name: 'ToolKitRen',
  features: ['JSON 格式化', '语法校验', '本地处理'],
  version: 1,
  enabled: true,
};

const JsonFormatter = () => {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState('2');
  const [operation, setOperation] = useState('format');
  const [sortKeys, setSortKeys] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef(null);
  const uploadRequestRef = useRef(0);

  const transform = useCallback((mode) => {
    if (!input.trim()) {
      setOutput('');
      setError(null);
      return;
    }

    try {
      const indentation = indent === 'tab' ? 'tab' : Number(indent);
      const result = mode === 'minify'
        ? minifyJson(input, { sortKeys })
        : formatJson(input, { indent: indentation, sortKeys });
      setOutput(result);
      setError(null);
    } catch (err) {
      const location = getJsonErrorLocation(err, input);
      setOutput('');
      setError({
        message: 'JSON 格式无效，请检查引号、逗号、括号和值是否完整。',
        location,
      });
    }
  }, [input, indent, sortKeys]);

  useEffect(() => {
    const timer = window.setTimeout(() => transform(operation), 400);
    return () => window.clearTimeout(timer);
  }, [transform, operation]);

  const handleClear = () => {
    uploadRequestRef.current += 1;
    setInput('');
    setOutput('');
    setError(null);
    setCopied(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setInput(text);
      setError(null);
    } catch (err) {
      console.error('Failed to read clipboard:', err);
      setError({ message: '无法读取剪贴板，请检查浏览器权限或手动粘贴。', location: null });
    }
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const requestId = ++uploadRequestRef.current;

    try {
      const text = await file.text();
      if (requestId !== uploadRequestRef.current) return;
      setInput(text);
      setError(null);
    } catch (err) {
      console.error('Failed to read JSON file:', err);
      setError({ message: '文件读取失败，请确认文件可访问且为文本 JSON。', location: null });
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy JSON:', err);
      setError({ message: '复制失败，请手动选择结果复制。', location: null });
    }
  };

  const handleDownload = () => {
    if (!output) return;
    const url = URL.createObjectURL(new Blob([output], { type: 'application/json;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'formatted.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4 max-w-[1600px] mx-auto">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg relative flex items-start gap-2" role="alert">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <div className="pr-6">
            <p className="font-medium">{error.message}</p>
            {error.location && <p className="text-sm mt-1">错误位置：第 {error.location.line} 行，第 {error.location.column} 列</p>}
          </div>
          <button type="button" onClick={() => setError(null)} className="absolute top-0 bottom-0 right-0 px-4 cursor-pointer" aria-label="关闭错误提示">
            <X size={18} />
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row min-h-0 lg:h-[calc(100vh-140px)] lg:min-h-[600px] gap-4 p-4">
        <section className="flex-1 min-h-[360px] lg:min-h-0 flex flex-col bg-div-theme rounded-xl shadow-sm border border-border-theme overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-theme bg-div-secondary">
            <h2 className="font-semibold text-text-theme flex items-center gap-2"><FileJson size={18} />JSON 输入</h2>
            <div className="flex gap-2">
              <button type="button" onClick={handleClear} className="p-1.5 text-text-secondary hover:text-red-500 rounded hover:bg-div-hover" title="清空" aria-label="清空"><Trash2 size={16} /></button>
              <button type="button" onClick={handlePaste} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover" title="粘贴" aria-label="粘贴"><Clipboard size={16} /></button>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover" title="上传 JSON 文件" aria-label="上传 JSON 文件"><Upload size={16} /></button>
              <input ref={fileInputRef} type="file" accept=".json,application/json,text/plain" className="hidden" onChange={handleUpload} />
            </div>
          </div>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            className="flex-1 w-full p-4 bg-transparent border-none outline-none resize-none text-text-theme placeholder:text-text-secondary/50 font-mono text-sm"
            placeholder='在此粘贴 JSON，例如 {"name":"示例","enabled":true}'
            aria-label="JSON 输入"
            spellCheck="false"
          />
          <div className="px-4 py-3 border-t border-border-theme bg-div-secondary/50 flex items-center justify-between gap-3">
            <span className="text-xs text-text-secondary">{input.length} 个字符</span>
            <button type="button" onClick={() => setInput(JSON.stringify(SAMPLE_JSON, null, 2))} className="text-xs text-accent hover:underline">填入示例</button>
          </div>
        </section>

        <div className="flex lg:flex-col justify-center items-center gap-3 py-2 lg:py-0 shrink-0">
          <button type="button" onClick={() => { setOperation('format'); transform('format'); }} className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-lg hover:opacity-90 shadow-sm font-medium text-sm cursor-pointer">
            <Sparkles size={16} />格式化
          </button>
          <button type="button" onClick={() => { setOperation('minify'); transform('minify'); }} className="flex items-center gap-2 px-4 py-2 bg-div-secondary border border-border-theme text-text-theme rounded-lg hover:bg-div-hover shadow-sm font-medium text-sm cursor-pointer">
            <Minimize2 size={16} />压缩
          </button>
        </div>

        <section className="flex-1 min-h-[360px] lg:min-h-0 flex flex-col bg-div-theme rounded-xl shadow-sm border border-border-theme overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-theme bg-div-secondary">
            <h2 className="font-semibold text-text-theme">处理结果</h2>
            <div className="flex gap-2">
              <button type="button" onClick={handleCopy} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover" title="复制" aria-label="复制 JSON 结果">
                {copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
              </button>
              <button type="button" onClick={handleDownload} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover" title="下载" aria-label="下载 JSON 结果"><Download size={16} /></button>
            </div>
          </div>
          <textarea
            value={output}
            readOnly
            className="flex-1 w-full p-4 bg-transparent border-none outline-none resize-none text-text-theme placeholder:text-text-secondary/50 font-mono text-sm"
            placeholder="有效的 JSON 格式化结果将显示在这里..."
            aria-label="JSON 处理结果"
            spellCheck="false"
          />
          <div className="px-4 py-3 border-t border-border-theme bg-div-secondary/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-text-theme">
                <span>缩进</span>
                <select value={indent} onChange={(event) => setIndent(event.target.value)} className="px-2 py-1 rounded border border-border-theme bg-div-theme text-text-theme">
                  <option value="2">2 个空格</option>
                  <option value="4">4 个空格</option>
                  <option value="tab">Tab</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm text-text-theme cursor-pointer">
                <input type="checkbox" checked={sortKeys} onChange={(event) => setSortKeys(event.target.checked)} className="rounded border-border-theme text-accent" />
                递归排序对象 key
              </label>
            </div>
            <p className="text-xs text-text-secondary">{output && !error ? `JSON 有效 · ${output.length} 个字符` : '输入后自动校验并格式化'}</p>
          </div>
        </section>
      </div>
    </div>
  );
};

export default JsonFormatter;
