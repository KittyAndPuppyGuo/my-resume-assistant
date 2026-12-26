import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ResumePageView from "@/components/resume-pages/ResumePageView";
import { getPublishedResumePage } from "@/lib/resume-pages/repository";

export const dynamic = "force-dynamic";

const getPage = cache(async (username: string, slug: string) =>
  getPublishedResumePage(username.toLowerCase(), slug.toLowerCase()),
);

interface PublicPageProps {
  params: Promise<{ username: string; slug: string }>;
}

export async function generateMetadata({
  params,
}: PublicPageProps): Promise<Metadata> {
  const { username, slug } = await params;
  const page = await getPage(username, slug);
  if (!page) {
    return {
      title: "主页不存在",
      robots: { index: false, follow: false },
    };
  }
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    process.env.URL?.replace(/\/+$/, "") ||
    "http://localhost:3000";
  const title =
    page.seo.title ||
    `${page.content.basics.fullName || "个人主页"} · ${
      page.content.basics.headline || "在线求职主页"
    }`;
  const description =
    page.seo.description ||
    page.content.basics.subheadline ||
    page.content.about.slice(0, 160);
  return {
    title,
    description,
    alternates: {
      canonical: `${origin}/p/${page.username}/${page.slug}`,
    },
    robots: {
      index: page.isIndexable,
      follow: page.isIndexable,
    },
    openGraph: {
      type: "profile",
      locale: "zh_CN",
      title,
      description,
      url: `${origin}/p/${page.username}/${page.slug}`,
    },
  };
}

export default async function PublicResumePage({ params }: PublicPageProps) {
  const { username, slug } = await params;
  if (
    !/^[a-z0-9-]{3,30}$/.test(username) ||
    !/^[a-z0-9-]{2,48}$/.test(slug)
  ) {
    notFound();
  }
  const page = await getPage(username, slug);
  if (!page) notFound();
  return (
    <ResumePageView
      content={page.content}
      themeKey={page.themeKey}
      themeConfig={page.themeConfig}
      mode="public"
    />
  );
}
