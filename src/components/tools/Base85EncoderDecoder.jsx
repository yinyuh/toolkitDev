import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  File,
  FileText,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { decodeAscii85, encodeAscii85, encodeAscii85Text } from '../../utils/ascii85';

const formatBytes = (bytes) => {
  if (!bytes) return '0 Bytes';
  const units = ['Bytes', 'KB', 'MB', 'GB'];
  const unitIndex = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${parseFloat((bytes / 1024 ** unitIndex).toFixed(2))} ${units[unitIndex]}`;
};

const Base85EncoderDecoder = () => {
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [sourceFile, setSourceFile] = useState(null);
  const [decodedFile, setDecodedFile] = useState(null);
  const [wrapDelimiters, setWrapDelimiters] = useState(false);
  const [compressZero, setCompressZero] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [lastEdited, setLastEdited] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);

  const fileInputRef = useRef(null);
  const encodeRequestRef = useRef(0);

  const processEncode = useCallback((text, currentFile, wrap, compress) => {
    setError(null);
    const requestId = ++encodeRequestRef.current;

    if (!currentFile) {
      try {
        setOutputText(text ? encodeAscii85Text(text, { wrap, compressZero: compress }) : '');
        setDecodedFile(null);
      } catch (err) {
        console.error('Ascii85 encoding error:', err);
        setError('编码失败：无法处理该输入');
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (requestId !== encodeRequestRef.current) return;
      try {
        if (!(event.target?.result instanceof ArrayBuffer)) {
          throw new Error('Invalid file reader result');
        }
        const bytes = new Uint8Array(event.target.result);
        setOutputText(encodeAscii85(bytes, { wrap, compressZero: compress }));
        setDecodedFile(null);
      } catch (err) {
        console.error('Ascii85 file encoding error:', err);
        setError('文件编码失败：无法处理该文件');
      }
    };
    reader.onerror = () => {
      if (requestId === encodeRequestRef.current) {
        setError('文件读取失败，请重新选择文件');
      }
    };
    reader.readAsArrayBuffer(currentFile);
  }, []);

  const processDecode = useCallback((encoded) => {
    setError(null);
    encodeRequestRef.current += 1;

    if (!encoded.trim()) {
      setInputText('');
      setSourceFile(null);
      setDecodedFile(null);
      return;
    }

    try {
      const bytes = decodeAscii85(encoded);
      let text = null;

      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        // 非 UTF-8 字节保留为二进制文件，避免强制转字符串造成数据损坏。
      }

      setSourceFile(null);
      setInputText(text ?? '');
      setDecodedFile({ bytes, isText: text !== null });
    } catch (err) {
      console.error('Ascii85 decoding error:', err);
      setInputText('');
      setDecodedFile(null);
      setError('解码失败：Base85 字符串包含非法字符、错误分组或不完整的 Adobe 包裹符');
    }
  }, []);

  useEffect(() => {
    if (lastEdited !== 'input') return undefined;
    const timer = window.setTimeout(() => {
      processEncode(inputText, sourceFile, wrapDelimiters, compressZero);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [inputText, sourceFile, wrapDelimiters, compressZero, lastEdited, processEncode]);

  useEffect(() => {
    if (lastEdited !== 'output') return undefined;
    const timer = window.setTimeout(() => processDecode(outputText), 300);
    return () => window.clearTimeout(timer);
  }, [outputText, lastEdited, processDecode]);

  const resetFileInput = () => {
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClear = () => {
    encodeRequestRef.current += 1;
    setInputText('');
    setOutputText('');
    setSourceFile(null);
    setDecodedFile(null);
    setLastEdited(null);
    setCopied(false);
    setError(null);
    resetFileInput();
  };

  const handleInputChange = (event) => {
    encodeRequestRef.current += 1;
    setInputText(event.target.value);
    setSourceFile(null);
    setDecodedFile(null);
    setLastEdited('input');
    setError(null);
    resetFileInput();
  };

  const handleOutputChange = (event) => {
    encodeRequestRef.current += 1;
    setOutputText(event.target.value);
    setSourceFile(null);
    setDecodedFile(null);
    setLastEdited('output');
    setError(null);
    resetFileInput();
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      encodeRequestRef.current += 1;
      setInputText(text);
      setSourceFile(null);
      setDecodedFile(null);
      setLastEdited('input');
      setError(null);
      resetFileInput();
    } catch (err) {
      console.error('Failed to read clipboard contents:', err);
      setError('无法读取剪贴板内容，请检查浏览器权限或手动粘贴');
    }
  };

  const selectFile = (selectedFile) => {
    if (!selectedFile) return;
    encodeRequestRef.current += 1;
    resetFileInput();
    setSourceFile(selectedFile);
    setInputText('');
    setOutputText('');
    setDecodedFile(null);
    setLastEdited('input');
    setError(null);
  };

  const handleFileUpload = (event) => {
    selectFile(event.target.files?.[0]);
  };

  const handleCopy = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy Ascii85 output:', err);
      setError('复制失败，请手动选择并复制结果');
    }
  };

  const downloadBlob = (blob, fileName) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadEncoded = () => {
    if (!outputText) return;
    downloadBlob(new Blob([outputText], { type: 'text/plain;charset=utf-8' }), 'base85_output.txt');
  };

  const handleDownloadDecoded = () => {
    if (!decodedFile) return;
    const extension = decodedFile.isText ? 'txt' : 'bin';
    downloadBlob(
      new Blob([decodedFile.bytes], { type: 'application/octet-stream' }),
      `decoded_file.${extension}`,
    );
  };

  const handleEncodingOption = (setter, checked) => {
    encodeRequestRef.current += 1;
    setter(checked);
    if (lastEdited !== 'output') setLastEdited('input');
  };

  const onDragOver = (event) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div className="flex flex-col gap-4 max-w-[1600px] mx-auto">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg relative flex items-center gap-2 animate-in fade-in slide-in-from-top-2" role="alert">
          <AlertCircle size={20} className="shrink-0" />
          <span className="block sm:inline font-medium pr-6">{error}</span>
          <button
            type="button"
            className="absolute top-0 bottom-0 right-0 px-4 py-3 cursor-pointer"
            onClick={() => setError(null)}
            aria-label="关闭错误提示"
          >
            <X size={18} />
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row min-h-0 lg:h-[calc(100vh-140px)] lg:min-h-[600px] gap-4 p-4">
        <div
          className={`flex-1 min-h-[360px] lg:min-h-0 flex flex-col bg-div-theme rounded-xl shadow-sm border ${isDragging ? 'border-accent border-2' : 'border-border-theme'} overflow-hidden transition-colors`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-theme bg-div-secondary">
            <h3 className="font-semibold text-text-theme flex items-center gap-2">
              <FileText size={18} />
              原文本 / 文件
            </h3>
            <div className="flex gap-2">
              {decodedFile && (
                <button type="button" onClick={handleDownloadDecoded} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover transition-colors cursor-pointer" title="下载解码文件" aria-label="下载解码文件">
                  <Download size={16} />
                </button>
              )}
              <button type="button" onClick={handleClear} className="p-1.5 text-text-secondary hover:text-red-500 rounded hover:bg-div-hover transition-colors cursor-pointer" title="清空" aria-label="清空">
                <Trash2 size={16} />
              </button>
              <button type="button" onClick={handlePaste} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover transition-colors cursor-pointer" title="粘贴" aria-label="从剪贴板粘贴">
                <Clipboard size={16} />
              </button>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover transition-colors cursor-pointer" title="上传文件" aria-label="上传文件">
                <Upload size={16} />
              </button>
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
            </div>
          </div>

          <div className="flex-1 relative p-0 overflow-auto">
            {sourceFile ? (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div className="bg-div-secondary border border-border-theme rounded-lg p-6 w-full max-w-sm shadow-sm relative">
                  <button type="button" onClick={handleClear} className="absolute top-2 right-2 text-text-secondary hover:text-red-500 cursor-pointer" aria-label="移除文件">
                    <X size={18} />
                  </button>
                  <div className="flex flex-col items-center text-center">
                    <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mb-4 text-accent">
                      <FileText size={32} />
                    </div>
                    <h4 className="font-medium text-text-theme truncate w-full mb-1">{sourceFile.name}</h4>
                    <p className="text-sm text-text-secondary">{formatBytes(sourceFile.size)}</p>
                  </div>
                </div>
              </div>
            ) : decodedFile && !decodedFile.isText ? (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div className="bg-div-secondary border border-border-theme rounded-lg p-6 w-full max-w-sm shadow-sm text-center">
                  <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mb-4 text-accent mx-auto">
                    <File size={32} />
                  </div>
                  <h4 className="font-medium text-text-theme mb-1">解码文件</h4>
                  <p className="text-sm text-text-secondary mb-1">{formatBytes(decodedFile.bytes.length)} · 二进制数据</p>
                  <p className="text-xs text-text-secondary mb-4">Ascii85 不保存原文件名和文件类型</p>
                  <button type="button" onClick={handleDownloadDecoded} className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-white rounded hover:bg-accent/90 transition-colors cursor-pointer">
                    <Download size={16} />
                    下载文件
                  </button>
                </div>
              </div>
            ) : (
              <textarea
                className="w-full h-full p-4 bg-transparent border-none outline-none resize-none text-text-theme placeholder:text-text-secondary/50 font-mono text-sm"
                placeholder="在此输入文本，或拖拽文件进行 Base85 编码..."
                value={inputText}
                onChange={handleInputChange}
                aria-label="原文本或解码后的文本"
              />
            )}

            {isDragging && (
              <div className="absolute inset-0 bg-accent/10 flex items-center justify-center backdrop-blur-sm z-10 pointer-events-none">
                <div className="text-accent font-medium text-lg flex flex-col items-center">
                  <Upload size={48} className="mb-4" />
                  释放以上传文件
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex lg:flex-col justify-center items-center gap-4 py-2 lg:py-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              setLastEdited('input');
              processEncode(inputText, sourceFile, wrapDelimiters, compressZero);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-lg hover:bg-accent/90 shadow-sm transition-colors font-medium text-sm cursor-pointer"
          >
            <span>编码</span>
            <ArrowRight className="hidden lg:block" size={16} />
            <ArrowDown className="lg:hidden" size={16} />
          </button>

          <button
            type="button"
            onClick={() => {
              setLastEdited('output');
              processDecode(outputText);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-div-secondary border border-border-theme text-text-theme rounded-lg hover:bg-div-hover shadow-sm transition-colors font-medium text-sm cursor-pointer"
          >
            <ArrowLeft className="hidden lg:block" size={16} />
            <ArrowUp className="lg:hidden" size={16} />
            <span>解码</span>
          </button>
        </div>

        <div className="flex-1 min-h-[360px] lg:min-h-0 flex flex-col bg-div-theme rounded-xl shadow-sm border border-border-theme overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border-theme bg-div-secondary">
            <h3 className="font-semibold text-text-theme">Base85 编码结果</h3>
            <div className="flex gap-2">
              <button type="button" onClick={handleCopy} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover transition-colors cursor-pointer" title="复制" aria-label="复制 Base85 结果">
                {copied ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
              </button>
              <button type="button" onClick={handleDownloadEncoded} className="p-1.5 text-text-secondary hover:text-accent rounded hover:bg-div-hover transition-colors cursor-pointer" title="下载" aria-label="下载 Base85 结果">
                <Download size={16} />
              </button>
            </div>
          </div>

          <div className="flex-1 relative">
            <textarea
              className="w-full h-full p-4 bg-transparent border-none outline-none resize-none text-text-theme placeholder:text-text-secondary/50 font-mono text-sm"
              placeholder="Base85 结果将显示在这里，也可在此输入 Base85 进行解码..."
              value={outputText}
              onChange={handleOutputChange}
              aria-label="Base85 编码结果或待解码内容"
              spellCheck="false"
            />
          </div>

          <div className="px-4 py-3 border-t border-border-theme bg-div-secondary/50 space-y-2">
            <label className="flex items-center gap-2 text-sm text-text-theme cursor-pointer select-none">
              <input
                type="checkbox"
                checked={wrapDelimiters}
                onChange={(event) => handleEncodingOption(setWrapDelimiters, event.target.checked)}
                className="rounded border-border-theme text-accent focus:ring-accent"
              />
              <span>使用 Adobe 包裹符 (&lt;~ ~&gt;)</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-text-theme cursor-pointer select-none">
              <input
                type="checkbox"
                checked={compressZero}
                onChange={(event) => handleEncodingOption(setCompressZero, event.target.checked)}
                className="rounded border-border-theme text-accent focus:ring-accent"
              />
              <span>使用 z 压缩完整的全零字节块</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Base85EncoderDecoder;
