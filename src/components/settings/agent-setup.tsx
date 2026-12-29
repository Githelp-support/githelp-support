"use client"

import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { Icon } from "@/components/ui/icon"
import { toast } from "sonner"
import { CopyBlock } from "@/components/settings/api-keys-manager"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/ui/form-field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { mcpServerUrl, useAgentCheckPolling, useCreateApiKey, type ProjectAgent } from "@/hooks/useApiAccess"
import { useGetProjectRepo } from "@/hooks/useProject"
import {
  AGENT_PROVIDERS,
  agentGithubLinks,
  agentSecretName,
  agentWorkflow,
  agentWorkflowPath,
  isModelName,
  parseRepo,
  setupProblemText,
  type AgentProvider,
} from "@/lib/agent-setup"

/** Default branch and visibility. GitHub answers 404 for private repositories; without an answer, assume a public one. */
function useRepoInfo(repo: string | null) {
  return useQuery({
    queryKey: ["github-repo-info", repo],
    queryFn: async () => {
      const res = await fetch(`https://api.github.com/repos/${repo}`)
      if (res.status === 404) return { branch: "main", isPrivate: true }
      if (!res.ok) return { branch: "main", isPrivate: false }
      const data = (await res.json()) as { default_branch?: string; private?: boolean }
      return { branch: data.default_branch ?? "main", isPrivate: data.private === true }
    },
    enabled: Boolean(repo),
    retry: false,
    staleTime: 10 * 60_000,
  })
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-primary/10 text-xs font-semibold text-brand-primary tabular-nums"
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-sm font-medium text-foreground pt-0.5">{title}</p>
        {children}
      </div>
    </li>
  )
}

function ExternalButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noreferrer">
        {children}
        <Icon name="fi-rr-arrow-up-right-from-square" size={3.5} />
      </a>
    </Button>
  )
}

