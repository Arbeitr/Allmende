import { RichText } from '@/components/RichText'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import type { Brand } from '@/payload-types'

type TonalityEntry = NonNullable<Brand['tonalityMatrix']>[number]

interface TonalityMatrixProps {
  matrix: TonalityEntry[]
}

const contextLabels: Record<string, string> = {
  behoerdlich: 'Official / Government',
  intern: 'Internal',
  'public-outreach': 'Public Outreach',
}

const addressFormLabels: Record<string, string> = {
  sie: 'Formal (Sie)',
  du: 'Informal (Du)',
  hybrid: 'Hybrid',
}

const genderingLabels: Record<string, string> = {
  'gender-star': 'Gender Star (*)',
  'gender-colon': 'Gender Colon (:)',
  neutral: 'Neutral Language',
  avoid: 'Avoid Gendering',
}

export function TonalityMatrix({ matrix }: TonalityMatrixProps) {
  if (!matrix || matrix.length === 0) {
    return null
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="w-[180px] font-semibold">Context</TableHead>
            <TableHead className="w-[140px] font-semibold">Address Form</TableHead>
            <TableHead className="w-[160px] font-semibold">Gendering</TableHead>
            <TableHead className="font-semibold">Rules & Examples</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {matrix.map((entry, index) => (
            <TableRow key={index}>
              <TableCell className="align-top font-medium">
                <Badge variant="outline" className="whitespace-nowrap">
                  {contextLabels[entry.context] || entry.context}
                </Badge>
              </TableCell>
              <TableCell className="align-top">
                <span className="text-sm">
                  {addressFormLabels[entry.addressForm] || entry.addressForm}
                </span>
              </TableCell>
              <TableCell className="align-top">
                <span className="text-sm text-muted-foreground">
                  {genderingLabels[entry.genderingApproach] || entry.genderingApproach}
                </span>
              </TableCell>
              <TableCell className="align-top">
                {entry.rules && (
                  <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                    <RichText content={entry.rules} />
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
