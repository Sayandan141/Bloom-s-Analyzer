import React, { useState, useEffect } from 'react';
//import { motion } from 'framer-motion';
import { jsPDF } from 'jspdf';
import './BloomLevelAnalyzer.css';

export default function BloomLevelAnalyzer() {
  const [topic, setTopic] = useState('');
  const [questions, setQuestions] = useState(['']);
  const [analysis, setAnalysis] = useState([]);
  const [loading, setLoading] = useState(false);
  const [accuracy, setAccuracy] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    fetch('http://localhost:5000/history')
      .then(res => res.json())
      .then(data => setHistory(data))
      .catch(() => alert("Failed to fetch history from server"));
  }, []);



  // Load history from localStorage on mount
  //useEffect(() => {
  //  const stored = localStorage.getItem('analysisHistory');
  //  if (stored) {
  //    setHistory(JSON.parse(stored));
  //  }
  //}, []);

  // Save history to localStorage whenever it changes
  //useEffect(() => {
  //  localStorage.setItem('analysisHistory', JSON.stringify(history));
  //}, [history]);

  const handleQuestionChange = (idx, val) => {
    const copy = [...questions];
    copy[idx] = val;
    setQuestions(copy);
  };

  const handleAddQuestion = () => {
    setQuestions([...questions, '']);
  };

  const handleDeleteQuestion = (idx) => {
    const copy = [...questions];
    copy.splice(idx, 1);
    setQuestions(copy);
  };

  const handleClearAll = () => {
    setTopic('');
    setQuestions(['']);
    setAnalysis([]);
    setAccuracy(null);
  };


  const handleAnalyze = async () => {
    
    setLoading(true);
    try {
      const res = await fetch('http://localhost:5000/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, questions })
      });
      const data = await res.json();
      setAnalysis(data.results);
      setAccuracy(data.accuracy);

      const timestamp = new Date().toLocaleString();
      const newEntry = {
        topic,
        questions: [...questions],
        analysis: data.results,
        accuracy: data.accuracy,
        timestamp
      };
      setHistory(prev => [newEntry, ...prev]);
    } catch {
      alert("Failed to connect to the backend.");
    } finally {
      setLoading(false);
    }
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    let y = 10;

    doc.setFontSize(16);
    doc.text(`Topic: ${topic || "Untitled"}`, 10, y);
    y += 10;

    if (accuracy) {
      doc.setFontSize(11);
      doc.text(`Analysis Accuracy: ${accuracy}%`, 10, y);
      y += 10;
    }

    analysis.forEach((result, index) => {
      doc.setFontSize(12);
      doc.text(`Q${index + 1}: ${result.question}`, 10, y);
      y += 7;
      doc.text(`Level: ${result.level} (Level ${result.level_number})`, 10, y);
      y += 7;
      result.reasons.forEach((r) => {
        doc.text(`- ${r}`, 12, y);
        y += 6;
      });
      y += 6;

      if (y > 270) {
        doc.addPage();
        y = 10;
      }
    });

    doc.save(`${topic || 'bloom-analysis'}.pdf`);
  };

  const exportHistoryPDF = (entry) => {
    const doc = new jsPDF();
    let y = 10;

    doc.setFontSize(16);
    doc.text(`Topic: ${entry.topic || "Untitled"}`, 10, y);
    y += 10;

    doc.setFontSize(11);
    doc.text(`Analysis Accuracy: ${entry.accuracy}%`, 10, y);
    y += 10;

    entry.analysis.forEach((result, index) => {
      doc.setFontSize(12);
      doc.text(`Q${index + 1}: ${result.question}`, 10, y);
      y += 7;
      doc.text(`Level: ${result.level} (Level ${result.level_number})`, 10, y);
      y += 7;
      result.reasons.forEach((r) => {
        doc.text(`- ${r}`, 12, y);
        y += 6;
      });
      y += 6;

      if (y > 270) {
        doc.addPage();
        y = 10;
      }
    });

    doc.save(`${entry.topic || 'bloom-analysis'}.pdf`);
  };


  return (
    <div className="layout">
      {/* Sidebar - always visible */}
      <div className="sidebar">
        <h2>Previous Analyses</h2>
        {history.length === 0 && <p>No analysis yet.</p>}
        {history.map((entry, idx) => (
          <div
            key={idx}
            className="history-item"
            onClick={() => exportHistoryPDF(entry)}
          >
            <strong>{entry.topic || "Untitled"}</strong>
            <br />
            <small>{entry.timestamp}</small>
          </div>
        ))}
      </div>


      {/* Main content */}
      <div className="main-content">
        <h1 className="title">Bloom's Taxonomy Multi-Question Analyzer</h1>

        <div className="left-right-layout">
          {/* Left - Inputs */}
          <div className="input-panel">
            <div className="card topic-card">
              <textarea
                placeholder="Enter Topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="topic-input"
              />
            </div>

            <div className="card question-list">
              {questions.map((q, idx) => (
                <div className="question-item" key={idx}>
                  <textarea
                    placeholder={`Question ${idx + 1}`}
                    value={q}
                    onChange={e => handleQuestionChange(idx, e.target.value)}
                    className="question-input"
                  />
                  {idx > 0 && (
                    <button onClick={() => handleDeleteQuestion(idx)} className="delete-button">Delete</button>
                  )}
                </div>
              ))}
              <div className="button-row" >
                <button onClick={handleAddQuestion} className="add-button">+ Add Question</button>
                <button onClick={handleClearAll} className="clear-button">
                  Clear All
                </button>
                <button
                  onClick={() => {
                    if (!topic.trim()) {
                      alert("Please enter a topic.");
                    } else if (questions.every(q => !q.trim())) {
                      alert("Please enter at least one question.");
                    } else {
                      handleAnalyze();
                    }
                  }}
                  disabled={loading}
                  className="analyze-button"
                >
                  {loading ? 'Analyzing...' : 'Analyze All'}
                </button>
              </div>
            </div>
          </div>

          {/* Right - Results */}
          <div className="result-panel">
            {accuracy && <p><strong>Predicted with</strong> {accuracy}% confidence.</p>}
            {analysis.length > 0 && (
              <>
                <h3>{topic}</h3>
                {analysis.map((result, i) => (
                  <div className="result-card" key={i}>
                    <h2>
                      Q{i + 1}: <em>{result.question}</em><br />
                      → <span className="highlight">{result.level}</span> (Level {result.level_number})
                    </h2>
                    <ul>
                      {result.reasons.map((r, j) => <li key={j}>{r}</li>)}
                    </ul>
                  </div>
                ))}
                <button onClick={exportPDF} className="export-button">Export as PDF</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );


}
