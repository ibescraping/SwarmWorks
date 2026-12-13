import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { Activity, ArrowUpRight, Bot, CircleAlert, Clock3, ExternalLink, GitBranch, ListChecks, Plus, RefreshCw, ShieldCheck, Workflow } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Project = Database["public"]["Tables"]["beacon_projects"]["Row"];
type Worker = Database["public"]["Tables"]["beacon_workers"]["Row"];
type Mission = Database["public"]["Tables"]["beacon_missions"]["Row"];
type Event = Database["public"]["Tables"]["beacon_events"]["Row"];

const CURRENT_PROJECT = {
  displayName: "BIG5 Beacon — Lovable Development Control Plane",
  lovableProjectId: "8f50540a-ed09-4c55-acd5-e67ff7104de0",
  editorUrl: "https://lovable.dev/projects/8f50540a-ed09-4c55-acd5-e67ff7104de0",
  previewUrl: "https://id-preview--8f50540a-ed09-4c55-acd5-e67ff7104de0.lovable.app",
  commit: "24bf2d6fba4623b4658809024e18cada918889d4",
};

const ROLE_LABELS: Record<string, string> = {
  architect: "Architect",
  builder: "Builder",
  debugger: "Debugger",
  security_reviewer: "Security reviewer",
  integrator_qa: "Integrator / QA",
};

const STATUS_LABELS: Record<string, string> = {
  queued: "Queued",
  in_progress: "In progress",
  blocked: "Blocked",
  review: "In review",
  completed: "Completed",
  cancelled: "Cancelled",
};

