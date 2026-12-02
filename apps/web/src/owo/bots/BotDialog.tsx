// owo: create a bot (a new thread whose first message is its instructions), or rename one.
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import { useId, useRef, useState, type FormEvent } from "react";

import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Textarea } from "../../components/ui/textarea";
import { useEnvironmentSettings } from "../../hooks/useSettings";
import { m } from "../../i18n/messages";
import { newMessageId, newThreadId, randomUUID } from "../../lib/utils";
import { resolveProjectDefaultProviderModelSelection } from "../../providerInstances";
import { useProjects, waitForThreadShell } from "../../state/entities";
import { useEnvironmentProviders } from "../../state/environments";
import { threadEnvironment } from "../../state/threads";
import { useOrchestrationCommand } from "../../state/use-orchestration-command";
import { buildThreadRouteParams } from "../../threadRoutes";
import { DEFAULT_INTERACTION_MODE } from "../../types";
import { normalizeBotIcon, type OwoBot } from "./botRoster";
import { editOwoBot, saveOwoBot } from "./botStore";

const projectKey = (project: Pick<EnvironmentProject, "environmentId" | "id">) =>
  JSON.stringify([project.environmentId, project.id]);

export function OwoBotDialog(props: {
  /** Absent to create a bot. */
  readonly bot?: OwoBot | undefined;
  readonly defaultProject: {
    readonly environmentId: EnvironmentId;
    readonly projectId: ProjectId | null;
  };
  readonly onClose: () => void;
}) {
  const gt = useGT();
  const projects = useProjects().filter((project) => project.archivedAt == null);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DialogPopup className="sm:max-w-md">
        {props.bot ? (
          <EditBotForm bot={props.bot} onClose={props.onClose} />
        ) : projects.length === 0 ? (
          <>
            <DialogHeader>
              <DialogTitle>
                <T>New bot</T>
              </DialogTitle>
            </DialogHeader>
            <DialogPanel>
              <p className="text-muted-foreground text-sm">
                {gt("Add a project first: a bot's thread runs in one.")}
              </p>
            </DialogPanel>
          </>
        ) : (
          <CreateBotForm
            projects={projects}
            defaultProject={props.defaultProject}
            onClose={props.onClose}
          />
        )}
      </DialogPopup>
    </Dialog>
  );
}

function NameAndIconFields(props: {
  readonly name: string;
  readonly icon: string;
  readonly onName: (name: string) => void;
  readonly onIcon: (icon: string) => void;
}) {
  const gt = useGT();
  const id = useId();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-3">
      <Label className="flex min-w-0 flex-col items-stretch" htmlFor={`${id}-name`}>
        <T context="a bot's name">Name</T>
        <Input
          nativeInput
          id={`${id}-name`}
          autoFocus
          required
          value={props.name}
          placeholder={gt("Researcher")}
          onChange={(event) => props.onName(event.target.value)}
        />
      </Label>
      <Label className="flex min-w-0 flex-col items-stretch" htmlFor={`${id}-icon`}>
        <T context="emoji or letters shown for a bot">Icon</T>
        <Input
          nativeInput
          id={`${id}-icon`}
          value={props.icon}
          placeholder="🤖"
          onChange={(event) => props.onIcon(event.target.value)}
        />
      </Label>
    </div>
  );
}

function EditBotForm(props: { readonly bot: OwoBot; readonly onClose: () => void }) {
  const gt = useGT();
  const [name, setName] = useState(props.bot.name);
  const [icon, setIcon] = useState(props.bot.icon);
  const [error, setError] = useState<string | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === "") {
      setError(gt("Give the bot a name."));
      return;
    }
    editOwoBot(props.bot.id, { name: name.trim(), icon: normalizeBotIcon(icon) });
    props.onClose();
  };
  return (
    <form className="flex min-h-0 flex-col" onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>
          <T>Edit bot</T>
        </DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <div className="flex flex-col gap-4">
          <NameAndIconFields name={name} icon={icon} onName={setName} onIcon={setIcon} />
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </div>
      </DialogPanel>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={props.onClose}>
          <T>Cancel</T>
        </Button>
        <Button type="submit">
          <T>Save</T>
        </Button>
      </DialogFooter>
    </form>
  );
}

