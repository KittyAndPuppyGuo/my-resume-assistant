import type { Metadata } from "next";
import InteractionFeedback from "@/components/InteractionFeedback";
import "./globals.css";
import "./resume-pages.css";
import "./resume-studio.css";

export const metadata: Metadata = {
  title: "AI 求职助手",
  description: "上传简历，粘贴岗位描述，快速获得匹配度分析、优化建议、求职信与面试准备。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <InteractionFeedback />
      </body>
    </html>
  );
}
