'use client'

import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function PrintBuildBookButton() {
  return (
    <Button onClick={() => window.print()}>
      <Printer size={16} aria-hidden /> Print / Save as PDF
    </Button>
  )
}