function CreateBotForm(props: {
  readonly projects: ReadonlyArray<EnvironmentProject>;
  readonly defaultProject: {
    readonly environmentId: EnvironmentId;
    readonly projectId: ProjectId | null;
  };
  readonly onClose: () => void;
}) {
  const gt = useGT();
  const id = useId();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [instructions, setInstructions] = useState("");
  const [selectedKey, setSelectedKey] = useState(() => {
    const { environmentId, projectId } = props.defaultProject;
    const match = props.projects.find(
      (project) => project.environmentId === environmentId && project.id === projectId,
    );
    return projectKey(match ?? props.projects[0]!);
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const project =
    props.projects.find((candidate) => projectKey(candidate) === selectedKey) ?? props.projects[0]!;
  const settings = useEnvironmentSettings(project.environmentId);
  const providers = useEnvironmentProviders().get(project.environmentId) ?? [];
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, { reportFailure: false });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pendingRef.current) return;
    const botName = name.trim();
    const setup = instructions.trim();
    if (botName === "" || setup === "") {
      setError(gt("Give the bot a name and instructions."));
      return;
    }
    const projectSettings = resolveProjectSettings(settings, project.id, project).settings;
    const modelSelection =
      projectSettings.defaultModelSelection ??
      resolveProjectDefaultProviderModelSelection(providers, settings, project.id);
    if (modelSelection === null) {
      setError(gt("No model is available for this project."));
      return;
    }
    pendingRef.current = true;
    setPending(true);
    setError(null);
    const threadId = newThreadId();
    const createdAt = new Date().toISOString();
    const runtimeMode = projectSettings.defaultRuntimeMode;
    // No titleSeed: it would have the server generate a title over the bot's name.
    const result = await startTurn({
      environmentId: project.environmentId,
      input: {
        threadId,
        message: { messageId: newMessageId(), role: "user", text: setup, attachments: [] },
        modelSelection,
        runtimeMode,
        interactionMode: DEFAULT_INTERACTION_MODE,
        bootstrap: {
          createThread: {
            projectId: project.id,
            title: botName,
            modelSelection,
            runtimeMode,
            interactionMode: DEFAULT_INTERACTION_MODE,
            branch: null,
            worktreePath: null,
            createdAt,
          },
        },
        createdAt,
      },
    });
    if (result._tag === "Failure") {
      pendingRef.current = false;
      setPending(false);
      if (!isAtomCommandInterrupted(result)) {
        setError(
          thrownErrorMessage(squashAtomCommandFailure(result), m) ?? gt("Could not start the bot."),
        );
      }
      return;
    }
    saveOwoBot({
      id: randomUUID(),
      name: botName,
      icon: normalizeBotIcon(icon),
      environmentId: project.environmentId,
      projectId: project.id,
      threadId,
      instructions: setup,
    });
    const threadRef = scopeThreadRef(project.environmentId, threadId);
    await waitForThreadShell(threadRef);
    props.onClose();
    void navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(threadRef) });
  };

  return (
    <form className="flex min-h-0 flex-col" onSubmit={(event) => void submit(event)}>
      <DialogHeader>
        <DialogTitle>
          <T>New bot</T>
        </DialogTitle>
      </DialogHeader>
      <DialogPanel>
        <div className="flex flex-col gap-4">
          <NameAndIconFields name={name} icon={icon} onName={setName} onIcon={setIcon} />
          <Label className="flex min-w-0 flex-col items-stretch" htmlFor={`${id}-instructions`}>
            <T>Instructions</T>
            <Textarea
              id={`${id}-instructions`}
              required
              rows={5}
              value={instructions}
              placeholder={gt("Sent as the bot's first message.")}
              onChange={(event) => setInstructions(event.target.value)}
            />
          </Label>
          <Label className="flex min-w-0 flex-col items-stretch" htmlFor={`${id}-project`}>
            <T>Project</T>
            <Select
              value={selectedKey}
              items={Object.fromEntries(
                props.projects.map((candidate) => [projectKey(candidate), candidate.title]),
              )}
              onValueChange={(value) => {
                if (typeof value === "string") setSelectedKey(value);
              }}
            >
              <SelectTrigger id={`${id}-project`} className="min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectPopup>
                {props.projects.map((candidate) => (
                  <SelectItem key={projectKey(candidate)} value={projectKey(candidate)}>
                    {candidate.title}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
          </Label>
          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </div>
      </DialogPanel>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={props.onClose}>
          <T>Cancel</T>
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <T>Starting…</T> : <T>Create bot</T>}
        </Button>
      </DialogFooter>
    </form>
  );
}
