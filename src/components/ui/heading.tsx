import * as React from 'react'

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6
export type HeadingTag = `h${HeadingLevel}`

export function headingTag(level: number): HeadingTag {
  return `h${Math.min(6, Math.max(1, Math.round(level))) as HeadingLevel}`
}

type HeadingProps = React.HTMLAttributes<HTMLHeadingElement> & { level: number }

export function Heading({ level, ...props }: HeadingProps) {
  const Tag = headingTag(level)
  return <Tag {...props} />
}
