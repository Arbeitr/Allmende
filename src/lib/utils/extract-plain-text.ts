/**
 * Extract plain text from Lexical rich text field content.
 * Used by search plugin's beforeSync to create searchable descriptions.
 */

function extractTextFromNode(node: Record<string, unknown>): string {
  if (!node || typeof node !== 'object') {
    return ''
  }

  // Extract text from text nodes
  if (node.type === 'text' && typeof node.text === 'string') {
    return node.text
  }

  // Recursively extract text from child nodes
  if (Array.isArray(node.children)) {
    return node.children
      .map((child: Record<string, unknown>) => extractTextFromNode(child))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  return ''
}

export function extractPlainText(content: unknown): string {
  if (!content || typeof content !== 'object') {
    return ''
  }

  const obj = content as Record<string, unknown>

  // Lexical serialized editor state format
  if (obj.root && typeof obj.root === 'object') {
    const root = obj.root as Record<string, unknown>
    if (Array.isArray(root.children)) {
      return root.children
        .map((child: Record<string, unknown>) => extractTextFromNode(child))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    }
  }

  return ''
}
