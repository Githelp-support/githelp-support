"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader } from "@/components/ui/loader"
import { Logo } from "@/components/brand/logo"
import { SignInOptions } from "@/components/auth/sign-in-options"
import { fetchOwnSandboxId, useCreateSandboxProject } from "@/hooks/useProject"
import { useEnterProject } from "@/hooks/useEnterProject"
import { useGuestSignInPresence } from "@/hooks/useGuestPresence"
import { homeRouteForRole } from "@/lib/roles"
import { SANDBOX_SIGN_IN_PATH } from "@/lib/sign-in-href"
import { supabase } from "@/lib/supabase/client"
import { hasSignedInSession } from "@/lib/supabase/auth-state"

type View = "checking" | "sign-in" | "entering" | "error"

/** Decorative full-bleed photo; the parent must be `relative isolate`. */
function SandboxBackdrop() {
  return (
    <Image
      src="/images/backdrop-2-deep.png"
      alt=""
      fill
      preload
      sizes="100vw"
      className="-z-10 object-cover"
    />
  )
}

/**
 * Shareable invite to try Githelp in a sandbox. Signed-out visitors get the
 * sign-in options; /auth/confirmed sends them back here once signed in, and
 * signed-in visitors go straight into their sandbox, created if they have none.
 */
export default function SandboxSignInPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  // mutateAsync is referentially stable across renders (unlike the mutation object).
  const { mutateAsync: createSandbox } = useCreateSandboxProject()
  const enterProject = useEnterProject()
  const [view, setView] = useState<View>("checking")
  const [errorMessage, setErrorMessage] = useState("")
  // Creates a project, so it must run once per mount even if effects re-run.
  const hasStarted = useRef(false)
  // A guest signing in keeps their open guest ticket alive meanwhile.
  useGuestSignInPresence()

  const enterSandbox = useCallback(async () => {
    setView("entering")
    try {
      let projectId = await fetchOwnSandboxId()
      if (!projectId) {
        try {
          const result = await createSandbox()
          projectId = result.project.project_id as string
          toast.success("Sandbox ready! Explore your demo project.")
        } catch (error) {
          // One sandbox per user: another tab may have created it meanwhile.
          projectId = await fetchOwnSandboxId().catch(() => null)
          if (!projectId) throw error
        }
      }
      // AuthGuard must see the new membership before we land in the app.
      await queryClient.refetchQueries({ queryKey: ["onboarding-status"] })
      const role = await enterProject(projectId, "admin")
      router.replace(homeRouteForRole(role))
    } catch (error: unknown) {
      console.error("Failed to open sandbox:", error)
      setErrorMessage(error instanceof Error ? error.message : "Failed to create sandbox. Please try again.")
      setView("error")
    }
  }, [createSandbox, enterProject, queryClient, router])

  useEffect(() => {
    if (hasStarted.current) return
    hasStarted.current = true

    const start = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      // An anonymous guest (public support chat) is not signed in.
      if (hasSignedInSession(session)) await enterSandbox()
      else setView("sign-in")
    }
    void start()
  }, [enterSandbox])

  if (view === "checking" || view === "entering") {
    return (
      <div
        className="relative isolate min-h-screen flex flex-col items-center justify-center gap-3 bg-brand-primary p-4"
        role="status"
        aria-busy="true"
      >
        <SandboxBackdrop />
        <Loader
          className="text-brand-foreground"
          label={view === "entering" ? "Setting up your sandbox" : undefined}
        />
        {view === "entering" && <p className="text-sm text-brand-foreground">Setting up your sandbox…</p>}
      </div>
    )
  }

  return (
    <div className="relative isolate min-h-screen flex items-center justify-center bg-brand-primary p-4">
      <SandboxBackdrop />
      <div className="flex flex-col items-center gap-6 w-full max-w-md">
        <Logo variant="dark" className="w-[50px] h-[50px] text-brand-primary" />
        <Card className="w-full max-w-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl font-medium text-center">
              {view === "error" ? "We couldn’t open your sandbox" : "Try the Githelp sandbox"}
            </CardTitle>
            <CardDescription className="text-center" role={view === "error" ? "alert" : undefined}>
              {view === "error"
                ? errorMessage
                : "Sign in to explore a demo project pre-filled with helpers, tickets, and reports. Your sandbox is created right away."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {view === "error" ? (
              <Button variant="brand" size="lg" className="w-full" onClick={() => void enterSandbox()}>
                Try again
              </Button>
            ) : (
              <SignInOptions confirmPath={`/auth/confirmed?redirect=${encodeURIComponent(SANDBOX_SIGN_IN_PATH)}`} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
