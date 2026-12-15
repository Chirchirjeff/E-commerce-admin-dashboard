/*
 * Legal & Policies
 * ================
 * Read-only view of the terms, policies and notices published to buyers and
 * sellers, with their current versions, plus a lookup of the acceptance
 * records the API keeps (who accepted which version, and when).
 *
 * The text is generated from the workspace-level `legal/` folder by
 * `legal/scripts/sync-legal.mjs`; it is not edited here.
 */

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Loader2, Scale, Search } from 'lucide-react'
import { MainLayout } from '@/components/layout/main-layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { apiClient } from '@/lib/api-client'
import { LEGAL_CATEGORIES, LEGAL_DOCUMENTS, LEGAL_LAST_UPDATED, LEGAL_STATUS } from '@/content/legal/documents'

interface AcceptanceRecord {
  id: string
  userId: string | null
  documentKey: string
  version: string
  context: string
  channel: string | null
  reference: string | null
  ipAddress: string | null
  acceptedAt: string
  user?: { id: string; name: string; email: string } | null
}

const AUDIENCE_LABEL: Record<string, string> = { all: 'Everyone', buyer: 'Buyers', seller: 'Sellers' }

export default function LegalPage() {
  const [userId, setUserId] = React.useState('')
  const [reference, setReference] = React.useState('')
  const [records, setRecords] = React.useState<AcceptanceRecord[] | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const search = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true); setError(null)
    try {
      const response = await apiClient.get('/legal/admin/acceptances', {
        params: { userId: userId.trim() || undefined, reference: reference.trim() || undefined, take: 100 },
      })
      setRecords(Array.isArray(response.data) ? response.data : [])
    } catch (err: any) {
      setRecords(null)
      setError(err?.response?.status === 403 ? 'You do not have permission to view acceptance records.' : 'Could not load acceptance records.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Legal &amp; Policies</h1>
          <p className="text-sm text-muted-foreground">
            The documents shown to buyers and sellers, at their current versions. Last updated {LEGAL_LAST_UPDATED}.
          </p>
        </div>

        {LEGAL_STATUS === 'DRAFT' && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            These documents are drafts awaiting review by a Kenyan advocate. They are not yet in force and still contain
            placeholders for company details.
          </div>
        )}

        {LEGAL_CATEGORIES.map((category) => {
          const documents = LEGAL_DOCUMENTS.filter((doc) => doc.category === category.id)
          if (documents.length === 0) return null
          return (
            <Card key={category.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg"><Scale className="h-4 w-4" />{category.title}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {documents.map((doc) => (
                  <Link key={doc.key} href={`/legal/${doc.key}`} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 hover:bg-accent/50">
                    <span className="min-w-0">
                      <span className="block font-medium">{doc.title}</span>
                      <span className="block text-sm text-muted-foreground">{doc.summary}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {doc.requiresAcceptanceBy.length > 0 && <Badge>Must be accepted</Badge>}
                      <Badge variant="secondary">{AUDIENCE_LABEL[doc.audience] ?? doc.audience}</Badge>
                      <Badge variant="outline">v{doc.version}</Badge>
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )
        })}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Acceptance records</CardTitle>
            <CardDescription>
              Look up which version of the terms an account accepted, or the acceptance recorded for a guest checkout
              (reference &quot;checkout:&quot; followed by the M-Pesa checkout request ID). Records cannot be edited.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={search} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div className="space-y-2">
                <Label htmlFor="acceptance-user">User ID</Label>
                <Input id="acceptance-user" value={userId} onChange={(event) => setUserId(event.target.value)} placeholder="User ID" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="acceptance-reference">Checkout reference</Label>
                <Input id="acceptance-reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="checkout:ws_CO_…" />
              </div>
              <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                Search
              </Button>
            </form>

            {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
            {records && records.length === 0 && <p className="text-sm text-muted-foreground">No acceptance records match.</p>}
            {records && records.length > 0 && (
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-3 py-2 font-medium">Accepted</th>
                      <th className="px-3 py-2 font-medium">Document</th>
                      <th className="px-3 py-2 font-medium">Version</th>
                      <th className="px-3 py-2 font-medium">Who</th>
                      <th className="px-3 py-2 font-medium">Where</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={record.id} className="border-t align-top">
                        <td className="px-3 py-2 whitespace-nowrap">{new Date(record.acceptedAt).toLocaleString('en-KE')}</td>
                        <td className="px-3 py-2">{LEGAL_DOCUMENTS.find((doc) => doc.key === record.documentKey)?.title ?? record.documentKey}</td>
                        <td className="px-3 py-2">{record.version}</td>
                        <td className="px-3 py-2">{record.user ? `${record.user.name} (${record.user.email})` : record.reference ?? 'Guest'}</td>
                        <td className="px-3 py-2">{[record.context, record.channel].filter(Boolean).join(' · ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  )
}
