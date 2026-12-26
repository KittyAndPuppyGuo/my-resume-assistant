"use client";

import { useState } from "react";
import type { AnalysisResult } from "@/lib/types";
import MatchRadar from "@/components/MatchRadar";

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 继续尝试降级方案
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const success = document.execCommand("copy");
    document.body.removeChild(textarea);
    return success;
  } catch {
    return false;
  }
}

function CopyButton({
  text,
  label = "复制内容",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const success = await copyToClipboard(text);
    if (success) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  }

  return (
    <button type="button" className="copy-btn" onClick={handleCopy}>
      {copied ? "已复制" : label}
    </button>
  );
}

function MatchPanel({ result }: { result: AnalysisResult }) {
  return (
    <section className="result-panel" aria-labelledby="match-heading">
      <h2 className="panel-heading" id="match-heading">
        岗位匹配度分析
      </h2>
      <div className="match-grid">
        <div
          className="score-stamp"
          aria-label={`匹配度 ${result.matchScore} 分`}
        >
          <div>
            <div className="score-number">{result.matchScore}</div>
            <div className="score-label">匹配度</div>
          </div>
        </div>
        <p className="match-summary">{result.matchSummary}</p>
      </div>

      <div className="compare-grid">
        <div className="compare-block strengths">
          <h3>你的优势</h3>
          <ul>
            {result.strengths.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="compare-block">
          <h3>待补差距</h3>
          <ul>
            {result.gaps.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {result.matchDimensions && result.matchDimensions.length >= 3 ? (
        <div className="match-radar">
          <h3>能力匹配雷达图</h3>
          <MatchRadar dimensions={result.matchDimensions} />
        </div>
      ) : null}
    </section>
  );
}

function SuggestionsPanel({ items }: { items: string[] }) {
  const text = items.join("\n");

  return (
    <section className="result-panel" aria-labelledby="suggestion-heading">
      <h2 className="panel-heading" id="suggestion-heading">
        简历优化建议
        <CopyButton text={text} />
      </h2>
      <ul className="suggestion-list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function CoverLetterPanel({ coverLetter }: { coverLetter: string }) {
  return (
    <section className="result-panel" aria-labelledby="letter-heading">
      <h2 className="panel-heading" id="letter-heading">
        求职信
        <CopyButton text={coverLetter} />
      </h2>
      <p className="cover-letter">{coverLetter}</p>
    </section>
  );
}

function InterviewPanel({ result }: { result: AnalysisResult }) {
  const text = result.interviewQuestions
    .map((item) => `${item.question}\n${item.referenceAnswer}`)
    .join("\n\n");

  return (
    <section className="result-panel" aria-labelledby="interview-heading">
      <h2 className="panel-heading" id="interview-heading">
        面试问题与参考回答
        <CopyButton text={text} />
      </h2>
      {result.interviewQuestions.map((item, index) => (
        <details className="qa-item" key={`${item.question}-${index}`}>
          <summary>
            {index + 1}. {item.question}
          </summary>
          <p className="qa-answer">{item.referenceAnswer || "暂无参考回答。"}</p>
        </details>
      ))}
    </section>
  );
}

export default function AnalysisResultView({
  result,
}: {
  result: AnalysisResult;
}) {
  return (
    <div className="result-stack">
      <MatchPanel result={result} />
      <SuggestionsPanel items={result.optimizationSuggestions} />
      <CoverLetterPanel coverLetter={result.coverLetter} />
      <InterviewPanel result={result} />
    </div>
  );
}
