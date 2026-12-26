"use client";

import {
  CONTACT_KINDS_LABEL,
  SECTION_KEYS,
  SECTION_LABELS,
  type ContactKind,
  type ResumePageContent,
} from "@/lib/resume-pages/types";

export type EditorSectionKey =
  | "basics"
  | "highlights"
  | "strengths"
  | "projects"
  | "experiences"
  | "skills"
  | "education"
  | "contact"
  | "layout"
  | "settings";

function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  type?: "text" | "url" | "email";
}) {
  return (
    <label className="inspector-field">
      <span>{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  hint?: string;
}) {
  return (
    <label className="inspector-field">
      <span>{label}</span>
      <textarea
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

function ItemFrame({
  index,
  title,
  onRemove,
  children,
}: {
  index: number;
  title: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <details className="inspector-item" open={index === 0}>
      <summary>
        <span>{title || `未命名内容 ${index + 1}`}</span>
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            onRemove();
          }}
        >
          移除
        </button>
      </summary>
      <div className="inspector-item-body">{children}</div>
    </details>
  );
}

function AddButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button type="button" className="inspector-add-btn" onClick={onClick}>
      <span aria-hidden="true">+</span>
      {children}
    </button>
  );
}

function lines(value: string) {
  return value.split("\n");
}

function commas(value: string) {
  return value.split(/[,，]/).map((item) => item.trim());
}

