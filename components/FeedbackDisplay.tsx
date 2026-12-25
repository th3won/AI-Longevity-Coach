import React from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkCjkFriendly from 'remark-cjk-friendly';

/** Gemini sometimes wraps its whole answer in a code fence, which would show it as raw text. */
const withoutFence = (text: string) =>
  text.replace(/^\s*```(?:markdown|md)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i, '$1');

/** Turns off two rules that misread prose: a divider right under a sentence makes it a heading, and an indent makes it code. */
function remarkProse(this: { data(): object }) {
  const data: { micromarkExtensions?: object[] } = this.data();
  (data.micromarkExtensions ??= []).push({ disable: { null: ['setextUnderline', 'codeIndented'] } });
}

const Section: Components['h2'] = ({ children }) => (
  <h2 className="mt-6 text-lg font-semibold text-emerald-700 border-b border-emerald-100 pb-2">{children}</h2>
);
const Subsection: Components['h3'] = ({ children }) => (
  <h3 className="mt-4 font-semibold text-gray-700">{children}</h3>
);

const components: Components = {
  h1: Section,
  h2: Section,
  h3: Subsection,
  h4: Subsection,
  h5: Subsection,
  h6: Subsection,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5 marker:text-emerald-500">{children}</ul>,
  ol: ({ children, start }) => <ol start={start} className="list-decimal space-y-1 pl-5 marker:text-emerald-500">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold text-gray-800">{children}</strong>,
  pre: ({ children }) => <pre className="whitespace-pre-wrap font-sans">{children}</pre>, // long lines would leave the card
  code: ({ children }) => <code className="font-sans">{children}</code>,
  // Only the words are kept. A picture would load from another site by itself, and its address could
  // carry the user's records there. A link that the AI made up may lead anywhere.
  img: ({ alt }) => <>{alt}</>,
  a: ({ children }) => <>{children}</>,
};

/** An answer from Gemini. HTML in it is shown as text: do not add rehype-raw. */
export const FeedbackDisplay: React.FC<{ feedback: string }> = ({ feedback }) => (
  <div data-testid="feedback" className="p-6 bg-white rounded-lg border border-gray-200">
    {/* Part of the answer, so that no answer can be shown without it. */}
    <div className="mb-6 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-700">
      <p className="font-semibold">의료 조언이 아닙니다</p>
      <p className="mt-1">
        AI가 만든 생활 습관 제안이라 틀릴 수 있습니다. 아프거나, 치료 중이거나, 약을 먹고 있다면 먼저 의사와 상의하세요.
        가슴 통증이나 마비 같은 급한 증상이 있으면 바로 119에 전화하세요.
      </p>
    </div>
    <div className="space-y-3 break-words leading-relaxed text-gray-600">
      {/* The plugin closes bold text before a Korean particle, as in **물(2L)**를. */}
      <Markdown remarkPlugins={[remarkCjkFriendly, remarkProse]} components={components}>{withoutFence(feedback)}</Markdown>
    </div>
  </div>
);
