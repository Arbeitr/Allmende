import { IconLoader2 } from '@tabler/icons-react'

export default function TemplateBuilderLoading() {
  return (
    <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <IconLoader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading template builder...</p>
      </div>
    </div>
  )
}
