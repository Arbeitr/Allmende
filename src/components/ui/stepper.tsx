'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { IconCheck } from '@tabler/icons-react'

import { cn } from '@/lib/utils'

const stepperVariants = cva('flex', {
  variants: {
    orientation: {
      horizontal: 'flex-row items-center',
      vertical: 'flex-col',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

interface StepperContextValue {
  activeStep: number
  setActiveStep: (step: number) => void
  totalSteps: number
  orientation: 'horizontal' | 'vertical'
  isStepComplete: (step: number) => boolean
  isStepActive: (step: number) => boolean
  canNavigateToStep: (step: number) => boolean
}

const StepperContext = React.createContext<StepperContextValue | null>(null)

function useStepperContext() {
  const context = React.useContext(StepperContext)
  if (!context) {
    throw new Error('Stepper components must be used within a Stepper')
  }
  return context
}

export interface StepperProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof stepperVariants> {
  activeStep?: number
  onStepChange?: (step: number) => void
  children: React.ReactNode
}

const Stepper = React.forwardRef<HTMLDivElement, StepperProps>(
  (
    {
      className,
      orientation = 'horizontal',
      activeStep: controlledActiveStep,
      onStepChange,
      children,
      ...props
    },
    ref
  ) => {
    const [internalActiveStep, setInternalActiveStep] = React.useState(0)
    const activeStep = controlledActiveStep ?? internalActiveStep

    const childArray = React.Children.toArray(children).filter(
      (child) => React.isValidElement(child) && child.type === StepperItem
    )
    const totalSteps = childArray.length

    const setActiveStep = React.useCallback(
      (step: number) => {
        if (onStepChange) {
          onStepChange(step)
        } else {
          setInternalActiveStep(step)
        }
      },
      [onStepChange]
    )

    const isStepComplete = React.useCallback(
      (step: number) => step < activeStep,
      [activeStep]
    )

    const isStepActive = React.useCallback(
      (step: number) => step === activeStep,
      [activeStep]
    )

    const canNavigateToStep = React.useCallback(
      (step: number) => step <= activeStep,
      [activeStep]
    )

    const contextValue = React.useMemo(
      () => ({
        activeStep,
        setActiveStep,
        totalSteps,
        orientation: orientation ?? 'horizontal',
        isStepComplete,
        isStepActive,
        canNavigateToStep,
      }),
      [
        activeStep,
        setActiveStep,
        totalSteps,
        orientation,
        isStepComplete,
        isStepActive,
        canNavigateToStep,
      ]
    )

    // Separate StepperItem children from other children (StepperContent, StepperNavigation)
    const stepperItems: React.ReactNode[] = []
    const otherChildren: React.ReactNode[] = []
    
    React.Children.forEach(children, (child, index) => {
      if (React.isValidElement(child) && child.type === StepperItem) {
        stepperItems.push(
          React.cloneElement(child as React.ReactElement<StepperItemProps>, {
            key: child.key ?? `stepper-item-${index}`,
            step: index,
          })
        )
      } else {
        otherChildren.push(child)
      }
    })

    return (
      <StepperContext.Provider value={contextValue}>
        <div
          ref={ref}
          className={cn(stepperVariants({ orientation }), className)}
          {...props}
        >
          {stepperItems}
        </div>
        {otherChildren}
      </StepperContext.Provider>
    )
  }
)
Stepper.displayName = 'Stepper'

interface StepperItemProps extends React.HTMLAttributes<HTMLDivElement> {
  step?: number
  label?: string
  description?: string
  isOptional?: boolean
  isDisabled?: boolean
  icon?: React.ReactNode
}

const StepperItem = React.forwardRef<HTMLDivElement, StepperItemProps>(
  (
    {
      className,
      step = 0,
      label,
      description,
      isOptional,
      isDisabled,
      icon,
      children,
      ...props
    },
    ref
  ) => {
    const {
      orientation,
      isStepComplete,
      isStepActive,
      canNavigateToStep,
      setActiveStep,
      totalSteps,
    } = useStepperContext()

    const isComplete = isStepComplete(step)
    const isActive = isStepActive(step)
    const canNavigate = canNavigateToStep(step) && !isDisabled
    const isLast = step === totalSteps - 1

    const handleClick = () => {
      if (canNavigate) {
        setActiveStep(step)
      }
    }

    return (
      <div
        ref={ref}
        className={cn(
          'flex',
          orientation === 'horizontal' ? 'flex-1 items-center' : 'flex-col',
          className
        )}
        {...props}
      >
        <div
          className={cn(
            'flex items-center gap-3',
            orientation === 'vertical' && 'flex-row'
          )}
        >
          <button
            type="button"
            onClick={handleClick}
            disabled={!canNavigate}
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all',
              isComplete &&
                'border-primary bg-primary text-primary-foreground',
              isActive &&
                !isComplete &&
                'border-primary bg-background text-primary',
              !isComplete &&
                !isActive &&
                'border-muted-foreground/30 bg-background text-muted-foreground',
              canNavigate && !isActive && 'cursor-pointer hover:border-primary/50',
              !canNavigate && 'cursor-not-allowed opacity-50'
            )}
            aria-current={isActive ? 'step' : undefined}
          >
            {isComplete ? (
              <IconCheck className="h-5 w-5" />
            ) : icon ? (
              icon
            ) : (
              step + 1
            )}
          </button>

          {(label || description) && (
            <div className="flex flex-col">
              {label && (
                <span
                  className={cn(
                    'text-sm font-medium',
                    isComplete && 'text-foreground',
                    isActive && 'text-foreground',
                    !isComplete && !isActive && 'text-muted-foreground'
                  )}
                >
                  {label}
                  {isOptional && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      (Optional)
                    </span>
                  )}
                </span>
              )}
              {description && (
                <span className="text-xs text-muted-foreground">
                  {description}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Connector line */}
        {!isLast && (
          <div
            className={cn(
              orientation === 'horizontal'
                ? 'mx-4 h-0.5 flex-1'
                : 'ml-5 mt-2 mb-2 w-0.5 min-h-8',
              isComplete ? 'bg-primary' : 'bg-muted-foreground/30'
            )}
          />
        )}

        {/* Content for vertical orientation */}
        {orientation === 'vertical' && children && (
          <div className={cn('ml-5 pl-8 pb-4', !isLast && 'border-l-2 border-muted-foreground/30')}>
            {isActive && children}
          </div>
        )}
      </div>
    )
  }
)
StepperItem.displayName = 'StepperItem'

interface StepperContentProps extends React.HTMLAttributes<HTMLDivElement> {
  step: number
}

const StepperContent = React.forwardRef<HTMLDivElement, StepperContentProps>(
  ({ className, step, children, ...props }, ref) => {
    const { isStepActive } = useStepperContext()

    if (!isStepActive(step)) {
      return null
    }

    return (
      <div
        ref={ref}
        className={cn('mt-4', className)}
        role="tabpanel"
        aria-labelledby={`step-${step}`}
        {...props}
      >
        {children}
      </div>
    )
  }
)
StepperContent.displayName = 'StepperContent'

interface StepperNavigationProps extends React.HTMLAttributes<HTMLDivElement> {
  onNext?: () => void | Promise<void>
  onPrevious?: () => void
  onComplete?: () => void | Promise<void>
  isNextDisabled?: boolean
  isPreviousDisabled?: boolean
  nextLabel?: string
  previousLabel?: string
  completeLabel?: string
  isLoading?: boolean
}

const StepperNavigation = React.forwardRef<HTMLDivElement, StepperNavigationProps>(
  (
    {
      className,
      onNext,
      onPrevious,
      onComplete,
      isNextDisabled,
      isPreviousDisabled,
      nextLabel = 'Next',
      previousLabel = 'Back',
      completeLabel = 'Complete',
      isLoading,
      ...props
    },
    ref
  ) => {
    const { activeStep, setActiveStep, totalSteps } = useStepperContext()
    const isFirstStep = activeStep === 0
    const isLastStep = activeStep === totalSteps - 1

    const handlePrevious = () => {
      if (onPrevious) {
        onPrevious()
      }
      setActiveStep(Math.max(0, activeStep - 1))
    }

    const handleNext = async () => {
      if (isLastStep) {
        if (onComplete) {
          await onComplete()
        }
      } else {
        if (onNext) {
          await onNext()
        }
        setActiveStep(Math.min(totalSteps - 1, activeStep + 1))
      }
    }

    return (
      <div
        ref={ref}
        className={cn('flex items-center justify-between gap-4 pt-6', className)}
        {...props}
      >
        <button
          type="button"
          onClick={handlePrevious}
          disabled={isFirstStep || isPreviousDisabled || isLoading}
          className={cn(
            'inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            'disabled:pointer-events-none disabled:opacity-50'
          )}
        >
          {previousLabel}
        </button>

        <button
          type="button"
          onClick={handleNext}
          disabled={isNextDisabled || isLoading}
          className={cn(
            'inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            'disabled:pointer-events-none disabled:opacity-50'
          )}
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <svg
                className="h-4 w-4 animate-spin"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Loading...
            </span>
          ) : isLastStep ? (
            completeLabel
          ) : (
            nextLabel
          )}
        </button>
      </div>
    )
  }
)
StepperNavigation.displayName = 'StepperNavigation'

export {
  Stepper,
  StepperItem,
  StepperContent,
  StepperNavigation,
  useStepperContext,
}
