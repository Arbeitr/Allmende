'use client'

import * as React from 'react'
import * as AvatarPrimitive from '@radix-ui/react-avatar'
import { cn } from '@/lib/utils'

const Avatar = React.forwardRef<
  React.ComponentRef<typeof AvatarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn(
      'relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full',
      className
    )}
    {...props}
  />
))
Avatar.displayName = AvatarPrimitive.Root.displayName

const AvatarImage = React.forwardRef<
  React.ComponentRef<typeof AvatarPrimitive.Image>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Image
    ref={ref}
    className={cn('aspect-square h-full w-full', className)}
    {...props}
  />
))
AvatarImage.displayName = AvatarPrimitive.Image.displayName

const AvatarFallback = React.forwardRef<
  React.ComponentRef<typeof AvatarPrimitive.Fallback>,
  React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn(
      'flex h-full w-full items-center justify-center rounded-full bg-muted',
      className
    )}
    {...props}
  />
))
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName

/**
 * Generate avatar URL from UI Avatars API
 * @param name - The user's name to generate initials from
 * @param options - Optional configuration
 */
export function getAvatarUrl(
  name: string,
  options?: {
    size?: number
    background?: string
    color?: string
    rounded?: boolean
    bold?: boolean
  }
) {
  const {
    size = 128,
    background = '0D8ABC',
    color = 'fff',
    rounded = true,
    bold = true,
  } = options || {}

  const params = new URLSearchParams({
    name: name || 'User',
    size: String(size),
    background,
    color,
    rounded: String(rounded),
    bold: String(bold),
    format: 'svg',
  })

  return `https://ui-avatars.com/api/?${params.toString()}`
}

export { Avatar, AvatarImage, AvatarFallback }
