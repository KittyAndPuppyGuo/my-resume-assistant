"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { AnalysisResult } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import AnalysisResultView from "@/components/AnalysisResultView";

interface HistoryRecord {
  id: string;
  match_score: number;
  created_at: string;
  result: AnalysisResult;
  resumes: {
    title: string;
    extracted_text: string;
  } | null;
  jobs: {
    title: string;
    company: string | null;
    description_text: string;
  } | null;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function HistoryPanel() {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      const supabase = createClient();
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from("analyses")
        .select(
          "id, match_score, created_at, result, resumes(title, extracted_text), jobs(title, company, description_text)",
        )
        .order("created_at", { ascending: false });

      if (!active) return;

      if (error) {
        setError(error.message);
      } else {
        setRecords((data ?? []) as unknown as HistoryRecord[]);
      }

      setLoading(false);
    }

    loadHistory();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <div className="empty-hint">正在加载历史记录…</div>;
  }

  if (error) {
    return <div className="error-banner">历史记录加载失败：{error}</div>;
  }

  if (records.length === 0) {
    return (
      <div className="empty-hint">
        还没有分析记录，先去完成一次分析吧。
      </div>
    );
  }

  return (
    <section className="history-page" aria-labelledby="history-title">
      <div className="history-page-head">
        <h2 id="history-title">历史分析记录</h2>
        <p>展开任意一条记录，可继续查看匹配分析与求职建议。</p>
      </div>
      <div className="history-list">
        {records.map((record) => (
          <details className="history-item" key={record.id}>
            <summary>
              <div className="history-summary">
                <span className="history-job-title">
                  {record.jobs?.title || "目标岗位"}
                </span>
                <span className="history-meta">
                  <strong className="history-score">
                    匹配度 {record.match_score} 分
                  </strong>
                  <span aria-hidden="true"> · </span>
                  {formatDate(record.created_at)}
                </span>
              </div>
            </summary>

            <div className="history-detail">
              <div className="online-page-entry is-compact">
                <div>
                  <span>复用这次分析</span>
                  <strong>生成在线简历页</strong>
                  <p>只带入简历与优势方向，不会公开匹配分数、差距或面试内容。</p>
                </div>
                <Link
                  href={`/studio/resume-pages/new?analysisId=${record.id}`}
                  className="studio-primary-btn"
                >
                  用这次分析生成
                </Link>
              </div>
              <div className="history-source-block">
                <h3>简历识别文字</h3>
                <p className="history-source-text">
                  {record.resumes?.extracted_text || "无"}
                </p>
              </div>

              <div className="history-source-block">
                <h3>岗位描述</h3>
                <p className="history-source-text">
                  {record.jobs?.description_text || "无"}
                </p>
              </div>

              <AnalysisResultView result={record.result} />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
