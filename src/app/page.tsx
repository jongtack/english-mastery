/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-unused-vars */
'use client';

import { useEffect, useState, useRef } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Calendar as CalendarIcon, PenTool, Sparkles, CheckCircle2, History, ChevronLeft, ChevronRight, BarChart3, Trash2, RefreshCcw, Volume2, X, BookOpen } from 'lucide-react';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths,
  getYear
} from 'date-fns';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { normalizeKoreanMarkdown, remarkStripHairSpace } from '@/lib/markdown';

export default function Home() {
  const { 
    topic, setTopic, 
    englishText, setEnglishText, 
    feedbackData, setFeedbackData, 
    isSubmitting, setIsSubmitting, 
    style, setStyle,
    level, setLevel,
    vocabLevel, setVocabLevel,
    conversationHistory, setConversationHistory,
    isAITyping, setIsAITyping,
    vocabData, setVocabData,
    reset 
  } = useAppStore();
  
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [accessCode, setAccessCode] = useState(['', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [authError, setAuthError] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [showEtymologyModal, setShowEtymologyModal] = useState(false);
  const [isLoadingTopic, setIsLoadingTopic] = useState(false);
  
  const [view, setView] = useState<'practice' | 'history' | 'analytics'>('practice');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [historyData, setHistoryData] = useState<any[]>([]);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const minH = style === 'Vocabulary' ? 100 : style === 'Diary' ? 200 : 150;
      textareaRef.current.style.height = `${Math.max(minH, textareaRef.current.scrollHeight)}px`;
    }
  }, [englishText, style]);

  useEffect(() => {
    if (!showEtymologyModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowEtymologyModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showEtymologyModal]);

  useEffect(() => {
    if (chatInputRef.current) {
      chatInputRef.current.style.height = 'auto';
      chatInputRef.current.style.height = `${Math.max(48, Math.min(150, chatInputRef.current.scrollHeight))}px`;
    }
  }, [chatInput]);

  useEffect(() => {
    if (style === 'Conversation') {
      setTimeout(() => {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      }, 50);

      // Auto focus when it's user's turn
      if (!isAITyping && conversationHistory.length > 0 && chatInputRef.current) {
        chatInputRef.current.focus();
      }
    }
  }, [conversationHistory, isAITyping, style]);
  
  // Calendar States
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [expandAll, setExpandAll] = useState(false);

  // Swipe Gestures
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [touchEndX, setTouchEndX] = useState<number | null>(null);
  const [touchStartTime, setTouchStartTime] = useState<number | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isVerticalScroll, setIsVerticalScroll] = useState(false);

  const minSwipeDistance = 50;
  const viewsArray = ['practice', 'history', 'analytics'];

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchEndX(null);
    setTouchStartX(e.targetTouches[0].clientX);
    setTouchStartY(e.targetTouches[0].clientY);
    setTouchStartTime(Date.now());
    setIsDragging(false);
    setIsVerticalScroll(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX === null || touchStartY === null) return;
    
    const currentX = e.targetTouches[0].clientX;
    const currentY = e.targetTouches[0].clientY;
    
    const deltaX = currentX - touchStartX;
    const deltaY = currentY - touchStartY;
    
    if (!isDragging && !isVerticalScroll) {
      if (Math.abs(deltaY) > Math.abs(deltaX)) {
        setIsVerticalScroll(true);
      } else if (Math.abs(deltaX) > 10) {
        setIsDragging(true);
      }
    }
    
    if (isVerticalScroll) return;

    setTouchEndX(currentX);
    const currentIndex = viewsArray.indexOf(view);
    
    if ((currentIndex === 0 && deltaX > 0) || (currentIndex === viewsArray.length - 1 && deltaX < 0)) {
      setSwipeOffset(deltaX * 0.3);
    } else {
      setSwipeOffset(deltaX);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    setIsVerticalScroll(false);
    
    if (touchStartX === null || touchEndX === null || touchStartTime === null) {
      setSwipeOffset(0);
      return;
    }
    
    const deltaX = touchStartX - touchEndX;
    const timeElapsed = Date.now() - touchStartTime;
    const velocity = Math.abs(deltaX) / timeElapsed;
    
    // Require a minimum velocity (e.g. 0.5px/ms) or a very long swipe distance
    const isFastSwipe = velocity > 0.5;
    const isLongSwipe = Math.abs(deltaX) > 100;
    const isValidSwipe = (isFastSwipe && Math.abs(deltaX) > minSwipeDistance) || isLongSwipe;
    
    const isLeftSwipe = isValidSwipe && deltaX > 0;
    const isRightSwipe = isValidSwipe && deltaX < 0;
    const currentIndex = viewsArray.indexOf(view);
    
    if (isLeftSwipe && currentIndex < viewsArray.length - 1) {
      setView(viewsArray[currentIndex + 1] as 'practice' | 'history' | 'analytics');
    } else if (isRightSwipe && currentIndex > 0) {
      setView(viewsArray[currentIndex - 1] as 'practice' | 'history' | 'analytics');
    }
    
    setSwipeOffset(0);
    setTouchStartX(null);
    setTouchStartY(null);
    setTouchEndX(null);
    setTouchStartTime(null);
  };

  useEffect(() => {
    setExpandAll(false);
  }, [selectedDate]);

  useEffect(() => {
    const auth = localStorage.getItem('english_mastery_auth');
    if (auth === 'true') {
      setIsAuthenticated(true);
    } else {
      setIsAuthenticated(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && !topic && view === 'practice') {
      if (style === 'Diary') {
        setTopic(`[Diary] ${format(new Date(), 'yyyy-MM-dd')}`);
      } else {
        fetchTopic();
      }
    }
  }, [view, isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && (view === 'history' || view === 'analytics')) {
      loadHistory();
      if (view === 'history' && !selectedDate) {
        setSelectedDate(new Date());
      }
    }
  }, [view, isAuthenticated]);

  const handleAuth = async (codeStr?: string) => {
    const code = codeStr || accessCode.join('');
    try {
      const res = await fetch('/api/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('english_mastery_auth', 'true');
        setIsAuthenticated(true);
      } else {
        setAuthError('Access code is incorrect.');
      }
    } catch {
      setAuthError('An error occurred. Please try again.');
    }
  };

  const handleAccessCodeChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    
    const newCode = [...accessCode];
    newCode[index] = value;
    setAccessCode(newCode);
    setAuthError('');

    if (value !== '') {
      if (index < 3) {
        inputRefs.current[index + 1]?.focus();
      } else {
        const fullCode = newCode.join('');
        if (fullCode.length === 4) {
          handleAuth(fullCode);
        }
      }
    }
  };

  const handleAccessCodeKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !accessCode[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speakText = async (text: string) => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      const audio = new Audio(`/api/tts?text=${encodeURIComponent(text)}`);
      audioRef.current = audio;
      await audio.play();
    } catch (err) {
      console.error('Audio playback failed, falling back to speechSynthesis:', err);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        window.speechSynthesis.speak(utterance);
      }
    }
  };

  async function fetchTopic(overrideStyle?: string, overrideLevel?: string, overrideVocabLevel?: string) {
    const styleToUse = overrideStyle || style;
    const levelToUse = overrideLevel || level;
    const vocabLevelToUse = overrideVocabLevel || vocabLevel;
    setShowEtymologyModal(false);
    reset(); // Reset topic to show loading state and clear old texts
    if (styleToUse === 'Diary') {
      setTopic(`[Diary] ${format(new Date(), 'yyyy-MM-dd')}`);
      return;
    }
    setIsLoadingTopic(true);
    try {
      const { recentTopics } = useAppStore.getState();
      const res = await fetch('/api/topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ style: styleToUse, level: levelToUse, vocabLevel: vocabLevelToUse, recentTopics })
      });
      const data = await res.json();
      if (data.topic) {
        setTopic(data.topic);
        if (styleToUse === 'Conversation' && data.firstMessage) {
          setConversationHistory([{ role: 'AI', text: data.firstMessage }]);
        } else if (styleToUse === 'Vocabulary' && data.vocabData) {
          setVocabData(data.vocabData);
        }
      } else if (data.error) {
        alert("Error fetching topic: " + data.error);
        setTopic("Failed to load topic. Please check API Key.");
      }
    } catch (error) {
      console.error(error);
      alert("Network error fetching topic.");
      setTopic("Network Error");
    } finally {
      setIsLoadingTopic(false);
    }
  }

  async function loadHistory() {
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      if (data.practices) {
        setHistoryData(data.practices);
      }
    } catch (error) {
      console.error(error);
    }
  }

  const handleSendChat = async () => {
    if (!chatInput.trim() || isAITyping) return;
    
    const newUserMsg: {role: 'AI'|'User', text: string} = { role: 'User', text: chatInput };
    const newHistory = [...conversationHistory, newUserMsg];
    setConversationHistory(newHistory);
    setChatInput('');
    setIsAITyping(true);
    
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, history: newHistory, level })
      });
      const data = await res.json();
      if (data.reply) {
        setConversationHistory([...newHistory, { role: 'AI', text: data.reply }]);
      } else {
        alert("Error from chat API: " + data.error);
      }
    } catch (e) {
      console.error(e);
      alert("Network error talking to AI.");
    } finally {
      setIsAITyping(false);
    }
  };

  const handleSubmit = async () => {
    let finalEnglishText = englishText;
    const effectiveTopic = style === 'Diary' ? (topic || `[Diary] ${format(new Date(), 'yyyy-MM-dd')}`) : topic;
    
    if (style === 'Conversation') {
      if (conversationHistory.length === 0) {
        alert("대화를 시작해 주세요.");
        return;
      }
      finalEnglishText = conversationHistory.map(m => `${m.role}: ${m.text}`).join('\n');
    } else {
      if (englishText.trim().length === 0) {
        alert(style === 'Diary' ? "영어 일기를 작성해 주세요." : "영어 영작문을 입력해 주세요.");
        return;
      }
    }
    
    setIsSubmitting(true);
    setFeedbackData({ feedback: '', score: undefined, exampleText: '' });
    
    // Auto scroll down to feedback section
    setTimeout(() => {
      feedbackRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
    
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: effectiveTopic, englishText: finalEnglishText, conversationHistory, style, vocabData })
      });
      
      if (!res.ok) throw new Error('Failed to fetch feedback');

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No stream available');
      
      const decoder = new TextDecoder();
      let done = false;
      let accumulated = "";

      let finalScore: number | undefined = undefined;
      let finalExample = '';
      let finalFeedback = '';

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        
        if (value) {
          accumulated += decoder.decode(value, { stream: true });
          
          let remaining = accumulated;
          let tempScore = '';
          let tempFeedback = '';
          let tempExample = '';
          
          if (remaining.includes('---SCORE---')) {
             let scorePart = remaining.split('---SCORE---')[1] || '';
             if (scorePart.includes('---FEEDBACK---')) {
                const parts = scorePart.split('---FEEDBACK---');
                tempScore = parts[0].trim();
                let feedbackPart = parts[1] || '';
                
                if (feedbackPart.includes('---EXAMPLE---')) {
                   const fbParts = feedbackPart.split('---EXAMPLE---');
                   tempFeedback = fbParts[0].trim();
                   tempExample = fbParts[1].trim();
                } else {
                   tempFeedback = feedbackPart.trim();
                }
             } else {
                tempScore = scorePart.trim();
             }
          }

          finalScore = tempScore && !isNaN(parseInt(tempScore)) ? parseInt(tempScore) : undefined;
          finalFeedback = tempFeedback;
          finalExample = tempExample;

          setFeedbackData({
            score: finalScore,
            feedback: finalFeedback,
            exampleText: finalExample
          });
          
          // Continuous scroll
          setTimeout(() => {
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
          }, 50);
        }
      }

      // Save to database after stream finishes
      if (finalFeedback || finalExample) {
        await fetch('/api/practice/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            topic: effectiveTopic, englishText: finalEnglishText, 
            exampleText: finalExample, 
            feedback: finalFeedback, 
            score: finalScore 
          })
        });
      }

    } catch (error) {
      console.error(error);
      alert("제출 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("정말 이 작문 기록을 삭제하시겠습니까?")) return;
    try {
      const res = await fetch(`/api/practice/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        alert("기록이 성공적으로 삭제되었습니다.");
        loadHistory();
      } else {
        alert("삭제에 실패했습니다: " + data.error);
      }
    } catch (error) {
      console.error(error);
      alert("삭제 중 오류가 발생했습니다.");
    }
  };

  // Calendar Helpers
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const onDateClick = (day: Date) => setSelectedDate(day);

  const renderCalendar = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const dateFormat = "d";
    const days = eachDayOfInterval({ start: startDate, end: endDate });

    // Group practices by date string (YYYY-MM-DD)
    const practiceCountsByDate: Record<string, number> = {};
    historyData.forEach(prac => {
      const d = format(new Date(prac.date), 'yyyy-MM-dd');
      practiceCountsByDate[d] = (practiceCountsByDate[d] || 0) + 1;
    });

    return (
      <div className="calendar-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
          <div key={i} className="calendar-day-header">{d}</div>
        ))}
        {days.map((day, i) => {
          const dayKey = format(day, 'yyyy-MM-dd');
          const count = practiceCountsByDate[dayKey] || 0;
          const isSelected = selectedDate && isSameDay(day, selectedDate);
          const isCurrentMonth = isSameMonth(day, monthStart);

          return (
            <div
              key={i}
              className={`calendar-cell ${!isCurrentMonth ? 'disabled' : ''} ${isSelected ? 'active' : ''}`}
              onClick={() => onDateClick(day)}
            >
              <span style={{ fontWeight: isSelected ? 'bold' : 'normal', opacity: !isCurrentMonth ? 0.5 : 1 }}>
                {format(day, dateFormat)}
              </span>
              {count > 0 && isCurrentMonth && (
                <div className="calendar-badge">{count}</div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // Filter selected date's practices
  const selectedDatePractices = selectedDate 
    ? historyData.filter(prac => isSameDay(new Date(prac.date), selectedDate))
    : [];

  // Stats
  const currentYear = getYear(currentMonth);
  const thisYearPractices = historyData.filter(prac => getYear(new Date(prac.date)) === currentYear).length;
  const thisMonthPractices = historyData.filter(prac => isSameMonth(new Date(prac.date), currentMonth)).length;

  // Analytics Chart Data Preparation
  const getChartData = () => {
    // Sort practices by date ascending, take ones with score
    const scoredPractices = historyData
      .filter(prac => prac.score !== null && prac.score !== undefined)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
    return scoredPractices.map((prac, index) => ({
      name: `${format(new Date(prac.date), 'MM/dd HH:mm')}#${index}`,
      score: prac.score,
      topic: prac.topic
    }));
  };

  const getActivityData = () => {
    const counts: Record<string, number> = {};
    
    // Sort by date ascending
    const sortedData = [...historyData].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    sortedData.forEach(prac => {
      const d = format(new Date(prac.date), 'MM/dd');
      counts[d] = (counts[d] || 0) + 1;
    });

    return Object.keys(counts).map(dateStr => ({
      name: dateStr,
      count: counts[dateStr]
    }));
  };

  const chartData = getChartData();
  const activityData = getActivityData();

  if (isAuthenticated === null) return null; // Initial loading state

  if (isAuthenticated === false) {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
        <div className="glass-panel panel-content" style={{ maxWidth: '400px', width: '100%', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
            <PenTool size={48} color="var(--primary)" />
          </div>
          <h2 style={{ marginBottom: '1rem', color: 'var(--foreground)' }}>Access Required</h2>
          <p style={{ marginBottom: '2rem', opacity: 0.8 }}>이 앱은 개인용 작문 연습 도구입니다. 접근 코드를 입력해 주세요.</p>
          
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
            {[0, 1, 2, 3].map((index) => (
              <input
                key={index}
                ref={(el) => { inputRefs.current[index] = el; }}
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={accessCode[index]}
                onChange={(e) => handleAccessCodeChange(index, e.target.value)}
                onKeyDown={(e) => handleAccessCodeKeyDown(index, e)}
                style={{ 
                  width: '3.5rem', 
                  height: '4.5rem', 
                  fontSize: '2rem', 
                  textAlign: 'center', 
                  borderRadius: '1rem', 
                  border: '2px solid var(--border)', 
                  background: 'var(--surface)', 
                  color: 'var(--primary)',
                  fontWeight: 'bold',
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
                onFocus={(e) => e.target.style.borderColor = 'var(--primary)'}
                onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
              />
            ))}
          </div>
          
          {authError && <p style={{ color: '#ef4444', fontSize: '0.9rem', marginBottom: '1rem' }}>{authError}</p>}
          <button className="btn-primary" style={{ width: '100%' }} onClick={() => handleAuth()}>
            접속하기
          </button>
        </div>
      </main>
    );
  }

  return (
    <main 
      style={{ minHeight: '100vh', padding: '2rem 1rem', overflowX: 'hidden' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        
        {/* Header */}
        <header className="glass-panel page-header">
          <div className="header-title">
            <PenTool size={28} color="var(--primary)" />
            <h1 className="gradient-text" style={{ fontSize: '1.5rem', margin: 0 }}>English Mastery</h1>
          </div>
          <nav className="header-nav">
            <button 
              className={`btn-primary`} 
              style={{ background: view === 'practice' ? '' : 'transparent', color: view === 'practice' ? '' : 'var(--foreground)', boxShadow: view === 'practice' ? '' : 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={() => setView('practice')}
            >
              <PenTool size={18} /> Practice
            </button>
            <button 
              className={`btn-primary`} 
              style={{ background: view === 'history' ? '' : 'transparent', color: view === 'history' ? '' : 'var(--foreground)', boxShadow: view === 'history' ? '' : 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={() => setView('history')}
            >
              <History size={18} /> History
            </button>
            <button 
              className={`btn-primary`} 
              style={{ background: view === 'analytics' ? '' : 'transparent', color: view === 'analytics' ? '' : 'var(--foreground)', boxShadow: view === 'analytics' ? '' : 'none', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={() => setView('analytics')}
            >
              <BarChart3 size={18} /> Analytics
            </button>
          </nav>
        </header>
      </div>

      <div style={{ overflow: 'hidden', width: '100vw', marginLeft: 'calc(-50vw + 50%)' }}>
        <div style={{
          display: 'flex',
          width: '300%',
          transform: `translateX(calc(-${viewsArray.indexOf(view) * 33.333}% + ${swipeOffset}px))`,
          transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)'
        }}>
          
          {/* Practice Section */}
        <div style={{ 
          width: '33.333%', 
          padding: '0 1rem',
          height: (view === 'practice' || isDragging) ? 'auto' : 0,
          overflow: 'hidden'
        }}>
            <div style={{ maxWidth: '900px', margin: '0 auto' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                {/* Topic Section */}
                <section className="glass-panel panel-content" style={{ textAlign: 'center', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.2rem', color: 'var(--secondary)', textTransform: 'uppercase', letterSpacing: '2px', margin: 0 }}>
                  {style === 'Diary' ? "Today's Diary" : style === 'Vocabulary' ? "Today's Vocabulary" : "Today's Topic"}
                </h2>
                {style !== 'Diary' && (
                  <button 
                    onClick={() => fetchTopic()} 
                    disabled={isLoadingTopic}
                    style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', padding: '0.25rem', opacity: isLoadingTopic ? 0.5 : 1 }}
                    title={style === 'Vocabulary' ? "Generate new word" : "Generate new topic"}
                  >
                    <RefreshCcw size={18} className={isLoadingTopic ? 'animate-spin' : ''} />
                  </button>
                )}
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.35rem', marginBottom: style === 'Diary' ? '1.25rem' : '0.5rem', flexWrap: 'wrap', width: '100%' }}>
                {['Diary', 'Essay', 'Conversation', 'Vocabulary'].map(s => (
                  <button
                    key={s}
                    disabled={isLoadingTopic}
                    onClick={() => {
                      if (style !== s) {
                        setStyle(s as 'Diary' | 'Vocabulary' | 'Essay' | 'Conversation');
                        fetchTopic(s);
                      }
                    }}
                    style={{
                      background: style === s ? 'var(--primary)' : 'transparent',
                      color: style === s ? 'white' : 'var(--foreground)',
                      border: `1px solid var(--primary)`,
                      padding: '0.4rem 0.65rem',
                      borderRadius: '2rem',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      cursor: isLoadingTopic ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s',
                      opacity: isLoadingTopic ? 0.5 : 1,
                      flex: '0 1 auto',
                      textAlign: 'center',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              
              {style === 'Vocabulary' ? (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.25rem', marginBottom: '1.5rem', flexWrap: 'nowrap', width: '100%' }}>
                  {['Middle', 'High', 'College', 'Business'].map(vl => (
                    <button
                      key={vl}
                      disabled={isLoadingTopic}
                      onClick={() => {
                        if (vocabLevel !== vl) {
                          setVocabLevel(vl as 'Middle' | 'High' | 'College' | 'Business');
                          fetchTopic(style, level, vl);
                        }
                      }}
                      style={{
                        background: vocabLevel === vl ? 'var(--secondary)' : 'rgba(128, 128, 128, 0.1)',
                        color: vocabLevel === vl ? 'white' : 'var(--foreground)',
                        border: 'none',
                        padding: '0.3rem 0.6rem',
                        borderRadius: '0.5rem',
                        fontSize: '0.75rem',
                        fontWeight: vocabLevel === vl ? 700 : 500,
                        cursor: isLoadingTopic ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s',
                        opacity: isLoadingTopic ? 0.5 : (vocabLevel === vl ? 1 : 0.6),
                        flex: '0 1 auto',
                        textAlign: 'center',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {vl}
                    </button>
                  ))}
                </div>
              ) : style !== 'Diary' ? (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.25rem', marginBottom: '1.5rem', flexWrap: 'nowrap', width: '100%' }}>
                  {['Beginner', 'Intermediate'].map(l => (
                    <button
                      key={l}
                      disabled={isLoadingTopic}
                      onClick={() => {
                        if (level !== l) {
                          setLevel(l as 'Beginner' | 'Intermediate');
                          fetchTopic(style, l);
                        }
                      }}
                      style={{
                        background: level === l ? 'var(--secondary)' : 'rgba(128, 128, 128, 0.1)',
                        color: level === l ? 'white' : 'var(--foreground)',
                        border: 'none',
                        padding: '0.3rem 0.8rem',
                        borderRadius: '0.5rem',
                        fontSize: '0.75rem',
                        fontWeight: level === l ? 700 : 500,
                        cursor: isLoadingTopic ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s',
                        opacity: isLoadingTopic ? 0.5 : (level === l ? 1 : 0.6),
                        flex: '0 1 auto',
                        textAlign: 'center',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              ) : null}
              
              {style === 'Diary' ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem' }}>
                  <p style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--primary)', margin: 0 }}>
                    📅 {format(new Date(), 'MMMM d, yyyy (EEEE)')}
                  </p>
                  <p style={{ fontSize: '0.95rem', opacity: 0.8, margin: 0, lineHeight: 1.4 }}>
                    주제에 구애받지 않고 오늘 하루 있었던 일이나 생각을 영어로 자유롭게 일기로 써 보세요.
                  </p>
                </div>
              ) : !isLoadingTopic && topic ? (
                style === 'Vocabulary' && vocabData ? (
                  <div style={{ textAlign: 'left', background: 'var(--surface)', padding: '1.5rem', borderRadius: '1rem', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--primary)', margin: 0, wordSpacing: '0.2em' }}>
                          {vocabData.word}
                        </h3>
                        <span style={{ fontSize: '1.1rem', opacity: 0.7, fontFamily: 'monospace', wordSpacing: '0.15em' }}>
                          {vocabData.pronunciation}
                        </span>
                        <button
                          onClick={() => speakText(vocabData.word)}
                          style={{
                            background: 'rgba(99, 102, 241, 0.15)',
                            color: 'var(--primary)',
                            border: 'none',
                            borderRadius: '50%',
                            width: '36px',
                            height: '36px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.2s'
                          }}
                          title="발음 듣기 (Listen)"
                        >
                          <Volume2 size={20} />
                        </button>
                        <button
                          onClick={() => setShowEtymologyModal(true)}
                          style={{
                            background: 'rgba(139, 92, 246, 0.14)',
                            color: 'var(--accent)',
                            border: '1px solid rgba(139, 92, 246, 0.3)',
                            borderRadius: '2rem',
                            height: '36px',
                            padding: '0 0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.3rem',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            whiteSpace: 'nowrap'
                          }}
                          title="단어 어원 보기 (Etymology)"
                        >
                          <BookOpen size={15} /> 어원
                        </button>
                      </div>

                      {(vocabData.levelBadge || vocabData.usageTag) && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          {vocabData.levelBadge && (
                            <span style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              padding: '0.25rem 0.65rem',
                              borderRadius: '2rem',
                              background: 'rgba(99, 102, 241, 0.12)',
                              color: 'var(--primary)',
                              border: '1px solid rgba(99, 102, 241, 0.25)',
                              whiteSpace: 'nowrap'
                            }}>
                              {vocabData.levelBadge}
                            </span>
                          )}
                          {vocabData.usageTag && (
                            <span style={{
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              padding: '0.25rem 0.65rem',
                              borderRadius: '2rem',
                              background: 'rgba(236, 72, 153, 0.1)',
                              color: 'var(--secondary)',
                              border: '1px solid rgba(236, 72, 153, 0.25)',
                              whiteSpace: 'nowrap'
                            }}>
                              {vocabData.usageTag}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--secondary)', display: 'block', marginBottom: '0.25rem' }}>
                        뜻 (Meaning)
                      </span>
                      <p style={{ fontSize: '1.05rem', fontWeight: 500, margin: 0, lineHeight: 1.5 }}>
                        {vocabData.meaning}
                      </p>
                    </div>

                    <div style={{ background: 'rgba(99, 102, 241, 0.06)', padding: '1rem', borderRadius: '0.75rem', borderLeft: '3px solid var(--primary)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--primary)' }}>
                          예문 (Example)
                        </span>
                        <button
                          onClick={() => speakText(vocabData.exampleSentence)}
                          style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.8rem', opacity: 0.8 }}
                          title="예문 듣기"
                        >
                          <Volume2 size={15} /> 듣기
                        </button>
                      </div>
                      <p style={{ fontSize: '1rem', fontWeight: 600, margin: '0 0 0.3rem 0', lineHeight: 1.5 }}>
                        &ldquo;{vocabData.exampleSentence}&rdquo;
                      </p>
                      {vocabData.exampleTranslation && (
                        <p style={{ fontSize: '0.9rem', opacity: 0.75, margin: 0, lineHeight: 1.4 }}>
                          {vocabData.exampleTranslation}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: '1rem', fontWeight: '600', lineHeight: 1.4 }}>&quot;{topic}&quot;</p>
                )
              ) : (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', height: '60px' }}>
                  <Sparkles className="animate-spin" /> {style === 'Vocabulary' ? 'Generating word...' : 'Generating topic...'}
                </div>
              )}
            </section>

            {/* Writing Section */}
            <section className="glass-panel panel-content">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <label style={{ fontWeight: 600, color: 'var(--primary)', fontSize: '1.1rem' }}>
                    {style === 'Diary' ? '📓 English Diary' : style === 'Vocabulary' ? '✍️ Sentence Practice' : '✍️ English Writing'}
                  </label>
                  {style === 'Vocabulary' && vocabData ? (
                    <div style={{ marginBottom: '0.75rem' }}>
                      <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '0.5rem' }}>
                        제시된 단어 <strong style={{ color: 'var(--primary)' }}>{vocabData.word}</strong>을(를) 활용하여 아래 한국어 문장을 영어로 작성해 보세요.
                      </p>
                      <div style={{ padding: '1rem 1.25rem', background: 'rgba(236, 72, 153, 0.08)', border: '1px solid rgba(236, 72, 153, 0.25)', borderRadius: '0.75rem', fontWeight: 600, fontSize: '1.05rem', lineHeight: 1.5 }}>
                        🇰🇷 &ldquo;{vocabData.koreanPrompt}&rdquo;
                      </div>
                    </div>
                  ) : style === 'Diary' ? (
                    <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '0.5rem' }}>오늘 있었던 일, 감정, 생각 등을 영어로 자유롭게 작성하시면 AI가 자연스럽게 교정해 드립니다.</p>
                  ) : (
                    <p style={{ fontSize: '0.9rem', opacity: 0.8, marginBottom: '0.5rem' }}>주제에 맞춰 영어로 자유롭게 글을 작성해 보세요.</p>
                  )}
                  {style === 'Conversation' ? (
                    <div className="textarea-field" style={{ display: 'flex', flexDirection: 'column', padding: '1rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {conversationHistory.map((msg, i) => (
                          <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'User' ? 'flex-end' : 'flex-start' }}>
                            <div style={{ 
                              maxWidth: '80%', 
                              padding: '0.8rem 1rem', 
                              borderRadius: '1rem', 
                              background: msg.role === 'User' ? 'var(--primary)' : 'rgba(99, 102, 241, 0.1)',
                              color: msg.role === 'User' ? 'white' : 'var(--foreground)'
                            }}>
                              <strong style={{ fontSize: '0.8rem', opacity: 0.8, display: 'block', marginBottom: '0.2rem', color: msg.role === 'AI' ? 'var(--primary)' : 'inherit' }}>{msg.role === 'AI' ? 'AI' : 'User'}</strong>
                              <span style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</span>
                            </div>
                          </div>
                        ))}
                        {isAITyping && (
                          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                            <div style={{ padding: '0.8rem 1rem', borderRadius: '1rem', background: 'rgba(99, 102, 241, 0.1)' }}>
                              <Sparkles className="animate-spin" size={16} color="var(--primary)" /> <span style={{ opacity: 0.8, fontSize: '0.9rem', color: 'var(--primary)' }}>Typing...</span>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                        <textarea 
                          ref={chatInputRef}
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSendChat();
                            }
                          }}
                          disabled={feedbackData !== null || isAITyping}
                          placeholder="Type your response... (Shift+Enter for new line)"
                          style={{ flex: 1, padding: '0.8rem', borderRadius: '0.5rem', border: '1px solid var(--border)', background: 'transparent', color: 'var(--foreground)', fontSize: 'inherit', fontFamily: 'inherit', resize: 'none', minHeight: '48px', overflow: 'hidden' }}
                        />
                        <button 
                          onClick={handleSendChat}
                          disabled={feedbackData !== null || isAITyping || !chatInput.trim()}
                          style={{ 
                            padding: '0 1.5rem', 
                            borderRadius: '0.5rem', 
                            background: 'var(--primary)', 
                            color: 'white', 
                            fontWeight: 600, 
                            border: 'none', 
                            cursor: (feedbackData !== null || isAITyping || !chatInput.trim()) ? 'default' : 'pointer', 
                            opacity: (feedbackData !== null || isAITyping || !chatInput.trim()) ? 0.5 : 1 
                          }}
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  ) : (
                    <textarea 
                      ref={textareaRef}
                      className="textarea-field" 
                      value={englishText}
                      onChange={(e) => setEnglishText(e.target.value)}
                      placeholder={
                        style === 'Diary'
                          ? "Write your English diary freely..."
                          : style === 'Vocabulary' && vocabData
                          ? `Write your English sentence using "${vocabData.word}"...`
                          : "Write your English text here..."
                      }
                      disabled={feedbackData !== null}
                      style={{ minHeight: style === 'Vocabulary' ? '100px' : style === 'Diary' ? '200px' : '150px', overflow: 'hidden', resize: 'none' }}
                    />
                  )}
                </div>

                {/* AI Feedback Display */}
                <div ref={feedbackRef}>
                  {(feedbackData !== null || isSubmitting) && (
                    <div style={{ marginTop: '1rem', padding: '1.5rem', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '1rem', borderLeft: '4px solid var(--primary)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
                        <p style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.2rem', margin: 0 }}>
                          {isSubmitting && (!feedbackData || (!feedbackData.exampleText && !feedbackData.feedback)) ? (
                            <><Sparkles className="animate-spin" color="var(--primary)" /> AI가 분석 및 피드백 작성 중입니다...</>
                          ) : (
                            <><CheckCircle2 size={24} color="var(--primary)" /> AI 피드백 및 모범 답안</>
                          )}
                        </p>
                        {feedbackData && feedbackData.score !== undefined && (
                          <div style={{ background: 'var(--primary)', color: 'white', padding: '0.5rem 1rem', borderRadius: '2rem', fontWeight: 'bold', fontSize: '1.1rem' }}>
                            💯 점수: {feedbackData.score} / 100
                          </div>
                        )}
                      </div>
                      
                      {feedbackData && feedbackData.feedback && (
                        <div style={{ marginBottom: '1.5rem' }}>
                          <h4 style={{ color: 'var(--secondary)', marginBottom: '0.5rem' }}>💡 상세 피드백 및 개선 팁</h4>
                          <div style={{ fontSize: '1rem', opacity: 0.9, lineHeight: 1.6 }} className="markdown-body">
                            <ReactMarkdown remarkPlugins={[remarkGfm, remarkStripHairSpace]}>
                              {normalizeKoreanMarkdown(feedbackData.feedback, isSubmitting)}
                            </ReactMarkdown>
                          </div>
                        </div>
                      )}

                      {feedbackData && feedbackData.exampleText && (
                        <div>
                          <h4 style={{ color: 'var(--primary-hover)', marginBottom: '0.5rem' }}>
                            {style === 'Diary' ? '✨ 원어민 스타일 교정본 (Polished Diary)' : '✨ 원어민 모범 예시 (High-Quality Example)'}
                          </h4>
                          <div style={{ fontSize: '1.1rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }} className="markdown-body">
                            <ReactMarkdown remarkPlugins={[remarkGfm, remarkStripHairSpace]}>
                              {normalizeKoreanMarkdown(feedbackData.exampleText, isSubmitting)}
                            </ReactMarkdown>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

               <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                {feedbackData !== null ? (
                  <button className="btn-primary" onClick={() => fetchTopic()}>
                    {style === 'Diary' ? '새 일기 작성 (New Diary)' : '새로운 작문 시작 (New Practice)'}
                  </button>
                ) : (
                  <button className="btn-primary" onClick={handleSubmit} disabled={isSubmitting || isLoadingTopic || (style !== 'Diary' && !topic)}>
                    {isSubmitting ? (style === 'Diary' ? 'AI 교정 중...' : 'AI 평가 중...') : (style === 'Diary' ? '제출 및 영어 교정 받기' : '제출 및 피드백 받기')}
                  </button>
                )}
              </div>
            </section>
          </div>
        </div>
        </div>

        {/* History Section */}
        <div style={{ 
          width: '33.333%', 
          padding: '0 1rem',
          height: (view === 'history' || isDragging) ? 'auto' : 0,
          overflow: 'hidden'
        }}>
          <div style={{ maxWidth: '900px', margin: '0 auto' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              
              <section className="glass-panel panel-content">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <CalendarIcon size={28} color="var(--primary)" />
                  <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Calendar History</h2>
                </div>
                <div style={{ display: 'flex', gap: '1.5rem', opacity: 0.8, fontSize: '0.9rem', fontWeight: 500 }}>
                  <span>이번 달: {thisMonthPractices}개</span>
                  <span>올해: {thisYearPractices}개</span>
                </div>
              </div>
              
              {/* Calendar Controls */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <button onClick={prevMonth} style={{ background: 'transparent', border: 'none', color: 'var(--foreground)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                  <ChevronLeft size={24} />
                </button>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>
                  {format(currentMonth, 'MMMM yyyy')}
                </h3>
                <button onClick={nextMonth} style={{ background: 'transparent', border: 'none', color: 'var(--foreground)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                  <ChevronRight size={24} />
                </button>
              </div>

              {renderCalendar()}
            </section>

            {/* Selected Date Details */}
            {selectedDate && (
              <section className="glass-panel panel-content">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                  <h3 style={{ fontSize: '1.3rem', color: 'var(--primary)', margin: 0 }}>
                    {format(selectedDate, 'MMMM d, yyyy')} 작문 기록 ({selectedDatePractices.length}건)
                  </h3>
                  {selectedDatePractices.length > 0 && (
                    <button 
                      onClick={() => setExpandAll(!expandAll)}
                      style={{ background: 'var(--surface)', border: '1px solid var(--border)', padding: '0.4rem 1rem', borderRadius: '2rem', fontSize: '0.85rem', cursor: 'pointer', color: 'var(--foreground)', fontWeight: 500, transition: 'all 0.2s' }}
                    >
                      {expandAll ? '모두 접기' : '모두 펼치기'}
                    </button>
                  )}
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {selectedDatePractices.length === 0 ? (
                    <p style={{ textAlign: 'center', padding: '1rem', opacity: 0.7 }}>해당 날짜의 연습 기록이 없습니다.</p>
                  ) : (
                    selectedDatePractices.map((prac) => (
                      <div key={prac.id} style={{ border: '1px solid var(--border)', borderRadius: '1rem', padding: '1.5rem', position: 'relative' }}>
                        <div className="history-item-header">
                          <h3 style={{ fontWeight: 600, fontSize: '1.2rem', margin: 0 }}>&quot;{prac.topic}&quot;</h3>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <span style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>
                              {format(new Date(prac.date), 'h:mm a')}
                            </span>
                            {prac.score !== null && (
                              <span style={{ background: 'rgba(99, 102, 241, 0.2)', color: 'var(--primary)', padding: '0.25rem 0.75rem', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: 'bold' }}>
                                점수: {prac.score}
                              </span>
                            )}
                            <button 
                              onClick={() => handleDelete(prac.id)}
                              style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', opacity: 0.8 }}
                              title="Delete practice"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </div>
                        <details style={{ cursor: 'pointer' }} open={expandAll}>
                          <summary style={{ fontWeight: 500, marginBottom: '1rem', color: 'var(--secondary)' }}>작문 내용 및 피드백 보기</summary>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem', background: 'rgba(255, 255, 255, 0.03)', padding: '1.5rem', borderRadius: '1rem' }}>
                            
                            {prac.koreanText && (
                              <div>
                                <h4 style={{ color: 'var(--accent)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>한국어 원문 (과거 기록)</h4>
                                <p style={{ whiteSpace: 'pre-wrap', opacity: 0.9 }}>{prac.koreanText}</p>
                              </div>
                            )}
                            
                            <div>
                              <h4 style={{ color: 'var(--primary)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>나의 영어 번역/작문</h4>
                              <p style={{ whiteSpace: 'pre-wrap', opacity: 0.9 }}>{prac.englishText}</p>
                            </div>

                            {prac.correctedText && (
                              <div>
                                <h4 style={{ color: 'var(--primary-hover)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>AI 교정본 (과거 기록)</h4>
                                <p style={{ whiteSpace: 'pre-wrap', color: 'var(--primary-hover)' }}>{prac.correctedText}</p>
                              </div>
                            )}

                            {prac.feedback && (
                              <div style={{ marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                                <h4 style={{ color: 'var(--secondary)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>피드백</h4>
                                <div style={{ fontSize: '0.95rem', opacity: 0.8, lineHeight: 1.6 }} className="markdown-body">
                                  <ReactMarkdown remarkPlugins={[remarkGfm, remarkStripHairSpace]}>
                                    {normalizeKoreanMarkdown(prac.feedback)}
                                  </ReactMarkdown>
                                </div>
                              </div>
                            )}

                            {prac.exampleText && (
                              <div style={{ marginTop: '0.5rem' }}>
                                <h4 style={{ color: 'var(--primary-hover)', marginBottom: '0.5rem', fontSize: '0.9rem' }}>모범 답안 예시</h4>
                                <div style={{ whiteSpace: 'pre-wrap', color: 'var(--primary-hover)', lineHeight: 1.6 }} className="markdown-body">
                                  <ReactMarkdown remarkPlugins={[remarkGfm, remarkStripHairSpace]}>
                                    {normalizeKoreanMarkdown(prac.exampleText)}
                                  </ReactMarkdown>
                                </div>
                              </div>
                            )}

                          </div>
                        </details>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
        </div>

        {/* Analytics Section */}
        <div style={{ 
          width: '33.333%', 
          padding: '0 1rem',
          height: (view === 'analytics' || isDragging) ? 'auto' : 0,
          overflow: 'hidden'
        }}>
          <div style={{ maxWidth: '900px', margin: '0 auto' }}>
            <section className="glass-panel panel-content" style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
              
              {/* Activity Chart */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
                  <PenTool size={28} color="var(--secondary)" />
                  <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Daily Activity</h2>
                </div>

                {activityData.length === 0 ? (
                  <p style={{ textAlign: 'center', padding: '3rem', opacity: 0.7 }}>
                    아직 작문 연습 기록이 없습니다.
                  </p>
                ) : (
                  <div style={{ width: '100%', height: '350px', marginTop: '1rem' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activityData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
                        <XAxis dataKey="name" stroke="var(--foreground)" opacity={0.7} />
                        <YAxis stroke="var(--foreground)" opacity={0.7} allowDecimals={false} />
                        <Tooltip 
                          contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '0.5rem' }}
                          itemStyle={{ color: 'var(--secondary)', fontWeight: 'bold' }}
                          labelStyle={{ color: 'var(--foreground)' }}
                          formatter={(value) => [`${value || 0} 건`, '작문 횟수']}
                        />
                        <Bar dataKey="count" fill="var(--secondary)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.9rem', opacity: 0.7 }}>
                  일별 작문 연습 횟수 추이입니다.
                </p>
              </div>

              {/* Score Chart */}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
                  <BarChart3 size={28} color="var(--primary)" />
                  <h2 style={{ fontSize: '1.5rem', margin: 0 }}>Score Analytics</h2>
                </div>

                {chartData.length === 0 ? (
                  <p style={{ textAlign: 'center', padding: '3rem', opacity: 0.7 }}>
                    아직 평가된 점수 데이터가 없습니다. 먼저 작문 연습을 완료해 주세요!
                  </p>
                ) : (
                  <div style={{ width: '100%', height: '350px', marginTop: '1rem' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                        <XAxis 
                          dataKey="name" 
                          stroke="var(--foreground)" 
                          opacity={0.7} 
                          tickFormatter={(val) => typeof val === 'string' ? val.split(' ')[0] : val}
                        />
                        <YAxis stroke="var(--foreground)" opacity={0.7} domain={[0, 100]} />
                        <Tooltip 
                          contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '0.5rem' }}
                          itemStyle={{ color: 'var(--primary-hover)', fontWeight: 'bold' }}
                          labelStyle={{ color: 'var(--foreground)' }}
                          labelFormatter={(label) => typeof label === 'string' ? label.split('#')[0] : label}
                        />
                        <Line type="monotone" dataKey="score" stroke="var(--primary)" strokeWidth={3} activeDot={{ r: 8 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.9rem', opacity: 0.7 }}>
                  과거부터 현재까지의 작문 점수(100점 만점) 변화 추이입니다.
                </p>
              </div>

            </section>
          </div>
        </div>

        </div>
      </div>

      {/* Etymology Popup Modal */}
      {showEtymologyModal && vocabData && (
        <div
          onClick={() => setShowEtymologyModal(false)}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              color: 'var(--foreground)',
              border: '1px solid var(--border)',
              borderRadius: '1.25rem',
              maxWidth: '480px',
              width: '100%',
              padding: '1.5rem',
              boxShadow: 'var(--shadow-lg)',
              position: 'relative',
              maxHeight: '80vh',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '1px', display: 'block', marginBottom: '0.2rem' }}>
                  어원 (Etymology)
                </span>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--primary)', margin: 0, wordSpacing: '0.2em' }}>
                  {vocabData.word}
                </h3>
              </div>
              <button
                onClick={() => setShowEtymologyModal(false)}
                aria-label="닫기"
                title="닫기"
                style={{
                  background: 'rgba(128, 128, 128, 0.12)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--foreground)',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: '1rem', lineHeight: 1.7, margin: 0, whiteSpace: 'pre-wrap' }}>
              {vocabData.etymology || '이 단어의 어원 정보가 제공되지 않았습니다.'}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
