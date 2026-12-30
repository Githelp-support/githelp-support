"use client"

import { useId, useState } from "react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { ListSkeleton } from "@/components/ui/skeleton"
import { Icon } from "@/components/ui/icon"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/ui/form-field"
import { Switch } from "@/components/ui/switch"
import { ApiKeysManager, CopyButton } from "@/components/settings/api-keys-manager"
import { AgentSetup } from "@/components/settings/agent-setup"
import { AgentPricingFields } from "@/components/settings/agent-pricing-fields"
import { agentPriceLabel, agentPricingForm, agentUsageTerms, changedPricing, parseAgentPricing } from "@/lib/agent-pricing"
import {
  formatUsd,
  useApiWebhooks,
  useCreateAgent,
  useCreateApiWebhook,
  useDeleteAgent,
  useDeleteApiWebhook,
  useProjectAgents,
  useTestApiWebhook,
  useUpdateAgent,
  type ProjectAgent,
} from "@/hooks/useApiAccess"

/** "online" when the agent called GitHelp in the last 2 minutes, else how long ago. */
export function lastSeenLabel(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "never connected"
  const minutes = Math.floor((now - Date.parse(iso)) / 60000)
  if (minutes < 2) return "online"
  if (minutes < 60) return `last seen ${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `last seen ${hours} h ago`
  return `last seen ${Math.floor(hours / 24)} days ago`
}

function AgentWebhooks({ agentId }: { agentId: string }) {
  const { data: webhooks = [], isLoading, error } = useApiWebhooks(agentId)
  const createWebhook = useCreateApiWebhook(agentId)
  const deleteWebhook = useDeleteApiWebhook(agentId)
  const testWebhook = useTestApiWebhook(agentId)
  const [url, setUrl] = useState("")
  const [secret, setSecret] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const handleCreate = async () => {
    const trimmed = url.trim()
    if (!trimmed.startsWith("https://")) {
      toast.error("The webhook URL must start with https://")
      return
    }
    try {
      const result = await createWebhook.mutateAsync({ url: trimmed })
      setSecret(result.signing_secret)
      setUrl("")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add the webhook")
    }
  }

  return (
    <div>
      {secret && (
        <div className="mb-3 p-3 border border-border rounded-lg bg-muted/40">
          <p className="text-xs text-muted-foreground mb-2">
            Signing secret (shown once). Verify <code className="font-mono">X-Githelp-Signature: sha256=&lt;hmac&gt;</code>.
          </p>
          <div className="flex items-center gap-2">
            <code className="text-xs font-mono bg-background border border-border rounded px-2 py-1 break-all flex-1">
              {secret}
            </code>
            <CopyButton value={secret} label="signing secret" />
            <Button variant="ghost" size="sm" onClick={() => setSecret(null)}>
              Done
            </Button>
          </div>
        </div>
      )}
      {isLoading ? (
        <ListSkeleton rows={1} avatar={false} badge={false} />
      ) : error ? (
        <p className="text-sm text-destructive py-2">Could not load webhooks: {error.message}</p>
      ) : webhooks.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2">
          No webhook. The agent can also long-poll with the wait_for_update tool.
        </p>
      ) : (
        <div className="divide-y divide-border-subtle">
          {webhooks.map((hook) => (
            <div key={hook.id} className="flex items-center justify-between py-2 gap-3">
              <p className="text-xs text-muted-foreground truncate">
                {hook.url_masked}
                {hook.disabled_at ? " · disabled after repeated failures" : ""}
                {hook.failure_count > 0 && !hook.disabled_at ? ` · ${hook.failure_count} recent failures` : ""}
              </p>
              <div className="flex gap-1 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      await testWebhook.mutateAsync(hook.id)
                      toast.success("Test event delivered")
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Test failed")
                    }
                  }}
                  disabled={testWebhook.isPending}
                >
                  <Icon name="fi-rr-paper-plane" size={3.5} />
                  Test
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Remove webhook"
                  disabled={deleteWebhook.isPending}
                  onClick={() => setRemovingId(hook.id)}
                >
                  <Icon name="fi-rr-trash" size={3.5} className="text-muted-foreground" />
                </Button>
                <ConfirmDialog
                  open={removingId === hook.id}
                  onOpenChange={(o) => setRemovingId(o ? hook.id : null)}
                  title="Remove this webhook?"
                  description="The agent stops receiving callbacks there."
                  confirmLabel="Remove"
                  onConfirm={() =>
                    deleteWebhook
                      .mutateAsync(hook.id)
                      .catch((e) => toast.error(e instanceof Error ? e.message : "Could not remove the webhook"))
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2 mt-2">
        <Input aria-label="Webhook URL" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-agent.example/githelp" />
        <Button variant="outline" onClick={handleCreate} loading={createWebhook.isPending}>
          Add
        </Button>
      </div>
    </div>
  )
}

function AgentRow({
  agent,
  projectId,
  suffix,
  newKey,
}: {
  agent: ProjectAgent
  projectId: string
  suffix: string | null
  /** The key of an agent that was just created: start with its setup open. */
  newKey?: string | null
}) {
  const id = useId()
  const updateAgent = useUpdateAgent(projectId)
  const deleteAgent = useDeleteAgent(projectId)
  const justCreated = newKey !== undefined
  const [open, setOpen] = useState(justCreated)
  const [confirming, setConfirming] = useState<"off" | "delete" | null>(null)
  const [showSetup, setShowSetup] = useState(justCreated || !agent.last_seen_at || agent.last_check?.ok === false)
  const [name, setName] = useState(agent.name)
  const [description, setDescription] = useState(agent.description ?? "")
  const [pricing, setPricing] = useState(() => agentPricingForm(agent))
  const [maxConcurrent, setMaxConcurrent] = useState(String(agent.max_concurrent_tickets))

  const saveDetails = async () => {
    if (!name.trim()) {
      toast.error("Give the agent a name")
      return
    }
    const parsed = parseAgentPricing(pricing)
    if ("error" in parsed) {
      toast.error(parsed.error)
      return
    }
    const priceChanges = changedPricing(parsed.fields, agent)
    const concurrent = Number(maxConcurrent)
    if (!Number.isInteger(concurrent) || concurrent < 1 || concurrent > 100) {
      toast.error("Concurrent tickets must be between 1 and 100")
      return
    }
    const changes = {
      ...(name.trim() !== agent.name ? { name: name.trim() } : {}),
      ...((description.trim() || null) !== (agent.description ?? null) ? { description: description.trim() || null } : {}),
      ...priceChanges,
      ...(concurrent !== agent.max_concurrent_tickets ? { max_concurrent_tickets: concurrent } : {}),
    }
    if (Object.keys(changes).length === 0) return
    try {
      await updateAgent.mutateAsync({ agentId: agent.id, ...changes })
      toast.success(
        Object.keys(priceChanges).length
          ? "Saved — tickets already claimed keep their price"
          : "Saved",
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the agent")
    }
  }

  const setEnabled = async (enabled: boolean) => {
    try {
      const result = await updateAgent.mutateAsync({ agentId: agent.id, enabled })
      const handed = result?.tickets_handed_over ?? 0
      toast.success(
        enabled
          ? `${agent.name} is on`
          : handed
          ? `${agent.name} is off — ${handed} open ticket${handed === 1 ? "" : "s"} handed to human helpers`
          : `${agent.name} is off`,
      )
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the agent")
    }
  }

  const handleDelete = async () => {
    try {
      const result = await deleteAgent.mutateAsync(agent.id)
      const handed = result?.tickets_handed_over ?? 0
      toast.success(handed ? `Agent deleted — ${handed} open ticket${handed === 1 ? "" : "s"} handed to human helpers` : "Agent deleted")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete the agent")
    }
  }

  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={open}
          className="flex items-center gap-2 min-w-0 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <Icon name="fi-rr-angle-small-down" className="shrink-0" /> : <Icon name="fi-rr-angle-small-right" className="shrink-0" />}
          <Icon name="fi-rr-robot" className="shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{agent.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {agentPriceLabel(agent)}{" "}
              · up to {agent.max_concurrent_tickets} tickets at once
            </p>
            {agentUsageTerms(agent) && (
              <p className="text-xs text-muted-foreground truncate">{agentUsageTerms(agent)}</p>
            )}
            <p className="text-xs text-muted-foreground truncate">
              <span className={lastSeenLabel(agent.last_seen_at) === "online" ? "text-status-success-text" : undefined}>
                {lastSeenLabel(agent.last_seen_at)}
              </span>
              {" · "}
              {agent.open_tickets ?? 0} open · {agent.accepted_count ?? 0} accepted answers ·{" "}
              {formatUsd(agent.revenue_smallest_unit ?? 0)} earned (before fees)
            </p>
            {agent.last_check?.ok === false && <p className="text-xs text-destructive">Setup problem, open to see it</p>}
          </div>
        </button>
        <div className="flex items-center gap-2 shrink-0">
          <Switch
            checked={agent.enabled}
            disabled={updateAgent.isPending}
            aria-label={agent.enabled ? "Disable agent" : "Enable agent"}
            onCheckedChange={(checked) => (checked ? void setEnabled(true) : setConfirming("off"))}
          />
          <Button variant="ghost" size="sm" onClick={() => setConfirming("delete")} disabled={deleteAgent.isPending} aria-label={`Delete ${agent.name}`}>
            <Icon name="fi-rr-trash" size={3.5} className="text-muted-foreground" />
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming === "off"}
        onOpenChange={(o) => setConfirming(o ? "off" : null)}
        title={`Turn off ${agent.name}?`}
        description="Tickets it is working on are handed to your human helpers, and it can't take those tickets back when you turn it on again."
        confirmLabel="Turn off"
        variant="brand"
        onConfirm={() => setEnabled(false)}
      />
      <ConfirmDialog
        open={confirming === "delete"}
        onOpenChange={(o) => setConfirming(o ? "delete" : null)}
        title={`Delete ${agent.name}?`}
        description="Its API keys and webhooks stop working, and tickets it is working on are handed to your human helpers."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />

      {open && (
        <div className="mt-3 ml-6 divide-y divide-border-subtle *:py-5 *:first:pt-0">
          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-ui font-semibold text-foreground">Setup</p>
              <Button variant="ghost" size="sm" onClick={() => setShowSetup((v) => !v)} aria-expanded={showSetup}>
                {showSetup ? "Hide" : "Show steps"}
              </Button>
            </div>
            {/* Hidden, not removed: a new key can't be shown again. */}
            <div hidden={!showSetup}>
              <AgentSetup agent={agent} suffix={suffix} initialKey={newKey} />
            </div>
          </div>
          <div className="space-y-5">
            <p className="text-ui font-semibold text-foreground">Details</p>
            <FormField label="Name" id={`${id}-name`}>
              <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} />
            </FormField>
            <AgentPricingFields form={pricing} onChange={setPricing} />
            <FormField label="Description (shown to customers)" id={`${id}-description`}>
              <Input id={`${id}-description`} value={description} onChange={(e) => setDescription(e.target.value)} />
            </FormField>
            <div className="flex items-end gap-3">
              <FormField label="Max tickets at once" id={`${id}-max-tickets-at-once`} className="max-w-xs">
                <Input id={`${id}-max-tickets-at-once`} value={maxConcurrent} onChange={(e) => setMaxConcurrent(e.target.value)} inputMode="numeric" />
              </FormField>
              <Button variant="outline" onClick={saveDetails} loading={updateAgent.isPending}>
                Save
              </Button>
            </div>
          </div>
          <div>
            <p className="text-ui font-semibold text-foreground mb-1">API keys</p>
            <p className="text-xs text-muted-foreground mb-2">
              Setup makes one for you. Make more to run the agent on your own server, or to replace a key.
            </p>
            <ApiKeysManager agentId={agent.id} />
          </div>
          <div>
            <p className="text-ui font-semibold text-foreground mb-1">Callback webhook</p>
            <p className="text-xs text-muted-foreground mb-2">
              GitHelp POSTs new tickets, customer replies and completion decisions here, with the full message
              content.
            </p>
            <AgentWebhooks agentId={agent.id} />
          </div>
        </div>
      )}
    </div>
  )
}

/** A project's AI agents: create, price, enable, keys and webhooks. */
export function AgentsManager({ projectId }: { projectId: string }) {
  const { data: agents = [], isLoading, error, refetch } = useProjectAgents(projectId)
  const id = useId()
  const createAgent = useCreateAgent(projectId)
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [pricing, setPricing] = useState(() => agentPricingForm())
  const [maxConcurrent, setMaxConcurrent] = useState("5")
  const [created, setCreated] = useState<{ id: string; key: string | null } | null>(null)
  // The list is oldest first; only further agents need names of their own on GitHub.
  const suffixFor = (agent: ProjectAgent) => (agents[0]?.id === agent.id ? null : agent.id.slice(0, 8))

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error("Give the agent a name")
      return
    }
    const parsed = parseAgentPricing(pricing)
    if ("error" in parsed) {
      toast.error(parsed.error)
      return
    }
    const concurrent = Number(maxConcurrent)
    if (!Number.isInteger(concurrent) || concurrent < 1 || concurrent > 100) {
      toast.error("Concurrent tickets must be between 1 and 100")
      return
    }
    try {
      const result = await createAgent.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
        ...parsed.fields,
        max_concurrent_tickets: concurrent,
      })
      setCreated({ id: result.agent.id, key: result.api_key ?? null })
      toast.success("Agent created. Three short steps are left.")
      setShowForm(false)
      setName("")
      setDescription("")
      setPricing(agentPricingForm())
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create the agent")
    }
  }

  if (error) {
    return <ErrorState size="sm" title="Could not load the agents" description={error.message} onRetry={() => void refetch()} />
  }

  const addButton = (
    <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
      <Icon name="fi-rr-plus" size={3.5} />
      Add AI agent
    </Button>
  )

  return (
    <div>
      {isLoading ? (
        <ListSkeleton rows={2} avatar={false} badge={false} className="divide-y-0" />
      ) : agents.length === 0 && !showForm ? (
        <EmptyState
          size="sm"
          icon="fi-rr-robot"
          title="No AI agents yet"
          description="Add one to answer tickets from your repository."
          action={addButton}
        />
      ) : (
        <div className="divide-y divide-border-subtle">
          {agents.map((agent) => (
            <AgentRow
              // The list can arrive before the new key does: start the row over with it.
              key={created?.id === agent.id ? `${agent.id}-new` : agent.id}
              agent={agent}
              projectId={projectId}
              suffix={suffixFor(agent)}
              newKey={created?.id === agent.id ? created.key : undefined}
            />
          ))}
        </div>
      )}

      {showForm ? (
        <div className="mt-4 p-4 border border-border rounded-lg space-y-5">
          <FormField label="Name" id={`${id}-name`}>
            <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Support bot" />
          </FormField>
          <AgentPricingFields form={pricing} onChange={setPricing} />
          <Accordion type="single" collapsible>
            <AccordionItem value="more">
              <AccordionTrigger className="py-1 text-ui">More options</AccordionTrigger>
              <AccordionContent className="space-y-5 px-1 pt-3 pb-1">
                <FormField label="Description (shown to customers)" id={`${id}-description`}>
                  <Input
                    id={`${id}-description`}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Answers usage and configuration questions about the library"
                  />
                </FormField>
                <FormField label="Max tickets at once" id={`${id}-max-tickets-at-once`} className="max-w-xs">
                  <Input
                    id={`${id}-max-tickets-at-once`}
                    value={maxConcurrent}
                    onChange={(e) => setMaxConcurrent(e.target.value)}
                    inputMode="numeric"
                  />
                </FormField>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <div className="flex gap-2 pt-1">
            <Button onClick={handleCreate} loading={createAgent.isPending} variant="lavender" size="sm">
              Create agent
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : agents.length > 0 ? (
        <div className="mt-3">{addButton}</div>
      ) : null}
    </div>
  )
}