/** Run an agent on GitHub Actions: two secrets and one prefilled file, then the agent reports that it works. */
export function AgentSetup({
  agent,
  suffix,
  initialKey,
}: {
  agent: ProjectAgent
  suffix: string | null
  initialKey?: string | null
}) {
  const id = useId()
  const createKey = useCreateApiKey(agent.id)
  const [apiKey, setApiKey] = useState(initialKey ?? null)
  const [provider, setProvider] = useState<AgentProvider>("anthropic")
  const [model, setModel] = useState("")
  const [typedRepo, setTypedRepo] = useState("")
  const { data: savedRepo, isLoading: loadingRepo } = useGetProjectRepo(agent.project_id)
  const repo = parseRepo(savedRepo ?? typedRepo)
  const { data: info, isLoading: loadingInfo } = useRepoInfo(repo)

  const check = agent.last_check ?? null
  useAgentCheckPolling(agent.project_id, !check?.ok)

  const { label, secret, keysUrl, needsModel } = AGENT_PROVIDERS[provider]
  const modelName = model.trim()
  const modelOk = modelName ? isModelName(modelName) : !needsModel
  const workflow =
    repo && info && modelOk
      ? agentWorkflow({ repo, mcpUrl: mcpServerUrl(), provider, model: modelName, isPrivate: info.isPrivate, suffix })
      : null
  const links = repo ? agentGithubLinks(repo, info?.branch ?? "main", suffix, workflow ?? "") : null

  const makeKey = async () => {
    try {
      setApiKey((await createKey.mutateAsync({ name: "Setup key" })).plaintext_key)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the key")
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        The agent runs in your own repository with GitHub Actions, so there is no server to set up. It can only read the
        code, and your AI provider bills you directly.
      </p>
      <ol className="space-y-6">
        <Step n={1} title="Choose your AI provider">
          <RadioGroup
            value={provider}
            onValueChange={(p) => setProvider(p as AgentProvider)}
            aria-label="AI provider"
            className="flex flex-wrap gap-5"
          >
            {(Object.keys(AGENT_PROVIDERS) as AgentProvider[]).map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <RadioGroupItem value={p} />
                {AGENT_PROVIDERS[p].label}
              </label>
            ))}
          </RadioGroup>
          <FormField label={needsModel ? "Model name" : "Model name (optional)"} id={`${id}-model`} className="max-w-xs">
            <Input id={`${id}-model`} value={model} onChange={(e) => setModel(e.target.value)} />
          </FormField>
          {!loadingRepo && !savedRepo && (
            <FormField label="GitHub repository" id={`${id}-repo`} className="max-w-xs">
              <Input id={`${id}-repo`} value={typedRepo} onChange={(e) => setTypedRepo(e.target.value)} placeholder="owner/name" />
            </FormField>
          )}
        </Step>

        <Step n={2} title="Add two secrets on GitHub">
          <CopyBlock label="First secret: name" value={agentSecretName(suffix)} />
          {apiKey ? (
            <div>
              <CopyBlock label="First secret: value" value={apiKey} />
              <p className="text-xs text-muted-foreground mt-1">Shown only now. Don&apos;t put it in a file.</p>
            </div>
          ) : (
            <div>
              <p className="text-xs text-muted-foreground mb-2">
                The value is a GitHelp key. Keys are shown only once, so make a new one if you didn&apos;t save it.
              </p>
              <Button variant="outline" size="sm" onClick={makeKey} loading={createKey.isPending}>
                Create key
              </Button>
            </div>
          )}
          <CopyBlock label="Second secret: name" value={secret} />
          <p className="text-xs text-muted-foreground">
            Its value is{" "}
            <a href={keysUrl} target="_blank" rel="noreferrer" className="underline">
              your {label} API key
            </a>
            . Enter it only on GitHub; GitHelp never sees it.
          </p>
          {links && <ExternalButton href={links.newSecret}>Add a secret on GitHub</ExternalButton>}
        </Step>

        <Step n={3} title="Commit the workflow file">
          {workflow && links ? (
            <>
              <p className="text-xs text-muted-foreground">
                The file is filled in for you: press Commit changes, and merge it if you use a pull request. The agent
                starts right away, then checks for tickets{" "}
                {info?.isPrivate
                  ? "every hour. Runs use your GitHub Actions minutes, because the repository is private."
                  : "about every 15 minutes."}
              </p>
              <ExternalButton href={links.newWorkflow}>Open the file on GitHub</ExternalButton>
              <Accordion type="single" collapsible>
                <AccordionItem value="file">
                  <AccordionTrigger className="py-1 text-ui">Show the file</AccordionTrigger>
                  <AccordionContent className="pt-2 pb-1">
                    <CopyBlock label={agentWorkflowPath(suffix)} value={workflow} />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </>
          ) : loadingRepo || loadingInfo ? (
            <p className="text-xs text-muted-foreground">Loading your repository…</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {!repo ? "Enter your GitHub repository in step 1 first." : "Enter a valid model name in step 1 first."}
            </p>
          )}
        </Step>

        <Step n={4} title="See that it works">
          <div role="status">
            {!check ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                Waiting for the agent. This usually takes a minute or two after the commit.
              </p>
            ) : check.ok ? (
              <div className="space-y-2">
                <p className="flex items-center gap-2 text-sm text-status-success-text">
                  <Icon name="fi-rr-check-circle" className="shrink-0" />
                  It works{check.model ? ` (${check.model})` : ""}. New tickets can go to your agent now.
                </p>
                {check.sample_answer && (
                  <p className="text-xs text-muted-foreground break-words">
                    Asked what your project does, it said: “{check.sample_answer}”
                  </p>
                )}
              </div>
            ) : (
              <p className="flex items-start gap-2 text-sm text-destructive">
                <Icon name="fi-rr-triangle-warning" className="mt-0.5 shrink-0" />
                {setupProblemText(check.problem)}
              </p>
            )}
          </div>
          {links && (
            <p className="text-xs text-muted-foreground">
              Nothing happening, or fixed something? Press Run workflow on{" "}
              <a href={links.runs} target="_blank" rel="noreferrer" className="underline">
                its GitHub page
              </a>
              .
            </p>
          )}
        </Step>
      </ol>
    </div>
  )
}
