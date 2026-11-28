"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { Header } from "@/components/layout/header"
import { useMarkLandingPageViewed } from "@/hooks/useOnboardingChecklist"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/ui/form-field"
import { Icon } from "@/components/ui/icon"
import Link from "next/link"
import { useUserProjects, useProjectResources, useCreateProjectResource, useDeleteProjectResource } from "@/hooks/useProject"
import { useProjectSelection } from "@/contexts/project-context"
import { toast } from "sonner"
import { ListSkeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/ui/empty-state"

const errorMessage = (error: unknown, fallback: string) =>
  (error instanceof Error && error.message) ||
  (typeof (error as { message?: unknown } | null)?.message === "string"
    ? ((error as { message: string }).message)
    : fallback)

interface Resource {
  id: number
  name: string
  url: string
}

export default function LandingPageSettings() {
  const [newResourceName, setNewResourceName] = useState("")
  const [newResourceUrl, setNewResourceUrl] = useState("")
  const [copied, setCopied] = useState(false)

  const { selectedProjectId: projectId } = useProjectSelection()
  const { data: userProjects = [] } = useUserProjects()
  const project = userProjects.find((p) => p.project_id === projectId) || userProjects[0]

  // Opening this page is the "Share your support landing page" onboarding step.
  const markLandingPageViewed = useMarkLandingPageViewed(projectId || "")
  useEffect(() => {
    markLandingPageViewed()
  }, [markLandingPageViewed])

  // Fetch resources from database
  const { data: resourcesData, isLoading: resourcesLoading } = useProjectResources(projectId || "")
  const createResource = useCreateProjectResource()
  const deleteResource = useDeleteProjectResource()

  // Transform resources data to match UI format
  const resources: Resource[] = resourcesData || []

  const handleAddResource = async () => {
    if (newResourceName && newResourceUrl && projectId) {
      try {
        await createResource.mutateAsync({
          projectId,
          resource: {
            name: newResourceName,
            url: newResourceUrl,
          },
        })
        setNewResourceName("")
        setNewResourceUrl("")
        toast.success("Resource added")
      } catch (error) {
        console.error("Failed to add resource:", error)
        toast.error(errorMessage(error, "Couldn't add the resource. Please try again."))
      }
    }
  }

  const handleDeleteResource = async (id: number) => {
    if (projectId) {
      try {
        await deleteResource.mutateAsync({
          projectId,
          resourceId: id,
        })
        toast.success("Resource removed")
      } catch (error) {
        console.error("Failed to delete resource:", error)
        toast.error(errorMessage(error, "Couldn't remove the resource. Please try again."))
      }
    }
  }

  const handleCopyLink = () => {
    const slug = project?.slug
    const supportLink = slug
      ? `${window.location.origin}/support/${encodeURIComponent(slug)}`
      : projectId
        ? `${window.location.origin}/support?project=${encodeURIComponent(projectId)}`
        : `${window.location.origin}/support`
    navigator.clipboard.writeText(supportLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Header title="Landing page" subtitle="Customize your landing page branding and resources" />
      <main className="flex-1 px-8 max-md:px-6 pb-10 overflow-auto">
        <div className="max-w-4xl">

          <div className="bg-background rounded-lg p-6 max-md:p-4 mb-1">
            <h2 className="text-base font-subtitle text-foreground mb-5">Your support page</h2>
            <p className="text-sm leading-normal tracking-tight text-text-muted">Share this link with your users to access support</p>
            <div className="flex items-center gap-2 mt-3 max-md:flex-wrap">
              <Link
                href={
                  project?.slug
                    ? `/support/${encodeURIComponent(project.slug)}`
                    : projectId
                      ? `/support?project=${encodeURIComponent(projectId)}`
                      : "/support"
                }
                target="_blank"
              >
                <Button variant="outline" size="sm" className="text-text-muted border-border bg-transparent cursor-pointer">
                  <Icon name="fi-rr-arrow-up-right-from-square" />
                  Open
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="text-text-muted border-border bg-transparent cursor-pointer"
              >
                {copied ? (
                  <>
                    <Icon name="fi-rr-check" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Icon name="fi-rr-copy" />
                    Copy link
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Resources Section */}
          <div className="space-y-1">
            {/* Add Resource Section */}
              <div className="bg-background rounded-lg p-6 max-md:p-4">
                <h2 className="text-base font-subtitle text-foreground mb-5">Add resource</h2>

                <div className="space-y-4">
                  <FormField label="Name" id="resource-name">
                    <Input
                      id="resource-name"
                      type="text"
                      value={newResourceName}
                      onChange={(e) => setNewResourceName(e.target.value)}
                      className="bg-background border-border"
                      placeholder="e.g., Documentation"
                    />
                  </FormField>

                  <FormField label="URL" id="resource-url">
                    <Input
                      id="resource-url"
                      type="url"
                      value={newResourceUrl}
                      onChange={(e) => setNewResourceUrl(e.target.value)}
                      className="bg-background border-border"
                      placeholder="https://example.com"
                    />
                  </FormField>

                  <Button
                    onClick={handleAddResource}
                    disabled={!newResourceName || !newResourceUrl || createResource.isPending}
                    variant="lavender"
                    className="text-ui"
                  >
                    <Icon name="fi-rr-plus" />
                    {createResource.isPending ? "Adding..." : "Add resource"}
                  </Button>
                </div>
              </div>

              {/* Resources List Section */}
              <div className="bg-background rounded-lg p-6 max-md:p-4">
                <h2 className="text-base font-subtitle text-foreground mb-5">Resources</h2>

                {resourcesLoading ? (
                  <ListSkeleton rows={3} avatar={false} badge={false} className="divide-y-0 [&>div]:px-0" />
                ) : resources.length === 0 ? (
                  <EmptyState size="sm" icon="fi-rr-folder-open" className="rounded-lg border border-border-subtle" title="No resources added yet" description="Links you add here show on the support page." />
                ) : (
                  <div className="space-y-3">
                    {resources.map((resource) => (
                      <div
                        key={resource.id}
                        className="flex items-center justify-between max-md:gap-2 p-4 max-md:p-3 border border-border rounded-lg hover:bg-page-muted transition-colors"
                      >
                        <div className="flex-1 max-md:min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-medium text-foreground max-md:truncate">{resource.name}</h3>
                            <Icon name="fi-rr-arrow-up-right-from-square" size={3} className="text-text-tertiary" />
                          </div>
                          <p className="text-xs text-text-tertiary mt-1 max-md:truncate">{resource.url}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteResource(resource.id)}
                          disabled={deleteResource.isPending}
                          className="text-red-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Icon name="fi-rr-trash" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
          </div>
        </div>
      </main>
    </div>
  )
}
