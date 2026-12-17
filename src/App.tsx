import React, { useState, useEffect } from 'react';
import {
  Folder,
  FileCode2,
  FileJson,
  FileText,
  Search,
  GitBranch,
  Settings,
  Terminal,
  ChevronDown,
  ChevronRight,
  Bot,
  PanelRightClose,
  PanelRightOpen,
  Send,
  Loader2,
  MoreHorizontal,
  GitCommit,
  Clock,
  Copy,
  Check
} from 'lucide-react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

type FileNode = {
  name: string;
  type: 'file' | 'folder';
  content?: string;
  language?: string;
  path?: string;
  children?: FileNode[];
};

type CommitInfo = {
  id: string;
  message: string;
  timestamp: string;
  author: string;
};

const getMockHistory = (fileName: string): CommitInfo[] => {
  return [
    { id: 'a1b2c3d', message: `Update ${fileName} logic`, timestamp: '10 mins ago', author: 'You' },
    { id: 'f4e5d6c', message: `Fix typos in ${fileName}`, timestamp: '2 hours ago', author: 'Codex' },
    { id: '7g8h9i0', message: `Initial commit for ${fileName}`, timestamp: '1 day ago', author: 'You' },
  ];
};

export default function App() {
  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<FileNode | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['codex-kata-profile']));
  const [sidebarWidth] = useState(260);
  const [chatOpen, setChatOpen] = useState(true);
  const [chatMessages, setChatMessages] = useState<{role: 'user'|'assistant', content: string}[]>([
    { role: 'assistant', content: 'Codex initialized. Kata profile loaded. How can I assist you with this workspace?' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  
  const [explorerExpanded, setExplorerExpanded] = useState(true);
  const [timelineExpanded, setTimelineExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    const fetchTree = async (retries = 10) => {
      try {
        const res = await fetch('/api/files');
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const data = await res.json();
        if (mounted && data && data.length > 0) {
          setFileTree(data);
          // Set initial expanded folders based on top level
          const toExpand = new Set<string>();
          toExpand.add(data[0].path);
          setExpandedFolders(toExpand);
        }
      } catch (err) {
        console.error('Failed to fetch file tree:', err);
        if (retries > 0 && mounted) {
          setTimeout(() => fetchTree(retries - 1), 1000);
        }
      }
    };
    
    fetchTree();
    return () => { mounted = false; };
  }, []);

  const handleCopy = () => {
    if (activeFile?.content) {
      navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const toggleFolder = (path: string) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedFolders(newExpanded);
  };

  const selectFile = async (node: FileNode) => {
    if (node.type === 'folder') return;
    
    // If we already have the content, just set it
    if (node.content) {
      setActiveFile(node);
      return;
    }

    setIsLoadingFile(true);
    setActiveFile({ ...node, content: 'Loading...' });
    
    try {
      const res = await fetch(`/api/files/content?path=${encodeURIComponent(node.path!)}`);
      const data = await res.json();
      
      const loadedNode = { ...node, content: data.content };
      setActiveFile(loadedNode);
      
      // Update the file tree with the fetched content
      const updateNodeInTree = (nodes: FileNode[]): FileNode[] => {
        return nodes.map(n => {
          if (n.path === node.path) return loadedNode;
          if (n.children) return { ...n, children: updateNodeInTree(n.children) };
          return n;
        });
      };
      setFileTree(updateNodeInTree(fileTree));
    } catch (err) {
      console.error(err);
      setActiveFile({ ...node, content: 'Error loading file.' });
    } finally {
      setIsLoadingFile(false);
    }
  };

  const getFileIcon = (name: string) => {
    if (name.endsWith('.json')) return <FileJson size={14} className="text-[#cbcb41]" />;
    if (name.endsWith('.md')) return <FileText size={14} className="text-[#519aba]" />;
    if (name.endsWith('.toml')) return <FileCode2 size={14} className="text-[#b06fdb]" />;
    if (name.endsWith('.sh')) return <Terminal size={14} className="text-[#4d9f4d]" />;
    if (name.endsWith('.py')) return <FileCode2 size={14} className="text-[#3572A5]" />;
    return <FileText size={14} className="text-gray-400" />;
  };

  const renderTree = (nodes: FileNode[]) => {
    return nodes.map((node) => {
      const path = node.path!;
      const isExpanded = expandedFolders.has(path);
      const isActive = activeFile?.path === path;

      if (node.type === 'folder') {
        return (
          <div key={path} className="select-none">
            <div
              className={`flex items-center gap-1.5 px-2 py-1 cursor-pointer hover:bg-[#2a2d2e] text-[#cccccc] ${isActive ? 'bg-[#37373d]' : ''}`}
              onClick={() => toggleFolder(path)}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Folder size={14} className="text-[#dcb67a]" fill="#dcb67a" fillOpacity={0.2} />
              <span className="text-sm truncate">{node.name}</span>
            </div>
            {isExpanded && node.children && (
              <div className="pl-3 border-l border-[#404040] ml-3">
                {renderTree(node.children)}
              </div>
            )}
          </div>
        );
      }

      return (
        <div
          key={path}
          className={`flex items-center gap-1.5 px-2 py-1 cursor-pointer hover:bg-[#2a2d2e] text-[#cccccc] select-none ${isActive ? 'bg-[#37373d] text-white' : ''}`}
          onClick={() => selectFile(node)}
        >
          <span className="w-3 shrink-0" /> {/* Spacer for alignment with folders */}
          {getFileIcon(node.name)}
          <span className="text-sm truncate">{node.name}</span>
        </div>
      );
    });
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const newMsg = { role: 'user' as const, content: chatInput };
    const newMessages = [...chatMessages, newMsg];
    setChatMessages(newMessages);
    setChatInput('');
    setIsTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages })
      });
      const data = await res.json();
      
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: data.reply || 'Sorry, no response.'
      }]);
    } catch (err) {
      console.error(err);
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Error communicating with Codex backend.'
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="flex h-screen bg-[#1e1e1e] text-[#cccccc] font-sans overflow-hidden selection:bg-[#264f78]">
      {/* Activity Bar */}
      <div className="w-12 bg-[#333333] flex flex-col items-center py-2 shrink-0 border-r border-[#252526]">
        <div className="flex flex-col gap-4">
          <div className="p-2 text-white border-l-2 border-white cursor-pointer relative">
            <FileCode2 size={24} strokeWidth={1.5} />
          </div>
          <div className="p-2 text-[#858585] cursor-pointer hover:text-white">
            <Search size={24} strokeWidth={1.5} />
          </div>
          <div className="p-2 text-[#858585] cursor-pointer hover:text-white">
            <GitBranch size={24} strokeWidth={1.5} />
          </div>
          <div className="p-2 text-[#858585] cursor-pointer hover:text-white">
            <Bot size={24} strokeWidth={1.5} />
          </div>
        </div>
        <div className="mt-auto flex flex-col gap-4">
          <div className="p-2 text-[#858585] cursor-pointer hover:text-white">
            <Settings size={24} strokeWidth={1.5} />
          </div>
        </div>
      </div>

      {/* Sidebar - Explorer & Timeline */}
      <div
        className="bg-[#252526] flex flex-col shrink-0 border-r border-[#2d2d2d]"
        style={{ width: sidebarWidth }}
      >
        <div 
          className="px-4 py-3 text-xs text-[#bbbbbb] tracking-wide flex items-center gap-1 cursor-pointer select-none"
          onClick={() => setExplorerExpanded(!explorerExpanded)}
        >
          {explorerExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          EXPLORER
        </div>
        {explorerExpanded && (
          <div className="overflow-y-auto py-1 border-b border-[#2d2d2d]" style={{ maxHeight: '50%' }}>
            {renderTree(fileTree)}
          </div>
        )}
        
        <div 
          className="px-4 py-3 text-xs text-[#bbbbbb] tracking-wide flex items-center gap-1 cursor-pointer select-none"
          onClick={() => setTimelineExpanded(!timelineExpanded)}
        >
          {timelineExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          TIMELINE
        </div>
        {timelineExpanded && (
          <div className="flex-1 overflow-y-auto py-1">
            {activeFile && activeFile.type === 'file' ? (
              <div className="px-2 pb-4">
                <div className="text-xs text-[#cccccc] mb-2 px-2 opacity-70">
                  Git History for {activeFile.name}
                </div>
                <div className="relative border-l border-[#404040] ml-4 mt-2 space-y-4">
                  {getMockHistory(activeFile.name).map((commit, i) => (
                    <div key={i} className="relative pl-4 group">
                      <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 bg-[#007acc] rounded-full border-2 border-[#252526]" />
                      <div className="flex flex-col gap-1 p-2 -my-2 hover:bg-[#2a2d2e] cursor-pointer rounded text-[#cccccc]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium truncate pr-2 group-hover:text-white transition-colors">{commit.message}</span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-[#858585]">
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-[#519aba]">{commit.id}</span>
                            <span>·</span>
                            <span>{commit.author}</span>
                          </div>
                          <div className="flex items-center gap-1 text-nowrap">
                            <Clock size={10} />
                            <span>{commit.timestamp}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="px-4 py-2 text-xs text-[#858585] italic">No file selected</div>
            )}
          </div>
        )}
      </div>

      {/* Main Editor Area */}
      <div className="flex-1 flex flex-col bg-[#1e1e1e] min-w-0">
        {/* Editor Tabs */}
        <div className="h-9 bg-[#252526] flex shrink-0 justify-between items-center pr-4">
          <div className="flex shrink-0 overflow-x-auto no-scrollbar h-full">
            {activeFile && (
              <div className="flex items-center gap-2 px-4 py-1 bg-[#1e1e1e] text-[#ffffff] min-w-max cursor-pointer border-t border-t-[#007acc]">
                {getFileIcon(activeFile.name)}
                <span className="text-sm italic">{activeFile.name}</span>
              </div>
            )}
          </div>
          {activeFile && activeFile.type === 'file' && activeFile.content && (
            <button
              onClick={handleCopy}
              className="text-[#858585] hover:text-[#cccccc] transition-colors flex items-center gap-1"
              title="Copy to Clipboard"
            >
              {copied ? <Check size={16} className="text-[#89d185]" /> : <Copy size={16} />}
            </button>
          )}
        </div>

        {/* Editor Content */}
        <div className="flex-1 overflow-auto bg-[#1e1e1e]">
          {activeFile ? (
            <div className="h-full">
              <SyntaxHighlighter
                language={activeFile.language || 'text'}
                style={vscDarkPlus}
                customStyle={{
                  margin: 0,
                  padding: '1rem',
                  background: 'transparent',
                  fontSize: '14px',
                  fontFamily: '"JetBrains Mono", "Fira Code", Consolas, monospace',
                  height: '100%',
                }}
                showLineNumbers={true}
                lineNumberStyle={{
                  minWidth: '2.5em',
                  paddingRight: '1em',
                  color: '#6e7681',
                  textAlign: 'right'
                }}
              >
                {activeFile.content || ''}
              </SyntaxHighlighter>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center h-full">
              <div className="text-center">
                <Bot size={64} className="mx-auto text-[#333333] mb-4" strokeWidth={1} />
                <h1 className="text-2xl font-semibold text-[#444444]">Codex IDE</h1>
                <p className="text-[#666666] mt-2">Select a file to view its contents</p>
              </div>
            </div>
          )}
        </div>

        {/* Terminal/Status Bar area (simplified) */}
        <div className="h-6 bg-[#007acc] text-white flex items-center px-3 text-xs shrink-0 select-none">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1 cursor-pointer hover:bg-[#1f8ad2] px-1 rounded"><GitBranch size={12} /> main</span>
            <span className="cursor-pointer hover:bg-[#1f8ad2] px-1 rounded">Codex: Active</span>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <span className="cursor-pointer hover:bg-[#1f8ad2] px-1 rounded">UTF-8</span>
            <span className="cursor-pointer hover:bg-[#1f8ad2] px-1 rounded">{activeFile?.language === 'json' ? 'JSON' : activeFile?.language === 'toml' ? 'TOML' : 'Markdown'}</span>
            <span
              className="flex items-center gap-1 cursor-pointer hover:bg-[#1f8ad2] px-1 rounded"
              onClick={() => setChatOpen(!chatOpen)}
            >
              {chatOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
              Chat
            </span>
          </div>
        </div>
      </div>

      {/* Codex Chat Panel */}
      {chatOpen && (
        <div className="w-[340px] bg-[#252526] border-l border-[#2d2d2d] flex flex-col shrink-0">
          <div className="h-9 flex items-center px-4 shrink-0 justify-between">
            <div className="text-xs uppercase tracking-wide text-[#cccccc] flex items-center gap-2">
              CODEX CHAT
            </div>
            <div className="flex items-center gap-2">
              <button className="text-[#858585] hover:text-white">
                <MoreHorizontal size={14} />
              </button>
              <button onClick={() => setChatOpen(false)} className="text-[#858585] hover:text-white">
                <PanelRightClose size={14} />
              </button>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {chatMessages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold text-[#cccccc]">{msg.role === 'user' ? 'You' : 'Codex'}</span>
                </div>
                <div className={`p-3 rounded-md text-[13px] leading-relaxed shadow-sm w-[90%] ${msg.role === 'user' ? 'bg-[#007acc] text-white' : 'bg-[#37373d] text-[#cccccc] border border-[#454545]'}`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex flex-col items-start">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold text-[#cccccc]">Codex</span>
                </div>
                <div className="p-3 rounded-md text-[13px] shadow-sm bg-[#37373d] text-[#cccccc] border border-[#454545] flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin text-[#007acc]" /> Thinking...
                </div>
              </div>
            )}
          </div>

          <div className="p-4 bg-[#252526]">
            <form onSubmit={handleChatSubmit} className="relative">
              <textarea
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleChatSubmit(e);
                  }
                }}
                placeholder="Ask Codex..."
                rows={2}
                className="w-full bg-[#3c3c3c] border border-[#3c3c3c] rounded p-2.5 pr-8 text-[13px] text-[#cccccc] focus:outline-none focus:border-[#007acc] focus:bg-[#3c3c3c] placeholder-[#858585] resize-none"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || isTyping}
                className="absolute right-2 bottom-2 p-1 bg-[#007acc] text-white rounded hover:bg-[#005f9e] disabled:opacity-50 disabled:bg-[#3c3c3c] disabled:text-[#858585]"
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