export default function EditorInspector({
  section,
  content,
  onChange,
  title,
  slug,
  onTitleChange,
  onSlugChange,
  published,
}: {
  section: EditorSectionKey;
  content: ResumePageContent;
  onChange: (content: ResumePageContent) => void;
  title: string;
  slug: string;
  onTitleChange: (value: string) => void;
  onSlugChange: (value: string) => void;
  published: boolean;
}) {
  if (section === "settings") {
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>页面设置</span>
          <h2>内部名称与公开地址</h2>
        </div>
        <TextField
          label="管理标题"
          value={title}
          onChange={onTitleChange}
          placeholder="例如：高级前端工程师求职主页"
          hint="只在工作台显示，不会出现在公开页。"
        />
        <TextField
          label="公开短地址"
          value={slug}
          onChange={(value) => onSlugChange(value.toLowerCase().replace(/\s+/g, "-"))}
          placeholder="frontend-engineer"
          hint={
            published
              ? "页面已发布。修改短地址会让旧分享链接失效。"
              : "最终地址为 /p/用户名/这个短地址，仅使用小写字母、数字和连字符。"
          }
        />
      </div>
    );
  }

  if (section === "basics") {
    const updateBasics = (patch: Partial<ResumePageContent["basics"]>) =>
      onChange({ ...content, basics: { ...content.basics, ...patch } });
    const updateActions = (patch: Partial<ResumePageContent["actions"]>) =>
      onChange({ ...content, actions: { ...content.actions, ...patch } });
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>个人定位</span>
          <h2>第一眼，让访客知道你是谁</h2>
        </div>
        <div className="inspector-grid-2">
          <TextField
            label="姓名"
            value={content.basics.fullName}
            onChange={(fullName) => updateBasics({ fullName })}
            placeholder="你的名字"
          />
          <TextField
            label="所在城市"
            value={content.basics.location}
            onChange={(location) => updateBasics({ location })}
            placeholder="上海 / 远程"
          />
        </div>
        <TextField
          label="职业定位"
          value={content.basics.headline}
          onChange={(headline) => updateBasics({ headline })}
          placeholder="把复杂业务做成可靠、好用的产品"
          hint="这是整页最重要的一句话，建议具体说明你为谁解决什么问题。"
        />
        <TextAreaField
          label="补充说明"
          value={content.basics.subheadline}
          onChange={(subheadline) => updateBasics({ subheadline })}
          rows={3}
          placeholder="用一两句话补充经验范围、工作方式或代表成果。"
        />
        <TextField
          label="当前状态"
          value={content.basics.status}
          onChange={(status) => updateBasics({ status })}
          placeholder="开放新机会 / 可远程 / 随时交流"
        />
        <div className="inspector-divider" />
        <TextAreaField
          label="关于我"
          value={content.about}
          onChange={(about) => onChange({ ...content, about })}
          rows={7}
          placeholder="每段一句，用空行或换行分开。"
          hint="写你的工作范围、判断方式和职业动机，不需要重复逐条履历。"
        />
        <div className="inspector-divider" />
        <div className="inspector-subhead">
          <strong>行动按钮</strong>
          <span>留空则不显示。链接需以 https://、mailto: 或 tel: 开头。</span>
        </div>
        <div className="inspector-grid-2">
          <TextField
            label="主按钮文字"
            value={content.actions.primaryLabel}
            onChange={(primaryLabel) => updateActions({ primaryLabel })}
            placeholder="联系我"
          />
          <TextField
            label="主按钮链接"
            value={content.actions.primaryUrl}
            onChange={(primaryUrl) => updateActions({ primaryUrl })}
            placeholder="mailto:you@example.com"
          />
          <TextField
            label="次按钮文字"
            value={content.actions.secondaryLabel}
            onChange={(secondaryLabel) => updateActions({ secondaryLabel })}
            placeholder="查看作品集"
          />
          <TextField
            label="次按钮链接"
            value={content.actions.secondaryUrl}
            onChange={(secondaryUrl) => updateActions({ secondaryUrl })}
            placeholder="https://..."
          />
        </div>
      </div>
    );
  }

  if (section === "highlights") {
    const items = content.highlights;
    const update = (
      index: number,
      patch: Partial<ResumePageContent["highlights"][number]>,
    ) => {
      const next = items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      );
      onChange({ ...content, highlights: next });
    };
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>核心亮点</span>
          <h2>用少量事实建立第一印象</h2>
          <p>只写能从简历核验的数字、年限或代表成果；没有明确数据就留空。</p>
        </div>
        {items.map((item, index) => (
          <ItemFrame
            key={item.id}
            index={index}
            title={item.label || item.value}
            onRemove={() =>
              onChange({
                ...content,
                highlights: items.filter((_, itemIndex) => itemIndex !== index),
              })
            }
          >
            <div className="inspector-grid-2">
              <TextField
                label="指标名称"
                value={item.label}
                onChange={(label) => update(index, { label })}
                placeholder="交付效率提升"
              />
              <TextField
                label="指标值"
                value={item.value}
                onChange={(value) => update(index, { value })}
                placeholder="35%"
              />
            </div>
            <TextField
              label="事实说明"
              value={item.detail}
              onChange={(detail) => update(index, { detail })}
              placeholder="通过什么行动带来了这个结果"
            />
          </ItemFrame>
        ))}
        <AddButton
          onClick={() =>
            onChange({
              ...content,
              highlights: [
                ...items,
                {
                  id: newId("highlight"),
                  label: "",
                  value: "",
                  detail: "",
                },
              ],
            })
          }
        >
          添加一项亮点
        </AddButton>
      </div>
    );
  }

  if (section === "strengths") {
    const items = content.strengths;
    const update = (
      index: number,
      patch: Partial<ResumePageContent["strengths"][number]>,
    ) => {
      onChange({
        ...content,
        strengths: items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...patch } : item,
        ),
      });
    };
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>核心优势</span>
          <h2>少写形容词，多给证据</h2>
          <p>每项优势都应能追溯到某段经历、项目或可验证结果。</p>
        </div>
        {items.map((item, index) => (
          <ItemFrame
            key={item.id}
            index={index}
            title={item.title}
            onRemove={() =>
              onChange({
                ...content,
                strengths: items.filter((_, itemIndex) => itemIndex !== index),
              })
            }
          >
            <TextField
              label="优势标题"
              value={item.title}
              onChange={(title) => update(index, { title })}
            />
            <TextAreaField
              label="能解决什么问题"
              value={item.description}
              onChange={(description) => update(index, { description })}
              rows={3}
            />
            <TextField
              label="事实依据"
              value={item.evidence}
              onChange={(evidence) => update(index, { evidence })}
              placeholder="在哪个项目里通过什么行动得到什么结果"
            />
          </ItemFrame>
        ))}
        <AddButton
          onClick={() =>
            onChange({
              ...content,
              strengths: [
                ...items,
                {
                  id: newId("strength"),
                  title: "",
                  description: "",
                  evidence: "",
                },
              ],
            })
          }
        >
          添加一项优势
        </AddButton>
      </div>
    );
  }

  if (section === "projects") {
    const items = content.projects;
    const update = (
      index: number,
      patch: Partial<ResumePageContent["projects"][number]>,
    ) => {
      onChange({
        ...content,
        projects: items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...patch } : item,
        ),
      });
    };
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>项目经历</span>
          <h2>选最能说明判断力的作品</h2>
          <p>每个项目都讲清背景、你的角色、关键行动和结果。</p>
        </div>
        {items.map((item, index) => (
          <ItemFrame
            key={item.id}
            index={index}
            title={item.name}
            onRemove={() =>
              onChange({
                ...content,
                projects: items.filter((_, itemIndex) => itemIndex !== index),
              })
            }
          >
            <div className="inspector-grid-2">
              <TextField
                label="项目名称"
                value={item.name}
                onChange={(name) => update(index, { name })}
              />
              <TextField
                label="担任角色"
                value={item.role}
                onChange={(role) => update(index, { role })}
              />
            </div>
            <TextAreaField
              label="项目概述"
              value={item.summary}
              onChange={(summary) => update(index, { summary })}
              rows={5}
              placeholder="背景、难题、行动与结果"
            />
            <TextAreaField
              label="关键亮点（每行一条）"
              value={item.highlights.join("\n")}
              onChange={(value) => update(index, { highlights: lines(value) })}
              rows={4}
            />
            <TextField
              label="技术或方法（逗号分隔）"
              value={item.tech.join(", ")}
              onChange={(value) => update(index, { tech: commas(value) })}
              placeholder="React, TypeScript, 设计系统"
            />
            <TextField
              label="项目链接"
              value={item.link}
              onChange={(link) => update(index, { link })}
              placeholder="https://..."
              type="url"
            />
          </ItemFrame>
        ))}
        <AddButton
          onClick={() =>
            onChange({
              ...content,
              projects: [
                ...items,
                {
                  id: newId("project"),
                  name: "",
                  role: "",
                  summary: "",
                  highlights: [],
                  tech: [],
                  link: "",
                },
              ],
            })
          }
        >
          添加一个项目
        </AddButton>
      </div>
    );
  }

  if (section === "experiences") {
    const items = content.experiences;
    const update = (
      index: number,
      patch: Partial<ResumePageContent["experiences"][number]>,
    ) => {
      onChange({
        ...content,
        experiences: items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...patch } : item,
        ),
      });
    };
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>工作经历</span>
          <h2>呈现职责范围与交付结果</h2>
        </div>
        {items.map((item, index) => (
          <ItemFrame
            key={item.id}
            index={index}
            title={item.company || item.role}
            onRemove={() =>
              onChange({
                ...content,
                experiences: items.filter((_, itemIndex) => itemIndex !== index),
              })
            }
          >
            <div className="inspector-grid-2">
              <TextField
                label="公司"
                value={item.company}
                onChange={(company) => update(index, { company })}
              />
              <TextField
                label="职位"
                value={item.role}
                onChange={(role) => update(index, { role })}
              />
              <TextField
                label="时间"
                value={item.period}
                onChange={(period) => update(index, { period })}
                placeholder="2022.03 — 至今"
              />
              <TextField
                label="地点"
                value={item.location}
                onChange={(location) => update(index, { location })}
              />
            </div>
            <TextAreaField
              label="职责概述"
              value={item.summary}
              onChange={(summary) => update(index, { summary })}
              rows={3}
            />
            <TextAreaField
              label="关键成果（每行一条）"
              value={item.achievements.join("\n")}
              onChange={(value) =>
                update(index, { achievements: lines(value) })
              }
              rows={4}
            />
          </ItemFrame>
        ))}
        <AddButton
          onClick={() =>
            onChange({
              ...content,
              experiences: [
                ...items,
                {
                  id: newId("experience"),
                  company: "",
                  role: "",
                  period: "",
                  location: "",
                  summary: "",
                  achievements: [],
                },
              ],
            })
          }
        >
          添加一段经历
        </AddButton>
      </div>
    );
  }

  if (section === "skills") {
    const items = content.skills;
    const update = (
      index: number,
      patch: Partial<ResumePageContent["skills"][number]>,
    ) => {
      onChange({
        ...content,
        skills: items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...patch } : item,
        ),
      });
    };
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>技能图谱</span>
          <h2>按能力类别组织，而不是堆关键词</h2>
        </div>
        {items.map((item, index) => (
          <ItemFrame
            key={item.id}
            index={index}
            title={item.category}
            onRemove={() =>
              onChange({
                ...content,
                skills: items.filter((_, itemIndex) => itemIndex !== index),
              })
            }
          >
            <TextField
              label="类别名称"
              value={item.category}
              onChange={(category) => update(index, { category })}
            />
            <TextField
              label="技能（逗号分隔）"
              value={item.items.join(", ")}
              onChange={(value) => update(index, { items: commas(value) })}
            />
          </ItemFrame>
        ))}
        <AddButton
          onClick={() =>
            onChange({
              ...content,
              skills: [
                ...items,
                { id: newId("skill"), category: "", items: [] },
              ],
            })
          }
        >
          添加一组技能
        </AddButton>
      </div>
    );
  }

  if (section === "education") {
    const items = content.education;
    const update = (
      index: number,
      patch: Partial<ResumePageContent["education"][number]>,
    ) => {
      onChange({
        ...content,
        education: items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...patch } : item,
        ),
      });
    };
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>教育背景</span>
          <h2>专业训练与持续学习</h2>
        </div>
        {items.map((item, index) => (
          <ItemFrame
            key={item.id}
            index={index}
            title={item.school}
            onRemove={() =>
              onChange({
                ...content,
                education: items.filter((_, itemIndex) => itemIndex !== index),
              })
            }
          >
            <div className="inspector-grid-2">
              <TextField
                label="学校"
                value={item.school}
                onChange={(school) => update(index, { school })}
              />
              <TextField
                label="学历与专业"
                value={item.degree}
                onChange={(degree) => update(index, { degree })}
              />
              <TextField
                label="时间"
                value={item.period}
                onChange={(period) => update(index, { period })}
              />
            </div>
            <TextAreaField
              label="补充说明"
              value={item.details}
              onChange={(details) => update(index, { details })}
              rows={3}
            />
          </ItemFrame>
        ))}
        <AddButton
          onClick={() =>
            onChange({
              ...content,
              education: [
                ...items,
                {
                  id: newId("education"),
                  school: "",
                  degree: "",
                  period: "",
                  details: "",
                },
              ],
            })
          }
        >
          添加教育经历
        </AddButton>
      </div>
    );
  }

  if (section === "contact") {
    const items = content.contacts;
    const update = (
      index: number,
      patch: Partial<ResumePageContent["contacts"][number]>,
    ) => {
      onChange({
        ...content,
        contacts: items.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...patch } : item,
        ),
      });
    };
    return (
      <div className="inspector-body">
        <div className="inspector-heading">
          <span>联系方式</span>
          <h2>决定哪些方式可以被公开看到</h2>
          <p>默认全部不公开。只有打开“公开显示”的联系方式才会进入发布快照。</p>
        </div>
        {items.map((item, index) => (
          <ItemFrame
            key={item.id}
            index={index}
            title={item.value || item.label}
            onRemove={() =>
              onChange({
                ...content,
                contacts: items.filter((_, itemIndex) => itemIndex !== index),
              })
            }
          >
            <div className="inspector-grid-2">
              <label className="inspector-field">
                <span>类型</span>
                <select
                  value={item.kind}
                  onChange={(event) =>
                    update(index, { kind: event.target.value as ContactKind })
                  }
                >
                  {Object.entries(CONTACT_KINDS_LABEL).map(([key, label]) => (
                    <option value={key} key={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <TextField
                label="显示名称"
                value={item.label}
                onChange={(label) => update(index, { label })}
              />
            </div>
            <TextField
              label="真实值"
              value={item.value}
              onChange={(value) => update(index, { value })}
              placeholder="邮箱、号码、微信号或网址"
            />
            <TextField
              label="跳转链接（可选）"
              value={item.href}
              onChange={(href) => update(index, { href })}
              placeholder="https://... / mailto:... / tel:..."
            />
            <label className="inspector-toggle">
              <input
                type="checkbox"
                checked={item.isPublic}
                onChange={(event) =>
                  update(index, { isPublic: event.target.checked })
                }
              />
              <span>
                <strong>公开显示</strong>
                <small>开启后访客可以在公开主页看到这项联系方式。</small>
              </span>
            </label>
          </ItemFrame>
        ))}
        <AddButton
          onClick={() =>
            onChange({
              ...content,
              contacts: [
                ...items,
                {
                  id: newId("contact"),
                  kind: "email",
                  label: "邮箱",
                  value: "",
                  href: "",
                  isPublic: false,
                },
              ],
            })
          }
        >
          添加联系方式
        </AddButton>
      </div>
    );
  }

  const hidden = content.layout.hiddenSections;
  const order = content.layout.sectionOrder;
  function move(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= order.length) return;
    const next = [...order];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange({ ...content, layout: { ...content.layout, sectionOrder: next } });
  }
  return (
    <div className="inspector-body">
      <div className="inspector-heading">
        <span>页面结构</span>
        <h2>安排内容的阅读顺序</h2>
        <p>隐藏的模块仍保留内容，之后可以随时重新显示。</p>
      </div>
      <div className="layout-list">
        {order.map((key, index) => {
          const isHidden = hidden.includes(key);
          return (
            <div className={`layout-row ${isHidden ? "is-hidden" : ""}`} key={key}>
              <span>{SECTION_LABELS[key]}</span>
              <div>
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`上移${SECTION_LABELS[key]}`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === order.length - 1}
                  aria-label={`下移${SECTION_LABELS[key]}`}
                >
                  ↓
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={!isHidden}
                    onChange={(event) =>
                      onChange({
                        ...content,
                        layout: {
                          ...content.layout,
                          hiddenSections: event.target.checked
                            ? hidden.filter((item) => item !== key)
                            : [...new Set([...hidden, key])],
                        },
                      })
                    }
                  />
                  显示
                </label>
              </div>
            </div>
          );
        })}
      </div>
      <p className="layout-reset-note">
        默认顺序：{SECTION_KEYS.map((key) => SECTION_LABELS[key]).join("、")}
      </p>
    </div>
  );
}
