import type { ReactNode } from "react";
import {
  contactHref,
  getInitials,
  sanitizePublicUrl,
  type ResumePageContent,
  type SectionKey,
  type ThemeConfig,
  type ThemeKey,
} from "@/lib/resume-pages/types";
import { getThemeStyle } from "@/lib/resume-pages/themes";

interface ResumePageViewProps {
  content: ResumePageContent;
  themeKey: ThemeKey;
  themeConfig: ThemeConfig;
  mode?: "preview" | "public";
}

function lines(value: string): string[] {
  return value
    .split(/\n+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function Actions({
  content,
  className = "",
}: {
  content: ResumePageContent;
  className?: string;
}) {
  const primaryUrl = sanitizePublicUrl(content.actions.primaryUrl);
  const secondaryUrl = sanitizePublicUrl(content.actions.secondaryUrl);
  return (
    <div className={`rp-actions ${className}`}>
      {content.actions.primaryLabel && primaryUrl ? (
        <a className="rp-action rp-action-primary" href={primaryUrl}>
          {content.actions.primaryLabel}
          <span aria-hidden="true">↗</span>
        </a>
      ) : null}
      {content.actions.secondaryLabel && secondaryUrl ? (
        <a className="rp-action rp-action-secondary" href={secondaryUrl}>
          {content.actions.secondaryLabel}
        </a>
      ) : null}
    </div>
  );
}

function hasSection(content: ResumePageContent, key: SectionKey) {
  switch (key) {
    case "highlights":
      return content.highlights.length > 0;
    case "strengths":
      return content.strengths.length > 0;
    case "projects":
      return content.projects.length > 0;
    case "experiences":
      return content.experiences.length > 0;
    case "skills":
      return content.skills.length > 0;
    case "education":
      return content.education.length > 0;
    case "contact":
      return content.contacts.some((contact) => contact.isPublic);
  }
}

function SectionTitle({
  children,
  note,
}: {
  children: ReactNode;
  note?: string;
}) {
  return (
    <div className="rp-section-title">
      <h2>{children}</h2>
      {note ? <p>{note}</p> : null}
    </div>
  );
}

function CleanHighlights({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-clean-highlights">
      {content.highlights.map((item) => (
        <div className="rp-clean-highlight" key={item.id}>
          <strong>{item.value || item.label}</strong>
          <span>{item.value ? item.label : item.detail}</span>
          {item.value && item.detail ? <p>{item.detail}</p> : null}
        </div>
      ))}
    </div>
  );
}

function CleanStrengths({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-clean-strengths">
      {content.strengths.map((item) => (
        <article key={item.id}>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          {item.evidence ? <small>{item.evidence}</small> : null}
        </article>
      ))}
    </div>
  );
}

function CleanProjects({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-clean-projects">
      {content.projects.map((project) => (
        <article className="rp-clean-project" key={project.id}>
          <div className="rp-clean-project-head">
            <h3>{project.name}</h3>
            {project.link ? (
              <a href={sanitizePublicUrl(project.link)}>项目链接 ↗</a>
            ) : null}
          </div>
          {project.role ? <p className="rp-role">{project.role}</p> : null}
          <p>{project.summary}</p>
          {project.highlights.length > 0 ? (
            <ul>
              {project.highlights.map((item, index) => (
                <li key={`${project.id}-h-${index}`}>{item}</li>
              ))}
            </ul>
          ) : null}
          {project.tech.length > 0 ? (
            <div className="rp-tags">
              {project.tech.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}

function CleanExperiences({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-clean-timeline">
      {content.experiences.map((item) => (
        <article key={item.id}>
          <div className="rp-clean-time">
            <span>{item.period}</span>
            {item.location ? <small>{item.location}</small> : null}
          </div>
          <div className="rp-clean-job">
            <p className="rp-role">{item.role}</p>
            <h3>{item.company}</h3>
            {item.summary ? <p>{item.summary}</p> : null}
            {item.achievements.length > 0 ? (
              <ul>
                {item.achievements.map((achievement, index) => (
                  <li key={`${item.id}-a-${index}`}>{achievement}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}

function CleanSkills({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-clean-skills">
      {content.skills.map((group) => (
        <div key={group.id}>
          <h3>{group.category}</h3>
          <p>{group.items.join(" · ")}</p>
        </div>
      ))}
    </div>
  );
}

function CleanEducation({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-clean-education">
      {content.education.map((item) => (
        <div key={item.id}>
          <div>
            <h3>{item.school}</h3>
            <p>{item.degree}</p>
          </div>
          <div>
            <span>{item.period}</span>
            {item.details ? <p>{item.details}</p> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function CleanContact({ content }: { content: ResumePageContent }) {
  const contacts = content.contacts.filter((contact) => contact.isPublic);
  return (
    <div className="rp-clean-contact">
      <div>
        <h2>让我们聊聊下一步。</h2>
        <p>如果你正在寻找{content.basics.headline || "这样的伙伴"}，欢迎直接联系。</p>
      </div>
      <div className="rp-clean-contact-list">
        {contacts.map((contact) => {
          const href = contactHref(contact);
          return href ? (
            <a href={href} key={contact.id}>
              <small>{contact.label}</small>
              <span>{contact.value}</span>
              <i aria-hidden="true">↗</i>
            </a>
          ) : (
            <div key={contact.id}>
              <small>{contact.label}</small>
              <span>{contact.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CleanTheme({ content }: { content: ResumePageContent }) {
  const initials = getInitials(content.basics.fullName);
  const contacts = content.contacts.filter((contact) => contact.isPublic);
  const firstContact = contacts[0];
  const firstHref = firstContact ? contactHref(firstContact) : "";
  const primaryUrl = sanitizePublicUrl(content.actions.primaryUrl) || firstHref;
  const actionsContent: ResumePageContent = {
    ...content,
    actions: {
      ...content.actions,
      primaryLabel:
        content.actions.primaryLabel || (firstContact ? "联系我" : ""),
      primaryUrl: content.actions.primaryUrl || primaryUrl,
    },
  };
  return (
    <div className="rp-root rp-clean">
      <header className="rp-clean-nav">
        <a href="#top" className="rp-clean-brand">
          <span>{initials}</span>
          <strong>{content.basics.fullName || "个人主页"}</strong>
        </a>
        <nav aria-label="页面导航">
          {content.layout.sectionOrder
            .filter(
              (key) =>
                !content.layout.hiddenSections.includes(key) &&
                hasSection(content, key),
            )
            .slice(0, 5)
            .map((key) => (
              <a href={`#rp-${key}`} key={key}>
                {
                  {
                    highlights: "亮点",
                    strengths: "优势",
                    projects: "项目",
                    experiences: "经历",
                    skills: "技能",
                    education: "教育",
                    contact: "联系",
                  }[key]
                }
              </a>
            ))}
        </nav>
      </header>
      <main id="top">
        <section className="rp-clean-hero">
          <div className="rp-clean-hero-copy">
            {content.basics.status ? (
              <p className="rp-status">{content.basics.status}</p>
            ) : null}
            <h1>{content.basics.fullName || "你的名字"}</h1>
            <h2>{content.basics.headline || "用一句话说清你的职业定位"}</h2>
            <p className="rp-clean-sub">{content.basics.subheadline}</p>
            <Actions content={actionsContent} />
          </div>
          <aside className="rp-clean-portrait" aria-label="个人概览">
            <div className="rp-clean-monogram">{initials}</div>
            <div className="rp-clean-portrait-meta">
              <span>当前坐标</span>
              <strong>{content.basics.location || "远程 / 开放机会"}</strong>
            </div>
            <div className="rp-clean-portrait-lines" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </aside>
        </section>
        {content.about ? (
          <section className="rp-clean-about">
            <p className="rp-kicker">关于我</p>
            <div>
              {lines(content.about).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </section>
        ) : null}
        {content.layout.sectionOrder.map((key) => {
          if (
            content.layout.hiddenSections.includes(key) ||
            !hasSection(content, key)
          ) {
            return null;
          }
          if (key === "highlights") {
            return (
              <section className="rp-clean-band" key={key}>
                <CleanHighlights content={content} />
              </section>
            );
          }
          const titles: Record<Exclude<SectionKey, "highlights">, [string, string]> = {
            strengths: ["我如何创造价值", "不是形容词，是能复用在工作里的能力。"],
            projects: ["代表项目", "挑出最能说明你工作方式与判断力的作品。"],
            experiences: ["工作经历", "关注职责范围、关键行动和可验证的结果。"],
            skills: ["能力工具箱", "把方法、工具与技术放在具体语境里理解。"],
            education: ["教育背景", "专业训练与持续学习。"],
            contact: ["开始对话", "开放合适的岗位、合作或交流机会。"],
          };
          const [title, note] = titles[key];
          return (
            <section className="rp-clean-section" id={`rp-${key}`} key={key}>
              {key !== "contact" ? (
                <SectionTitle note={note}>{title}</SectionTitle>
              ) : null}
              {key === "strengths" ? <CleanStrengths content={content} /> : null}
              {key === "projects" ? <CleanProjects content={content} /> : null}
              {key === "experiences" ? (
                <CleanExperiences content={content} />
              ) : null}
              {key === "skills" ? <CleanSkills content={content} /> : null}
              {key === "education" ? <CleanEducation content={content} /> : null}
              {key === "contact" ? (
                <div id="contact">
                  <CleanContact content={content} />
                </div>
              ) : null}
            </section>
          );
        })}
      </main>
      <footer className="rp-clean-footer">
        <span>{content.basics.fullName}</span>
        <span>{content.basics.headline}</span>
      </footer>
    </div>
  );
}

function ProductHighlights({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-product-metrics">
      {content.highlights.map((item) => (
        <article key={item.id}>
          <strong>{item.value || item.label}</strong>
          <span>{item.value ? item.label : ""}</span>
          <p>{item.detail}</p>
        </article>
      ))}
    </div>
  );
}

function ProductStrengths({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-product-strengths">
      {content.strengths.map((item, index) => (
        <article key={item.id}>
          <span className="rp-product-index">{String(index + 1).padStart(2, "0")}</span>
          <div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </div>
          {item.evidence ? <aside>{item.evidence}</aside> : null}
        </article>
      ))}
    </div>
  );
}

function ProductProjects({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-product-projects">
      {content.projects.map((project) => (
        <article key={project.id}>
          <div className="rp-product-project-top">
            <div>
              <p className="rp-role">{project.role}</p>
              <h3>{project.name}</h3>
            </div>
            {project.link ? (
              <a href={sanitizePublicUrl(project.link)} aria-label={`打开 ${project.name}`}>
                ↗
              </a>
            ) : null}
          </div>
          <p className="rp-product-project-summary">{project.summary}</p>
          {project.highlights.length > 0 ? (
            <ul>
              {project.highlights.map((item, index) => (
                <li key={`${project.id}-${index}`}>{item}</li>
              ))}
            </ul>
          ) : null}
          <div className="rp-tags">
            {project.tech.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function ProductExperiences({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-product-experiences">
      {content.experiences.map((item) => (
        <article key={item.id}>
          <div className="rp-product-exp-head">
            <div>
              <p className="rp-role">{item.role}</p>
              <h3>{item.company}</h3>
            </div>
            <span>{item.period}</span>
          </div>
          <p>{item.summary}</p>
          <ul>
            {item.achievements.map((achievement, index) => (
              <li key={`${item.id}-${index}`}>{achievement}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

function ProductSkills({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-product-skills">
      {content.skills.map((group) => (
        <article key={group.id}>
          <h3>{group.category}</h3>
          <div>
            {group.items.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function ProductTheme({ content }: { content: ResumePageContent }) {
  const initials = getInitials(content.basics.fullName);
  const contacts = content.contacts.filter((contact) => contact.isPublic);
  const firstContact = contacts[0];
  const firstHref = firstContact ? contactHref(firstContact) : "";
  const actionsContent: ResumePageContent = {
    ...content,
    actions: {
      ...content.actions,
      primaryLabel:
        content.actions.primaryLabel || (firstContact ? "联系我" : ""),
      primaryUrl:
        sanitizePublicUrl(content.actions.primaryUrl) || firstHref,
    },
  };
  return (
    <div className="rp-root rp-product">
      <header className="rp-product-nav">
        <a href="#top" className="rp-product-logo">
          <span>{initials}</span>
          {content.basics.fullName || "个人主页"}
        </a>
        <nav aria-label="页面导航">
          {content.layout.sectionOrder
            .filter(
              (key) =>
                !content.layout.hiddenSections.includes(key) &&
                hasSection(content, key),
            )
            .slice(0, 4)
            .map((key) => (
              <a href={`#rp-${key}`} key={key}>
                {
                  {
                    highlights: "成果",
                    strengths: "优势",
                    projects: "案例",
                    experiences: "经历",
                    skills: "技能",
                    education: "教育",
                    contact: "联系",
                  }[key]
                }
              </a>
            ))}
        </nav>
        {actionsContent.actions.primaryLabel && actionsContent.actions.primaryUrl ? (
          <a className="rp-product-nav-cta" href={actionsContent.actions.primaryUrl}>
            {actionsContent.actions.primaryLabel}
          </a>
        ) : null}
      </header>
      <main id="top">
        <section className="rp-product-hero">
          <div className="rp-product-hero-copy">
            {content.basics.status ? (
              <p className="rp-product-signal">
                <i aria-hidden="true" />
                {content.basics.status}
              </p>
            ) : null}
            <h1>
              {content.basics.headline ||
                `${content.basics.fullName || "我"}，把复杂问题变成清晰结果。`}
            </h1>
            <p>{content.basics.subheadline}</p>
            <Actions content={actionsContent} />
          </div>
          <aside className="rp-product-card">
            <div className="rp-product-card-head">
              <span>{initials}</span>
              <div>
                <strong>{content.basics.fullName || "你的名字"}</strong>
                <small>{content.basics.location || "远程 / 开放机会"}</small>
              </div>
            </div>
            <div className="rp-product-card-lines" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            {content.highlights[0] ? (
              <div className="rp-product-card-proof">
                <strong>{content.highlights[0].value || content.highlights[0].label}</strong>
                <span>{content.highlights[0].detail}</span>
              </div>
            ) : null}
          </aside>
        </section>
        {content.about ? (
          <section className="rp-product-about">
            <p className="rp-kicker">我的工作主张</p>
            <div>
              {lines(content.about).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </section>
        ) : null}
        {content.layout.sectionOrder.map((key) => {
          if (
            content.layout.hiddenSections.includes(key) ||
            !hasSection(content, key)
          ) {
            return null;
          }
          if (key === "highlights") {
            return (
              <section className="rp-product-band" key={key}>
                <ProductHighlights content={content} />
              </section>
            );
          }
          const headings: Record<Exclude<SectionKey, "highlights">, [string, string]> = {
            strengths: ["我带来的改变", "把能力放进真实业务语境里看。"],
            projects: ["代表案例", "每个项目都围绕一个明确问题展开。"],
            experiences: ["职业轨迹", "从职责、行动到结果。"],
            skills: ["能力与工具", "能直接带进团队的工作方法。"],
            education: ["专业基础", "教育经历与持续训练。"],
            contact: ["有一个值得一起做的事？", "直接联系，通常会在一个工作日内回复。"],
          };
          const [title, note] = headings[key];
          return (
            <section className="rp-product-section" id={`rp-${key}`} key={key}>
              <SectionTitle note={note}>{title}</SectionTitle>
              {key === "strengths" ? <ProductStrengths content={content} /> : null}
              {key === "projects" ? <ProductProjects content={content} /> : null}
              {key === "experiences" ? (
                <ProductExperiences content={content} />
              ) : null}
              {key === "skills" ? <ProductSkills content={content} /> : null}
              {key === "education" ? <CleanEducation content={content} /> : null}
              {key === "contact" ? <CleanContact content={content} /> : null}
            </section>
          );
        })}
      </main>
      <footer className="rp-product-footer">
        <strong>{content.basics.fullName}</strong>
        <span>{content.basics.headline}</span>
      </footer>
    </div>
  );
}

function CreativeStrengths({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-creative-strengths">
      {content.strengths.map((item) => (
        <article key={item.id}>
          <h3>{item.title}</h3>
          <div>
            <p>{item.description}</p>
            {item.evidence ? <small>{item.evidence}</small> : null}
          </div>
        </article>
      ))}
    </div>
  );
}

function CreativeProjects({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-creative-projects">
      {content.projects.map((project) => (
        <article key={project.id}>
          <div className="rp-creative-project-shape" aria-hidden="true">
            <span>{project.name.slice(0, 1)}</span>
          </div>
          <div className="rp-creative-project-copy">
            <p className="rp-role">{project.role}</p>
            <h3>{project.name}</h3>
            <p>{project.summary}</p>
            {project.highlights.length > 0 ? (
              <ul>
                {project.highlights.map((item, index) => (
                  <li key={`${project.id}-${index}`}>{item}</li>
                ))}
              </ul>
            ) : null}
            <div className="rp-tags">
              {project.tech.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
            {project.link ? (
              <a className="rp-creative-link" href={sanitizePublicUrl(project.link)}>
                查看项目 ↗
              </a>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}

function CreativeTheme({ content }: { content: ResumePageContent }) {
  const initials = getInitials(content.basics.fullName);
  const contacts = content.contacts.filter((contact) => contact.isPublic);
  const firstContact = contacts[0];
  const actionsContent: ResumePageContent = {
    ...content,
    actions: {
      ...content.actions,
      primaryLabel:
        content.actions.primaryLabel || (firstContact ? "联系我" : ""),
      primaryUrl:
        sanitizePublicUrl(content.actions.primaryUrl) ||
        (firstContact ? contactHref(firstContact) : ""),
    },
  };
  return (
    <div className="rp-root rp-creative">
      <header className="rp-creative-nav">
        <a href="#top">
          <span>{initials}</span>
          {content.basics.fullName || "个人主页"}
        </a>
        <p>{content.basics.status}</p>
      </header>
      <main id="top">
        <section className="rp-creative-hero">
          <div className="rp-creative-name">
            <span>{content.basics.fullName || "你的名字"}</span>
            <small>{content.basics.location}</small>
          </div>
          <h1>{content.basics.headline || "把独特的经历，变成清晰的个人主张。"}</h1>
          <div className="rp-creative-hero-bottom">
            <p>{content.basics.subheadline}</p>
            <Actions content={actionsContent} />
          </div>
          <div className="rp-creative-orbit" aria-hidden="true">
            <span>{initials}</span>
            <i />
            <i />
          </div>
        </section>
        {content.about ? (
          <section className="rp-creative-about">
            <p className="rp-kicker">一点背景</p>
            <div>
              {lines(content.about).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </section>
        ) : null}
        {content.layout.sectionOrder.map((key) => {
          if (
            content.layout.hiddenSections.includes(key) ||
            !hasSection(content, key)
          ) {
            return null;
          }
          if (key === "highlights") {
            return (
              <section className="rp-creative-highlights" key={key}>
                {content.highlights.map((item) => (
                  <article key={item.id}>
                    <strong>{item.value || item.label}</strong>
                    <span>{item.value ? item.label : item.detail}</span>
                    {item.value && item.detail ? <p>{item.detail}</p> : null}
                  </article>
                ))}
              </section>
            );
          }
          const headings: Record<Exclude<SectionKey, "highlights">, string> = {
            strengths: "我擅长把什么做好",
            projects: "选一些作品说清楚",
            experiences: "一路做过的事",
            skills: "常用工具与方法",
            education: "学习与训练",
            contact: "一起做点有意思的事",
          };
          return (
            <section className="rp-creative-section" id={`rp-${key}`} key={key}>
              <SectionTitle>{headings[key]}</SectionTitle>
              {key === "strengths" ? <CreativeStrengths content={content} /> : null}
              {key === "projects" ? <CreativeProjects content={content} /> : null}
              {key === "experiences" ? (
                <CleanExperiences content={content} />
              ) : null}
              {key === "skills" ? <CleanSkills content={content} /> : null}
              {key === "education" ? <CleanEducation content={content} /> : null}
              {key === "contact" ? <CleanContact content={content} /> : null}
            </section>
          );
        })}
      </main>
      <footer className="rp-creative-footer">
        <strong>{content.basics.fullName}</strong>
        <span>{content.basics.status || content.basics.headline}</span>
      </footer>
    </div>
  );
}

function TechHighlights({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-tech-highlights">
      {content.highlights.map((item) => (
        <article key={item.id}>
          <div className="rp-tech-bar" aria-hidden="true">
            <i />
          </div>
          <strong>{item.value || item.label}</strong>
          <span>{item.value ? item.label : ""}</span>
          <p>{item.detail}</p>
        </article>
      ))}
    </div>
  );
}

function TechStrengths({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-tech-strengths">
      {content.strengths.map((item) => (
        <article key={item.id}>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          {item.evidence ? <code>{item.evidence}</code> : null}
        </article>
      ))}
    </div>
  );
}

function TechProjects({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-tech-projects">
      {content.projects.map((project) => (
        <article key={project.id}>
          <div className="rp-tech-project-head">
            <span>{project.role || "PROJECT"}</span>
            {project.link ? (
              <a href={sanitizePublicUrl(project.link)}>OPEN ↗</a>
            ) : null}
          </div>
          <h3>{project.name}</h3>
          <p>{project.summary}</p>
          {project.highlights.length > 0 ? (
            <ul>
              {project.highlights.map((item, index) => (
                <li key={`${project.id}-${index}`}>{item}</li>
              ))}
            </ul>
          ) : null}
          <div className="rp-tags">
            {project.tech.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function TechSkills({ content }: { content: ResumePageContent }) {
  return (
    <div className="rp-tech-skills">
      {content.skills.map((group) => (
        <article key={group.id}>
          <h3>{group.category}</h3>
          <div>
            {group.items.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function TechTheme({ content }: { content: ResumePageContent }) {
  const initials = getInitials(content.basics.fullName);
  const contacts = content.contacts.filter((contact) => contact.isPublic);
  const firstContact = contacts[0];
  const actionsContent: ResumePageContent = {
    ...content,
    actions: {
      ...content.actions,
      primaryLabel:
        content.actions.primaryLabel || (firstContact ? "联系我" : ""),
      primaryUrl:
        sanitizePublicUrl(content.actions.primaryUrl) ||
        (firstContact ? contactHref(firstContact) : ""),
    },
  };
  return (
    <div className="rp-root rp-tech">
      <header className="rp-tech-nav">
        <a href="#top" className="rp-tech-brand">
          <span>{initials}</span>
          <strong>{content.basics.fullName || "个人主页"}</strong>
        </a>
        <nav aria-label="页面导航">
          {content.layout.sectionOrder
            .filter(
              (key) =>
                !content.layout.hiddenSections.includes(key) &&
                hasSection(content, key),
            )
            .slice(0, 5)
            .map((key) => (
              <a href={`#rp-${key}`} key={key}>
                {
                  {
                    highlights: "指标",
                    strengths: "能力",
                    projects: "案例",
                    experiences: "履历",
                    skills: "技术栈",
                    education: "教育",
                    contact: "连接",
                  }[key]
                }
              </a>
            ))}
        </nav>
      </header>
      <main id="top">
        <section className="rp-tech-hero">
          <div className="rp-tech-hero-copy">
            {content.basics.status ? (
              <p className="rp-tech-status">{content.basics.status}</p>
            ) : null}
            <h1>{content.basics.fullName || "你的名字"}</h1>
            <h2>{content.basics.headline || "用系统化方法解决复杂问题。"}</h2>
            <p>{content.basics.subheadline}</p>
            <Actions content={actionsContent} />
          </div>
          <aside className="rp-tech-panel">
            <div className="rp-tech-panel-head">
              <span>PROFILE SIGNAL</span>
              <i aria-hidden="true" />
            </div>
            <div className="rp-tech-panel-grid">
              <div>
                <small>BASE</small>
                <strong>{content.basics.location || "Remote"}</strong>
              </div>
              <div>
                <small>FOCUS</small>
                <strong>{content.basics.headline || "Open"}</strong>
              </div>
            </div>
            <div className="rp-tech-panel-bars" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
          </aside>
        </section>
        {content.about ? (
          <section className="rp-tech-about">
            <p className="rp-kicker">SUMMARY</p>
            <div>
              {lines(content.about).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </section>
        ) : null}
        {content.layout.sectionOrder.map((key) => {
          if (
            content.layout.hiddenSections.includes(key) ||
            !hasSection(content, key)
          ) {
            return null;
          }
          if (key === "highlights") {
            return (
              <section className="rp-tech-band" key={key}>
                <TechHighlights content={content} />
              </section>
            );
          }
          const headings: Record<Exclude<SectionKey, "highlights">, [string, string]> = {
            strengths: ["核心能力", "可迁移到复杂业务中的判断与方法。"],
            projects: ["项目档案", "从问题定义、方案设计到交付结果。"],
            experiences: ["工作履历", "职责边界与关键交付。"],
            skills: ["技术栈", "工具、平台和方法。"],
            education: ["教育背景", "专业训练。"],
            contact: ["建立连接", "讨论岗位、项目或技术合作。"],
          };
          const [title, note] = headings[key];
          return (
            <section className="rp-tech-section" id={`rp-${key}`} key={key}>
              <SectionTitle note={note}>{title}</SectionTitle>
              {key === "strengths" ? <TechStrengths content={content} /> : null}
              {key === "projects" ? <TechProjects content={content} /> : null}
              {key === "experiences" ? (
                <CleanExperiences content={content} />
              ) : null}
              {key === "skills" ? <TechSkills content={content} /> : null}
              {key === "education" ? <CleanEducation content={content} /> : null}
              {key === "contact" ? <CleanContact content={content} /> : null}
            </section>
          );
        })}
      </main>
      <footer className="rp-tech-footer">
        <span>{content.basics.fullName}</span>
        <span>{content.basics.location || content.basics.headline}</span>
      </footer>
    </div>
  );
}

export default function ResumePageView({
  content,
  themeKey,
  themeConfig,
  mode = "public",
}: ResumePageViewProps) {
  const style = getThemeStyle(themeConfig);
  const theme =
    themeKey === "product-home" ? (
      <ProductTheme content={content} />
    ) : themeKey === "creative-portfolio" ? (
      <CreativeTheme content={content} />
    ) : themeKey === "enterprise-tech" ? (
      <TechTheme content={content} />
    ) : (
      <CleanTheme content={content} />
    );
  return (
    <div
      className={`rp-host rp-host-${mode} ${
        themeConfig.density === "compact" ? "is-compact" : ""
      }`}
      style={style}
    >
      {theme}
    </div>
  );
}