function timestamp(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function statusClass(status: string) {
  if (status === "completed" || status === "connected_via_adapter") return "text-primary border-primary/30 bg-primary/10";
  if (status === "blocked" || status === "unavailable") return "text-destructive border-destructive/30 bg-destructive/10";
  if (status === "in_progress" || status === "assigned" || status === "linked_manual") return "text-amber-300 border-amber-300/30 bg-amber-300/10";
  return "text-muted-foreground border-border bg-secondary/60";
}

export function BeaconDashboard({ session }: { session: Session | null }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showMissionForm, setShowMissionForm] = useState(false);
  const [projectName, setProjectName] = useState(CURRENT_PROJECT.displayName);
  const [lovableProjectId, setLovableProjectId] = useState(CURRENT_PROJECT.lovableProjectId);
  const [editorUrl, setEditorUrl] = useState(CURRENT_PROJECT.editorUrl);
  const [previewUrl, setPreviewUrl] = useState(CURRENT_PROJECT.previewUrl);
  const [missionTitle, setMissionTitle] = useState("");
  const [missionObjective, setMissionObjective] = useState("");
  const [acceptanceCriteria, setAcceptanceCriteria] = useState("");
  const [priority, setPriority] = useState("2");
  const [assignedWorkerId, setAssignedWorkerId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const userId = session?.user.id;
  const loadSnapshot = useCallback(async () => {
    if (!userId) return;
    setRefreshing(true);
    const [projectResult, workerResult, missionResult, eventResult] = await Promise.all([
      supabase.from("beacon_projects").select("*").order("created_at", { ascending: false }),
      supabase.from("beacon_workers").select("*").order("role", { ascending: true }),
      supabase.from("beacon_missions").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("beacon_events").select("*").order("id", { ascending: false }).limit(30),
    ]);
    const failed = [projectResult, workerResult, missionResult, eventResult].find((result) => result.error);
    if (failed?.error) {
      setError(failed.error.message);
    } else {
      const nextProjects = projectResult.data ?? [];
      setProjects(nextProjects);
      setWorkers(workerResult.data ?? []);
      setMissions(missionResult.data ?? []);
      setEvents(eventResult.data ?? []);
      setSelectedProjectId((current) => nextProjects.some((project) => project.id === current) ? current : (nextProjects[0]?.id ?? ""));
      setError(null);
    }
    setLoading(false);
    setRefreshing(false);
  }, [userId]);

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    let active = true;
    const initialize = async () => {
      const { error: seedError } = await supabase.rpc("beacon_ensure_workers");
      if (active && seedError) {
        setNotice("The agent roster could not be initialized. Existing Beacon records remain available.");
      }
      if (active) await loadSnapshot();
    };
    void initialize();
    const timer = window.setInterval(() => {
      if (active) void loadSnapshot();
    }, 7000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [session?.user.id, loadSnapshot]);

  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? projects[0] ?? null;
  const projectMissions = useMemo(
    () => missions.filter((mission) => mission.project_id === selectedProject?.id),
    [missions, selectedProject?.id],
  );
  const queuedCount = projectMissions.filter((mission) => mission.status === "queued").length;
  const activeCount = projectMissions.filter((mission) => mission.status === "in_progress").length;
  const onlineWorkers = workers.filter((worker) => worker.connection_state === "connected_via_adapter").length;

  const registerProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session) return;
    setSaving(true);
    setError(null);
    const { error: insertError } = await supabase.from("beacon_projects").insert({
      display_name: projectName.trim(),
      lovable_project_id: lovableProjectId.trim(),
      editor_url: editorUrl.trim() || null,
      preview_url: previewUrl.trim() || null,
      base_commit: lovableProjectId.trim() === CURRENT_PROJECT.lovableProjectId ? CURRENT_PROJECT.commit : null,
      latest_commit: lovableProjectId.trim() === CURRENT_PROJECT.lovableProjectId ? CURRENT_PROJECT.commit : null,
      sync_status: "manual",
    });
    setSaving(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setShowProjectForm(false);
    toast.success("Lovable project registered in Beacon.");
    await loadSnapshot();
  };

  const createMission = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session || !selectedProject) return;
    setSaving(true);
    setError(null);
    const { error: insertError } = await supabase.from("beacon_missions").insert({
      project_id: selectedProject.id,
      title: missionTitle.trim(),
      objective: missionObjective.trim(),
      acceptance_criteria: acceptanceCriteria.trim(),
      priority: Number(priority),
      worker_id: assignedWorkerId || null,
    });
    setSaving(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setMissionTitle("");
    setMissionObjective("");
    setAcceptanceCriteria("");
    setPriority("2");
    setAssignedWorkerId("");
    setShowMissionForm(false);
    toast.success("Mission added to the real Beacon queue.");
    await loadSnapshot();
  };

  const cancelMission = async (mission: Mission) => {
    if (!session) return;
    setSaving(true);
    setError(null);
    const { error: updateError } = await supabase
      .from("beacon_missions")
      .update({ status: "cancelled", status_note: "Cancelled by operator." })
      .eq("id", mission.id)
      .eq("owner_id", session.user.id)
      .select("id")
      .single();
    setSaving(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    toast.success("Mission cancelled.");
    await loadSnapshot();
  };

  if (!session) {
    return (
      <section className="panel p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 text-primary" />
          <div className="min-w-0">
            <h2 className="text-lg font-medium">Beacon requires an operator session</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Sign in through the Swarm Control Plane first. Beacon reads and writes the authenticated Supabase records under the owner-scoped row policies.
            </p>
            <Button className="mt-5" asChild><a href="/">Open operator sign-in <ArrowUpRight /></a></Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Registered projects" value={projects.length} icon={<GitBranch />} />
        <Metric label="Logical workers" value={workers.length} icon={<Bot />} detail={onlineWorkers ? `${onlineWorkers} adapter-connected` : "All adapters unlinked"} />
        <Metric label="Queued missions" value={queuedCount} icon={<ListChecks />} />
        <Metric label="In progress" value={activeCount} icon={<Workflow />} />
      </section>

      {notice && <div className="rounded-md border border-amber-300/30 bg-amber-300/10 p-3 text-sm text-amber-100">{notice}</div>}
      {error && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)]">
        <section className="panel">
          <div className="panel-header">
            <h2><GitBranch /> Project registry</h2>
            <div className="flex items-center gap-2">
              <span className="panel-meta">{projects.length} TRACKED</span>
              <Button size="icon" variant="ghost" aria-label="Refresh Beacon data" title="Refresh Beacon data" disabled={refreshing} onClick={() => void loadSnapshot()}><RefreshCw className={refreshing ? "animate-spin" : ""} /></Button>
            </div>
          </div>
          <div className="p-4 sm:p-5">
            {projects.length > 0 ? (
              <>
                <label className="field">
                  Select project
                  <select className="node-select" value={selectedProject?.id ?? ""} onChange={(event) => setSelectedProjectId(event.target.value)}>
                    {projects.map((project) => <option key={project.id} value={project.id}>{project.display_name}</option>)}
                  </select>
                </label>
                {selectedProject && (
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded border px-2 py-1 text-[10px] uppercase tracking-wide ${statusClass(selectedProject.status)}`}>{selectedProject.status}</span>
                      <span className="rounded border border-border px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">{selectedProject.sync_status} sync</span>
                    </div>
                    <p className="break-all font-mono text-xs text-muted-foreground">{selectedProject.lovable_project_id}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ProjectLink label="Lovable editor" url={selectedProject.editor_url} />
                      <ProjectLink label="Preview" url={selectedProject.preview_url} />
                    </div>
                    <div className="rounded border border-border bg-background/60 p-3">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground"><GitBranch size={14} /> Latest tracked commit</div>
                      <p className="mt-2 break-all font-mono text-xs">{selectedProject.latest_commit ?? "Not recorded"}</p>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="py-7 text-center">
                <GitBranch className="mx-auto mb-3 h-7 w-7 text-muted-foreground" />
                <h3 className="text-sm font-medium">Register the Lovable project</h3>
                <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-muted-foreground">This creates the first owner-scoped Beacon project record. It does not claim Git Sync is active.</p>
                <Button className="mt-4" onClick={() => setShowProjectForm(true)}><Plus /> Register current project</Button>
              </div>
            )}
            {showProjectForm && (
              <form onSubmit={registerProject} className="mt-5 border-t border-border pt-4">
                <div className="grid gap-1 sm:grid-cols-2">
                  <label className="field sm:col-span-2">Display name<input required maxLength={80} value={projectName} onChange={(event) => setProjectName(event.target.value)} /></label>
                  <label className="field sm:col-span-2">Lovable project ID<input required pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}" value={lovableProjectId} onChange={(event) => setLovableProjectId(event.target.value)} /></label>
                  <label className="field">Editor URL<input type="url" value={editorUrl} onChange={(event) => setEditorUrl(event.target.value)} /></label>
                  <label className="field">Preview URL<input type="url" value={previewUrl} onChange={(event) => setPreviewUrl(event.target.value)} /></label>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="submit" disabled={saving || !projectName.trim() || !lovableProjectId.trim()}>{saving ? "Registering…" : "Create project record"}</Button>
                  <Button type="button" variant="outline" onClick={() => setShowProjectForm(false)}>Close</Button>
                </div>
              </form>
            )}
            {projects.length > 0 && <Button variant="outline" size="sm" className="mt-4" onClick={() => setShowProjectForm((open) => !open)}><Plus /> Add project</Button>}
            {showProjectForm && projects.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Project IDs are immutable after registration. Sync remains manual until a verified adapter is connected.</p>}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header"><h2><Bot /> Worker roster</h2><span className="panel-meta">{onlineWorkers}/{workers.length} ADAPTER LINKED</span></div>
          <div className="divide-y divide-border">
            {workers.map((worker) => (
              <div className="flex items-center justify-between gap-3 px-4 py-3" key={worker.id}>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded border border-border bg-background"><Bot size={15} className="text-muted-foreground" /></div>
                  <div className="min-w-0"><p className="text-xs font-medium">{worker.display_name}</p><p className="mt-1 text-[10px] text-muted-foreground">{ROLE_LABELS[worker.role] ?? worker.role}</p></div>
                </div>
                <span className={`shrink-0 rounded border px-2 py-1 text-[9px] uppercase ${statusClass(worker.connection_state)}`}>{worker.connection_state.replaceAll("_", " ")}</span>
              </div>
            ))}
            {workers.length === 0 && <p className="p-5 text-xs text-muted-foreground">The database roster is empty. The authenticated seed function will populate the five defined roles.</p>}
          </div>
          <div className="border-t border-border p-4 text-xs leading-5 text-muted-foreground">
            Logical roles are stored in Supabase. All workers remain visibly unlinked until a real execution adapter authenticates them.
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2><ListChecks /> Mission queue</h2>
          <Button size="sm" disabled={!selectedProject || showMissionForm} onClick={() => setShowMissionForm(true)}><Plus /> New mission</Button>
        </div>
        {showMissionForm && (
          <form onSubmit={createMission} className="grid gap-3 border-b border-border p-4 sm:p-5">
            <label className="field">Mission title<input required maxLength={160} value={missionTitle} onChange={(event) => setMissionTitle(event.target.value)} placeholder="e.g. Audit owner isolation" /></label>
            <label className="field">Objective<textarea required maxLength={6000} value={missionObjective} onChange={(event) => setMissionObjective(event.target.value)} placeholder="Describe the work and the intended outcome." /></label>
            <label className="field">Acceptance criteria<textarea maxLength={6000} value={acceptanceCriteria} onChange={(event) => setAcceptanceCriteria(event.target.value)} placeholder="Define how the result will be verified." /></label>
            <div className="grid gap-3 sm:grid-cols-2"><label className="field">Assigned worker role<select className="node-select" value={assignedWorkerId} onChange={(event) => setAssignedWorkerId(event.target.value)}><option value="">Unassigned</option>{workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.display_name} · {ROLE_LABELS[worker.role] ?? worker.role}</option>)}</select><small>Assignment records responsibility only; unlinked workers do not execute missions.</small></label><label className="field">Priority<select className="node-select" value={priority} onChange={(event) => setPriority(event.target.value)}><option value="1">1 · Highest</option><option value="2">2 · High</option><option value="3">3 · Normal</option><option value="4">4 · Low</option></select></label></div>
            <div className="flex flex-wrap gap-2"><Button type="submit" disabled={saving || !missionTitle.trim() || !missionObjective.trim()}>{saving ? "Saving…" : "Add to queue"}</Button><Button type="button" variant="outline" onClick={() => setShowMissionForm(false)}>Cancel</Button></div>
          </form>
        )}
        <div className="divide-y divide-border">
          {projectMissions.map((mission) => (
            <article className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5" key={mission.id}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-medium">{mission.title}</h3>
                  <span className={`rounded border px-2 py-1 text-[9px] uppercase ${statusClass(mission.status)}`}>{STATUS_LABELS[mission.status] ?? mission.status}</span>
                  <span className="font-mono text-[9px] text-muted-foreground">P{mission.priority}</span>
                </div>
                <p className="mt-2 max-w-4xl whitespace-pre-wrap text-xs leading-6 text-muted-foreground">{mission.objective}</p>
                {mission.worker_id && <p className="mt-2 text-[10px] text-muted-foreground">Assigned role: {workers.find((worker) => worker.id === mission.worker_id)?.display_name ?? "Unknown worker"} · manual queue assignment</p>}
                {mission.acceptance_criteria && <p className="mt-2 text-[10px] leading-5 text-muted-foreground">Acceptance: {mission.acceptance_criteria}</p>}
                <p className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground"><Clock3 size={12} /> {timestamp(mission.created_at)}</p>
              </div>
              {["queued", "in_progress", "blocked", "review"].includes(mission.status) && (
                <Button size="sm" variant="outline" className="shrink-0" disabled={saving} onClick={() => void cancelMission(mission)}>Cancel mission</Button>
              )}
            </article>
          ))}
          {selectedProject && projectMissions.length === 0 && <div className="p-8 text-center"><ListChecks className="mx-auto mb-3 h-6 w-6 text-muted-foreground" /><p className="text-sm font-medium">Mission queue is empty</p><p className="mt-2 text-xs text-muted-foreground">Create a mission to record the first unit of work against this project.</p></div>}
          {!selectedProject && <p className="p-8 text-center text-xs text-muted-foreground">Register or select a project before creating missions.</p>}
        </div>
        <div className="border-t border-border p-3 text-[10px] leading-5 text-muted-foreground">
          Creating a mission writes to Supabase and records an audit event. This dashboard queues work; it does not claim that an agent has executed it.
        </div>
      </section>

      <section className="panel">
        <div className="panel-header"><h2><Activity /> Event stream</h2><span className="panel-meta">LATEST {events.length} EVENTS</span></div>
        <div className="divide-y divide-border">
          {events.map((entry) => (
            <div className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" key={entry.id}>
              <div className="min-w-0"><p className="font-mono text-xs text-primary">{entry.event_type}</p><p className="mt-1 truncate text-[10px] text-muted-foreground">{JSON.stringify(entry.payload)}</p></div>
              <time className="shrink-0 font-mono text-[10px] text-muted-foreground">{timestamp(entry.created_at)}</time>
            </div>
          ))}
          {events.length === 0 && <p className="p-6 text-center text-xs text-muted-foreground">Database event history will appear here as projects and missions are created.</p>}
        </div>
        <div className="border-t border-border p-3 text-[10px] text-muted-foreground">Audit events are append-only at the database layer.</div>
      </section>

      <p className="flex items-start gap-2 text-[10px] leading-5 text-muted-foreground"><CircleAlert size={13} className="mt-0.5 shrink-0" /> Live worker messaging, adapter delivery, and AI Studio provisioning remain disabled until their authenticated transport contracts are connected.</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-muted-foreground">
        <span>{loading ? "LOADING BEACON STATE" : "SUPABASE / OWNER-SCOPED RECORDS"}</span>
        <span>REFRESH EVERY 7 SECONDS</span>
      </div>
    </div>
  );
}

function Metric({ label, value, detail, icon }: { label: string; value: number; detail?: string; icon: ReactNode }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}{icon}</div>
      <div className="stat-value">{String(value).padStart(2, "0")}</div>
      <p className="mt-2 text-[10px] text-muted-foreground">{detail ?? "Live database count"}</p>
    </div>
  );
}

function ProjectLink({ label, url }: { label: string; url: string | null }) {
  if (!url) return <div className="rounded border border-border p-3 text-xs text-muted-foreground">{label}: Not configured</div>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-2 rounded border border-border bg-background/50 p-3 text-xs hover:border-primary/50">
      <span>{label}</span><ExternalLink size={13} className="shrink-0 text-muted-foreground" />
    </a>
  );
}
