const conditional = () => /\{\{\s*([\w.]+)\?\s*\}\}([\s\S]*?)\{\{\/\s*\1\?\s*\}\}/g;
const placeholder = () => /\{\{\s*([\w.]+)\s*\}\}/g;
export const hasTemplateTokens = text => /\{\{[^{}]*\}\}/.test(text);

export function inspectTemplate(subject, body, values = {}) {
  const fields = new Set();
  const required = new Set();
  const value = key => Object.hasOwn(values, key) ? values[key].trim() : '';
  const read = text => {
    const withoutBlocks = text.replace(conditional(), (_, key, content) => {
      fields.add(key);
      for (const [, name] of content.matchAll(placeholder())) fields.add(name);
      return value(key) ? content : '';
    });
    for (const [, name] of withoutBlocks.matchAll(placeholder())) {
      fields.add(name);
      required.add(name);
    }
    const malformed = hasTemplateTokens(withoutBlocks.replace(placeholder(), ''));
    return { text: withoutBlocks.replace(placeholder(), (_, key) => value(key) || ''), malformed };
  };
  const heading = read(subject || '');
  const message = read(body || '');
  return { fields: [...fields], required, subject: heading.text, body: message.text, malformed: heading.malformed || message.malformed };
}