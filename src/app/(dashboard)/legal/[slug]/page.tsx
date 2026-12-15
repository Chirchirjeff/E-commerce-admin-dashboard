'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { MainLayout } from '@/components/layout/main-layout'
import { Badge } from '@/components/ui/badge'
import { getLegalDocument } from '@/content/legal/documents'

export default function LegalDocumentPage({ params }: { params: { slug: string } }) {
  const doc = getLegalDocument(params.slug)

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl">
        <Link href="/legal" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Legal &amp; Policies
        </Link>
        {!doc ? (
          <p className="mt-6 text-sm text-muted-foreground">That document does not exist.</p>
        ) : (
          <>
            <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">{doc.title}</h1>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant="outline">v{doc.version}</Badge>
              {doc.requiresAcceptanceBy.length > 0 && <Badge>Must be accepted by {doc.requiresAcceptanceBy.join(' and ')}s</Badge>}
            </div>
            {/* Generated at build time from our own reviewed Markdown
                (legal/scripts/sync-legal.mjs), which escapes all text. */}
            <article className="legal-prose mt-6" dangerouslySetInnerHTML={{ __html: doc.html }} />
          </>
        )}
      </div>
    </MainLayout>
  )
}
